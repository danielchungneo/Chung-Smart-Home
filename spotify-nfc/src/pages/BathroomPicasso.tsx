import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  captureBathroomTokenFromLocation,
  getStoredBathroomToken,
} from '../bathroomArtApi'
import {
  claimBathroomTurn,
  clearTurnDraft,
  draftStorageKey,
  ensureBathroomGuest,
  renewBathroomReservation,
  submitBathroomTurn,
  type GameReveal,
  type PlayClaim,
} from '../bathroomGamesApi'
import {
  BathroomDrawingCanvas,
  type BathroomDrawingCanvasHandle,
} from '../components/BathroomDrawingCanvas'
import {
  GameProgress,
  GameRevealView,
  NicknameField,
  SubmittedHandoff,
  WaitForNextVisitor,
} from '../components/BathroomGameShared'

type Phase = 'boot' | 'ready' | 'play' | 'wait' | 'submitted' | 'reveal' | 'error'

function sectionTitle(section: string | null | undefined) {
  if (section === 'head') return 'Draw the head'
  if (section === 'torso') return 'Draw the torso'
  if (section === 'legs') return 'Draw the legs and feet'
  return 'Draw your section'
}

function guidesFor(section: string | null | undefined) {
  // Overlay-only marks: top = neck/waist incoming, bottom = outgoing seam.
  if (section === 'head') return 'waist' as const
  if (section === 'torso') return 'neck-and-waist' as const
  if (section === 'legs') return 'neck' as const
  return null
}

