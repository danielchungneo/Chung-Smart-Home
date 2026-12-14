// Phone → /api/hunt/* (Vercel). The device token from joining is the phone's only credential.
import type { CheckinResult, PhoneState } from './logic/game'

export class NetError extends Error {}

async function post<T>(path: string, body: unknown, timeoutMs = 10000): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  let r: Response
  try {
    r = await fetch(`/api/hunt/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    })
  } catch {
    throw new NetError('offline')
  } finally {
    clearTimeout(timer)
  }
  const data = await r.json().catch(() => null)
  if (!r.ok || !data) {
    // 5xx/502 means the hunt couldn't be reached; treat like offline so the action can be retried.
    if (r.status >= 500 || !data) throw new NetError(data?.message || `HTTP ${r.status}`)
    throw new Error(data.message || `HTTP ${r.status}`)
  }
  return data as T
}

export type StateResult = PhoneState | { error: 'expired' | 'nojoin' }
export type JoinResult = (PhoneState & { deviceToken: string }) | { error: 'expired' | 'name' }
export type ActionResult = { ok: boolean; stale?: boolean; reason?: string; state?: PhoneState }

/** Fetch plus our offset to the server's clock (round-trip midpoint). */
export async function fetchState(args: { joinToken?: string | null; deviceToken?: string | null }) {
  const t0 = Date.now()
  const data = await post<StateResult>('state', args)
  return { data, offset: 'serverNow' in data ? clockOffset(data.serverNow, t0) : null }
}

export function clockOffset(serverNow: string, sentAt: number) {
  return Date.parse(serverNow) - (sentAt + Date.now()) / 2
}

export const join = (joinToken: string, name: string, color: string, deviceToken: string | null) =>
  post<JoinResult>('join', { joinToken, name, color, deviceToken })

export const checkinTag = (deviceToken: string, tagId: string) => post<CheckinResult>('tag', { deviceToken, tagId })
export const checkinLetters = (deviceToken: string, letters: string) => post<CheckinResult>('letters', { deviceToken, letters })

export const puzzleSolved = (deviceToken: string, step: number, phase: string | null) =>
  post<ActionResult>('puzzle', { deviceToken, step, phase })

export const askHint = (deviceToken: string, step: number, phase: string | null, peek = false) =>
  post<ActionResult>('hint', { deviceToken, step, phase, peek })

export type LockResult = ActionResult & { reason?: string }
export const submitLock = (deviceToken: string, code: string) =>
  post<LockResult>('lock', { deviceToken, code })
