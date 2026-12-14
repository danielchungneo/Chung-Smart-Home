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

const STARTER_PROMPTS = [
  'A dinosaur at a job interview',
  'A duck committing tax fraud',
  'A toaster learning to swim',
  'An octopus juggling flaming bagels',
  'A raccoon running a spa day',
] as const

type Phase = 'boot' | 'ready' | 'play' | 'wait' | 'submitted' | 'reveal' | 'error'

export function BathroomTelephone() {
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
  const [textContent, setTextContent] = useState('')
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
            ? { ...prev, reservation: renewed.reservation }
            : prev,
        )
      } catch {
        // ignore until submit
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
    if (!draft) return
    if (claim.turn.contributionType === 'text') {
      setTextContent(draft)
      return
    }
    canvasRef.current?.loadDataUrl(draft).catch(() => localStorage.removeItem(key))
  }, [phase, claim])

  useEffect(() => {
    if (phase !== 'play' || !claim) return
    const key = draftStorageKey(claim.game.id, claim.turn.index)
    const id = window.setInterval(() => {
      if (claim.turn.contributionType === 'text') {
        if (textContent.trim()) localStorage.setItem(key, textContent)
        return
      }
      const dataUrl = canvasRef.current?.getDataUrl()
      if (dataUrl && canvasRef.current?.hasMarks()) localStorage.setItem(key, dataUrl)
    }, 4000)
    return () => window.clearInterval(id)
  }, [phase, claim, textContent])

  async function onPlay() {
    setError(null)
    const name = displayName.trim()
    if (!name) {
      setError('Sign your name before playing.')
      return
    }
    setBusy(true)
    try {
      const result = await claimBathroomTurn('toilet_telephone', name)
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
      setTextContent('')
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

    setBusy(true)
    try {
      if (claim.turn.contributionType === 'text') {
        const text = textContent.trim()
        if (!text) {
          setError('Write something before submitting.')
          setBusy(false)
          return
        }
        const result = await submitBathroomTurn({
          gameId: claim.game.id,
          reservationToken: claim.reservation.token,
          displayName: name,
          idempotencyKey: idempotencyRef.current,
          textContent: text,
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
      } else {
        if (!canvasRef.current?.hasMarks()) {
          setError('Draw something before submitting.')
          setBusy(false)
          return
        }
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
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (phase === 'boot') {
    return <p className="muted">Flushing the telephone line…</p>
  }

  if (phase === 'reveal' && reveal) {
    return <GameRevealView game={reveal} />
  }

  if (phase === 'submitted' && progress) {
    return (
      <div className="stack">
        <h2>Your turn is done</h2>
        <p>The next visitor will take it from here.</p>
        <SubmittedHandoff currentTurn={progress.current} totalTurns={progress.total} />
      </div>
    )
  }

  if (phase === 'wait') {
    return (
      <div className="stack bathroom-game">
        <p className="eyebrow">Toilet Telephone</p>
        <WaitForNextVisitor message={waitMessage} />
        <button type="button" className="secondary" disabled={busy} onClick={onPlay}>
          Check again
        </button>
      </div>
    )
  }

  if (phase === 'play' && claim) {
    const isText = claim.turn.contributionType === 'text'
    const isFirst = claim.turn.index === 1

    return (
      <div className="stack bathroom-game">
        <p className="eyebrow">Toilet Telephone</p>
        <h1>
          {isText
            ? (isFirst ? 'Start the telephone chain' : 'What do you think this is?')
            : 'Draw this without using words'}
        </h1>
        <GameProgress current={claim.turn.index} total={claim.game.totalTurns} />

        {isText && !isFirst && claim.turn.previousDrawingUrl ? (
          <img
            src={claim.turn.previousDrawingUrl}
            alt="Previous drawing to describe"
            className="telephone-prompt-image"
          />
        ) : null}

        {!isText && claim.turn.previousText ? (
          <p className="telephone-prompt-text">“{claim.turn.previousText}”</p>
        ) : null}

        {isText ? (
          <>
            <div className="field">
              <label htmlFor="telephone-text">
                {isFirst ? 'Write something ridiculous to draw' : 'Your guess'}
              </label>
              <textarea
                id="telephone-text"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value.slice(0, 120))}
                maxLength={120}
                rows={3}
                placeholder={isFirst ? 'A duck committing tax fraud' : 'Describe what you see…'}
              />
              <p className="muted">{textContent.length}/120</p>
            </div>
            {isFirst ? (
              <div className="prompt-chips">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="ghost"
                    onClick={() => setTextContent(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <BathroomDrawingCanvas ref={canvasRef} aspectRatio={1} />
        )}

        <NicknameField value={displayName} onChange={setDisplayName} />
        {error ? <div className="error">{error}</div> : null}
        <button type="button" disabled={busy} onClick={onSubmit}>
          {busy ? 'Submitting…' : 'Submit turn'}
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
      <h1>Toilet Telephone</h1>
      <p>Things get lost in the flush.</p>
      <p className="muted">
        Write a prompt, draw it, guess the drawing, repeat. You only see the previous turn — the comedy is in the chain.
      </p>
      <NicknameField value={displayName} onChange={setDisplayName} />
      {error ? <div className="error">{error}</div> : null}
      <button type="button" disabled={busy || phase === 'error'} onClick={onPlay}>
        {busy ? 'Finding a game…' : 'Play'}
      </button>
      <p className="muted">
        <Link to="/bathroom-art/gallery">Completed chains</Link>
        {' · '}
        <Link to="/bathroom-art">Doodle instead</Link>
      </p>
    </div>
  )
}
