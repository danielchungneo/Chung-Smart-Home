import { useCallback, useEffect, useRef, useState } from 'react'
import { getSupabase } from '../supabase'
import { NetError, askHint, fetchState, puzzleSolved, type ActionResult } from './api'
import type { PhoneState } from './logic/game'
import { enqueue, getQueue, setQueue } from './storage'
import { setClockOffset } from './ui'

const POLL_MS = 6000

/**
 * The live hunt for a joined phone: server state, a broadcast ping from Supabase to refetch,
 * polling as a fallback, and a replay queue for solves and hints made offline.
 */
export function useHunt(deviceToken: string) {
  const [state, setState] = useState<PhoneState | null>(null)
  const [error, setError] = useState<'nojoin' | 'expired' | null>(null)
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine)
  const [queued, setQueued] = useState(() => getQueue().length)
  const latest = useRef<string>('')

  const accept = useCallback((next: PhoneState | undefined, offset?: number | null) => {
    if (!next?.session) return
    if (offset != null) setClockOffset(offset)
    // Responses can land out of order; never step back to an older snapshot.
    if (next.serverNow < latest.current) return
    latest.current = next.serverNow
    setState(next)
    setError(null)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const { data, offset } = await fetchState({ deviceToken })
      setOffline(false)
      if ('error' in data) setError(data.error)
      else accept(data, offset)
    } catch (e) {
      if (e instanceof NetError) setOffline(true)
    }
  }, [deviceToken, accept])

  const flushing = useRef(false)
  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      let q = getQueue()
      while (q.length) {
        const a = q[0]
        const res: ActionResult = a.kind === 'puzzle'
          ? await puzzleSolved(deviceToken, a.step, a.phase)
          : await askHint(deviceToken, a.step, a.phase, a.peek)
        accept(res.state)
        q = getQueue().slice(1)
        setQueue(q)
        setQueued(q.length)
      }
      setOffline(false)
    } catch (e) {
      if (e instanceof NetError) setOffline(true)
      else {
        // The server refused it (not a network problem): drop it rather than retry forever.
        const q = getQueue().slice(1)
        setQueue(q)
        setQueued(q.length)
      }
    } finally {
      flushing.current = false
    }
  }, [deviceToken, accept])

  useEffect(() => {
    void flush().then(refresh)
    const onOnline = () => { void flush().then(refresh) }
    const onOffline = () => setOffline(true)
    const onVisible = () => { if (document.visibilityState === 'visible') void flush().then(refresh) }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    const poll = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (getQueue().length) void flush().then(refresh)
      else void refresh()
    }, POLL_MS)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(poll)
    }
  }, [flush, refresh])

  const sessionId = state?.session.id
  useEffect(() => {
    if (!sessionId) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let channel: ReturnType<ReturnType<typeof getSupabase>['channel']> | null = null
    try {
      const sb = getSupabase()
      channel = sb
        .channel(`hunt:${sessionId}`)
        .on('broadcast', { event: 'changed' }, () => {
          clearTimeout(timer)
          timer = setTimeout(() => { void refresh() }, 120)
        })
        .subscribe((status) => { if (status === 'SUBSCRIBED') void refresh() })
    } catch {
      /* No Supabase env in this build: polling still keeps the phone up to date. */
    }
    return () => {
      clearTimeout(timer)
      if (channel) void getSupabase().removeChannel(channel)
    }
  }, [sessionId, refresh])

  /** Next rung of the shared hint ladder. Offline presses show locally and replay later. */
  const hint = useCallback(async (peek = false) => {
    if (!state) return
    const { id, step, phase } = state.session
    if (!peek) {
      setState((s) => (s ? {
        ...s,
        session: {
          ...s.session,
          hintLevel: s.session.hintLevel + 1,
          hintsUsed: s.session.hintsUsed + 1,
        },
      } : s))
    }
    try {
      const res = await askHint(deviceToken, step, phase, peek)
      setOffline(false)
      accept(res.state)
    } catch (e) {
      if (!(e instanceof NetError)) return
      setOffline(true)
      enqueue({ kind: 'hint', sessionId: id, step, phase, peek })
      setQueued(getQueue().length)
    }
  }, [state, deviceToken, accept])

  const [solving, setSolving] = useState<string | null>(null)
  /** A phone-side puzzle is done. Offline solves wait in the queue until the phone is back. */
  const solved = useCallback(async (step: number, phase: string | null) => {
    if (!state) return
    const key = `${step}:${phase}`
    setSolving(key)
    try {
      const res = await puzzleSolved(deviceToken, step, phase)
      setOffline(false)
      accept(res.state)
    } catch (e) {
      if (!(e instanceof NetError)) return
      setOffline(true)
      enqueue({ kind: 'puzzle', sessionId: state.session.id, step, phase })
      setQueued(getQueue().length)
    } finally {
      setSolving((k) => (k === key ? null : k))
    }
  }, [state, deviceToken, accept])

  const pendingSolve = (step: number, phase: string | null) =>
    solving === `${step}:${phase}` || getQueue().some((a) => a.kind === 'puzzle' && a.step === step && a.phase === phase)

  return { state, error, offline, queued, refresh, accept, hint, solved, pendingSolve, setOffline }
}