export function BathroomPicasso() {
  const { token: pathToken } = useParams()
  const canvasRef = useRef<BathroomDrawingCanvasHandle | null>(null)
  const renewTimer = useRef<number | null>(null)
  const idempotencyRef = useRef(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  )

  const [token, setToken] = useState(() => getStoredBathroomToken() || '')
  const [displayName, setDisplayName] = useState('')
  const [phase, setPhase] = useState<Phase>('boot')
  const [claim, setClaim] = useState<PlayClaim | null>(null)
  const [waitMessage, setWaitMessage] = useState('')
  const [reveal, setReveal] = useState<GameReveal | null>(null)
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const captured = captureBathroomTokenFromLocation(pathToken) || getStoredBathroomToken()
    if (captured) setToken(captured)
  }, [pathToken])

  useEffect(() => {
    if (!token) {
      setPhase('error')
      setError('Scan the bathroom QR code first so we know which home to play in.')
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const { guest } = await ensureBathroomGuest()
        if (cancelled) return
        setDisplayName(guest.displayName === 'Anonymous Artist' ? '' : guest.displayName)
        setPhase('ready')
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err))
          setPhase('error')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (phase !== 'play' || !claim) return

    const tick = async () => {
      try {
        const renewed = await renewBathroomReservation(claim.game.id, claim.reservation.token)
        setClaim((prev) =>
          prev
            ? {
              ...prev,
              reservation: renewed.reservation,
            }
            : prev,
        )
      } catch {
        // renew failures surface on submit
      }
    }

    renewTimer.current = window.setInterval(tick, 90_000)
    return () => {
      if (renewTimer.current) window.clearInterval(renewTimer.current)
    }
  }, [phase, claim])

  useEffect(() => {
    if (phase !== 'play' || !claim) return
    const key = draftStorageKey(claim.game.id, claim.turn.index)
    const draft = localStorage.getItem(key)
    if (!draft || !canvasRef.current) return
    canvasRef.current.loadDataUrl(draft).catch(() => {
      localStorage.removeItem(key)
    })
  }, [phase, claim])

  useEffect(() => {
    if (phase !== 'play' || !claim) return
    const key = draftStorageKey(claim.game.id, claim.turn.index)
    const id = window.setInterval(() => {
      const dataUrl = canvasRef.current?.getDataUrl()
      if (dataUrl && canvasRef.current?.hasMarks()) localStorage.setItem(key, dataUrl)
    }, 4000)
    return () => window.clearInterval(id)
  }, [phase, claim])

  async function onPlay() {
    setError(null)
    const name = displayName.trim()
    if (!name) {
      setError('Sign your name before playing.')
      return
    }
    setBusy(true)
    try {
      const result = await claimBathroomTurn('porcelain_picasso', name)
      setDisplayName(result.guest.displayName)
      if (result.status === 'wait') {
        setWaitMessage(result.message)
        setPhase('wait')
        return
      }
      idempotencyRef.current =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`
      setClaim(result)
      setPhase('play')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function onSubmit() {
    if (!claim) return
    setError(null)
    const name = displayName.trim()
    if (!name) {
      setError('Sign your name.')
      return
    }
    if (!canvasRef.current?.hasMarks()) {
      setError('Draw something before submitting.')
      return
    }

    setBusy(true)
    try {
      const blob = await canvasRef.current.exportBlob(600, 0.82)
      const result = await submitBathroomTurn({
        gameId: claim.game.id,
        reservationToken: claim.reservation.token,
        displayName: name,
        idempotencyKey: idempotencyRef.current,
        blob,
      })
      clearTurnDraft(claim.game.id, claim.turn.index)
      if (result.completed && result.reveal) {
        setReveal(result.reveal)
        setPhase('reveal')
      } else {
        setProgress({
          current: result.progress?.currentTurn ?? claim.turn.index,
          total: claim.game.totalTurns,
        })
        setPhase('submitted')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (phase === 'boot') {
    return <p className="muted">Warming up the porcelain…</p>
  }

  if (phase === 'reveal' && reveal) {
    return <GameRevealView game={reveal} />
  }

  if (phase === 'submitted' && progress) {
    return <SubmittedHandoff currentTurn={progress.current} totalTurns={progress.total} />
  }

  if (phase === 'wait') {
    return (
      <div className="stack bathroom-game">
        <p className="eyebrow">Porcelain Picasso</p>
        <WaitForNextVisitor message={waitMessage} />
        <button type="button" className="secondary" disabled={busy} onClick={onPlay}>
          Check again
        </button>
      </div>
    )
  }

  if (phase === 'play' && claim) {
    return (
      <div className="stack bathroom-game">
        <p className="eyebrow">Porcelain Picasso</p>
        <h1>{sectionTitle(claim.turn.section)}</h1>
        <GameProgress current={claim.turn.index} total={claim.game.totalTurns} />
        <p className="muted">
          Meet the connection marks at the edges. Don&apos;t peek at the other sections — you only get your slice.
        </p>

        <BathroomDrawingCanvas
          ref={canvasRef}
          aspectRatio={2}
          showGuides={guidesFor(claim.turn.section)}
        />

        <NicknameField value={displayName} onChange={setDisplayName} />
        {error ? <div className="error">{error}</div> : null}
        <button type="button" disabled={busy} onClick={onSubmit}>
          {busy ? 'Submitting…' : 'Submit section'}
        </button>
        <p className="muted">
          <Link to="/bathroom-art">Back to bathroom art</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="stack bathroom-game">
      <p className="eyebrow">Bathroom games</p>
      <h1>Porcelain Picasso</h1>
      <p>Three artists. One questionable masterpiece.</p>
      <p className="muted">
        Draw the head, torso, or legs without seeing the rest. When all three land, the creature is revealed.
      </p>
      <NicknameField value={displayName} onChange={setDisplayName} />
      {error ? <div className="error">{error}</div> : null}
      <button type="button" disabled={busy || phase === 'error'} onClick={onPlay}>
        {busy ? 'Finding a game…' : 'Play'}
      </button>
      <p className="muted">
        <Link to="/bathroom-art/gallery">Completed creatures</Link>
        {' · '}
        <Link to="/bathroom-art">Doodle instead</Link>
      </p>
    </div>
  )
}
