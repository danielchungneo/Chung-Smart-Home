import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ladderFor, textHintCards, type PhoneStep } from '../logic/game'
import { StepFrame } from '../puzzles/frame'
import { JigsawPuzzle } from '../puzzles/Jigsaw'
import { LockPuzzle } from '../puzzles/Lock'
import { PianoPuzzle } from '../puzzles/Piano'
import { SlidePuzzle } from '../puzzles/Slide'
import { SelfiePuzzle } from '../puzzles/Selfie'
import { Intro, KioskHandoff, Waiting } from '../screens'
import { CipherClue, CipherScreen, HintButton, HintCard, MooseSays, NfcCard, RoomPhoto } from '../ui'
import { DEV_SCREENS, DEV_STEPS, devPhoneState, screenFromParams, type DevScreen } from './fixtures'
import '../hunt.css'

const PAPER = '#F0EBE3'

function sessionKey(screen: DevScreen) {
  return `dev-puzzles-${screen.id}`
}

function clearProgress(key: string) {
  try {
    const prefix = `hunt.p.${key}.`
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(prefix)) localStorage.removeItem(k)
    }
  } catch { /* private mode */ }
}

/** Local walkthrough: /hunt/dev/puzzles — lobby → intro → steps → handoff (no API). */
export function PuzzleSandboxPage() {
  const [params, setParams] = useSearchParams()
  const screen = useMemo(
    () => screenFromParams(params.get('step'), params.get('phase')),
    [params],
  )
  const hint = Math.max(0, Number(params.get('hint') ?? 0) || 0)
  const step = DEV_STEPS.find((s) => s.n === screen.step) ?? DEV_STEPS[0]
  const photoUrl = DEV_STEPS.find((s) => s.type === 'jigsaw')?.config.jigsaw?.photoUrl
  const shellState = useMemo(() => (screen.shell ? devPhoneState(screen) : null), [screen])
  const [flash, setFlash] = useState<string | null>(null)
  const [bump, setBump] = useState(0)
  const idx = DEV_SCREENS.findIndex((s) => s.id === screen.id)
  const isShell = Boolean(screen.shell)

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = { bg: document.body.style.background, theme: meta?.content, title: document.title }
    document.body.style.background = PAPER
    if (meta) meta.content = PAPER
    document.title = 'Puzzle sandbox'
    return () => {
      document.body.style.background = prev.bg
      if (meta && prev.theme) meta.content = prev.theme
      document.title = prev.title
    }
  }, [])

  useEffect(() => {
    if (!flash) return
    const id = setTimeout(() => setFlash(null), 2200)
    return () => clearTimeout(id)
  }, [flash])

  const go = useCallback((next: DevScreen, nextHint = hint) => {
    const q = new URLSearchParams()
    q.set('step', String(next.step))
    if (next.phase) q.set('phase', next.phase)
    if (nextHint > 0) q.set('hint', String(nextHint))
    setParams(q, { replace: true })
    window.scrollTo(0, 0)
  }, [hint, setParams])

  const setHint = (n: number) => {
    const q = new URLSearchParams(params)
    if (n > 0) q.set('hint', String(n))
    else q.delete('hint')
    setParams(q, { replace: true })
  }

  const onSolved = () => {
    setFlash('Solved (local) — use Next to keep browsing.')
  }

  const onHint = () => {
    const ladder = ladderFor(step, screen.phase)
    setHint(Math.min(hint + 1, ladder.max))
  }

  const resetLocal = () => {
    clearProgress(sessionKey(screen))
    setBump((n) => n + 1)
    setFlash('Cleared local progress for this screen.')
  }

  return (
    <div className="hh">
      <div className="dev-bar" role="region" aria-label="Puzzle sandbox controls">
        <div className="dev-bar-row">
          <strong className="dev-bar-title">Dev · Puzzles</strong>
          <Link className="dev-bar-link" to="/hunt/dev/mic-note-testing">Mic only</Link>
          <Link className="dev-bar-link" to="/hunt">Hunt</Link>
        </div>
        <div className="dev-bar-row">
          <button className="btn btn-secondary" type="button" disabled={idx <= 0} onClick={() => go(DEV_SCREENS[idx - 1], 0)} aria-label="Previous screen">‹</button>
          <label className="dev-bar-select">
            <span className="sr-only">Screen</span>
            <select
              value={screen.id}
              onChange={(e) => {
                const next = DEV_SCREENS.find((s) => s.id === e.target.value)
                if (next) go(next, 0)
              }}
            >
              {DEV_SCREENS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <button className="btn btn-secondary" type="button" disabled={idx < 0 || idx >= DEV_SCREENS.length - 1} onClick={() => go(DEV_SCREENS[idx + 1], 0)} aria-label="Next screen">›</button>
        </div>
        {isShell ? null : (
          <div className="dev-bar-row">
            <button className="btn btn-ghost" type="button" onClick={() => setHint(Math.max(0, hint - 1))} disabled={hint <= 0}>Hint −</button>
            <span className="dev-bar-meta">Hint {hint}</span>
            <button className="btn btn-ghost" type="button" onClick={onHint}>Hint +</button>
            <button className="btn btn-ghost" type="button" onClick={resetLocal}>Reset</button>
          </div>
        )}
        {flash ? <div className="dev-bar-flash" role="status">{flash}</div> : null}
      </div>

      {screen.shell === 'waiting' && shellState ? (
        <Waiting state={shellState} />
      ) : screen.shell === 'intro' && shellState ? (
        <Intro
          state={shellState}
          onGo={() => {
            if (idx >= 0 && idx < DEV_SCREENS.length - 1) go(DEV_SCREENS[idx + 1], 0)
          }}
        />
      ) : screen.shell === 'handoff' && shellState ? (
        <KioskHandoff state={shellState} />
      ) : (
        <SandboxStep
          key={`${screen.id}:${bump}`}
          step={step}
          phase={screen.phase}
          hint={hint}
          sessionId={sessionKey(screen)}
          photoUrl={photoUrl}
          onHint={onHint}
          onSolved={onSolved}
          onAdvance={() => {
            if (idx >= 0 && idx < DEV_SCREENS.length - 1) go(DEV_SCREENS[idx + 1], 0)
            else setFlash('End of sandbox screens.')
          }}
          onFlash={setFlash}
        />
      )}
    </div>
  )
}

function SandboxStep({
  step, phase, hint, sessionId, photoUrl, onHint, onSolved, onAdvance, onFlash,
}: {
  step: PhoneStep
  phase: string | null
  hint: number
  sessionId: string
  photoUrl?: string
  onHint: () => void
  onSolved: () => void
  onAdvance: () => void
  onFlash: (msg: string) => void
}) {
  const ladder = ladderFor(step, phase)
  const [lockBusy, setLockBusy] = useState(false)
  const lockCode = step.config.piano?.lockCode ?? '9254'

  const head = (title?: string, kind?: string) => (
    <>
      {kind ? <div className="p-kicker">{kind}</div> : null}
      <h1 className="p-h1">{title ?? step.title}</h1>
    </>
  )
  const hints = (
    <div className="p-hints" aria-live="polite">
      {textHintCards(ladder.list, hint).map((c, i) => <HintCard key={i} label={c.label} final={c.final}>{c.text}</HintCard>)}
    </div>
  )
  const hintBtn = hint < ladder.max
    ? <HintButton level={hint} max={ladder.max} onHint={onHint} block />
    : null
  const skip = (
    <>
      <button className="btn btn-primary btn-lg btn-block" type="button" onClick={onAdvance}>Skip check-in →</button>
      {hintBtn}
    </>
  )

  const tagStep = (clue: ReactNode) => (
    <CipherScreen>
      <StepFrame head={null} foot={skip}>
        <CipherClue>{clue}</CipherClue>
        {hints}
        <NfcCard />
      </StepFrame>
    </CipherScreen>
  )

  switch (step.type) {
    case 'slide':
      return (
        <CipherScreen>
          <SlidePuzzle
            head={<MooseSays who="Moose">{step.clue}</MooseSays>}
            step={step}
            sessionId={sessionId}
            level={hint}
            onHint={onHint}
            onSolved={onSolved}
            hintDisabled={false}
            solvedPending={false}
          />
        </CipherScreen>
      )
    case 'jigsaw':
      return (
        <CipherScreen>
          <JigsawPuzzle
            head={null}
            step={step}
            sessionId={sessionId}
            level={hint}
            onHint={onHint}
            onPeek={onHint}
            onSolved={onSolved}
            hintDisabled={false}
          />
        </CipherScreen>
      )
    case 'piano':
      if (phase === 'play') {
        return (
          <PianoPuzzle
            head={head(step.title, step.config.piano?.kind)}
            step={step}
            sessionId={sessionId}
            level={hint}
            onHint={onHint}
            onSolved={onSolved}
            hintDisabled={false}
          />
        )
      }
      if (phase === 'lock') {
        return (
          <LockPuzzle
            head={head('Open the piano lock', 'Suit lock')}
            step={step}
            level={hint}
            onHint={onHint}
            hintDisabled={false}
            busy={lockBusy}
            photoUrl={photoUrl}
            onSubmit={async (code) => {
              setLockBusy(true)
              await new Promise((r) => setTimeout(r, 200))
              setLockBusy(false)
              if (code === lockCode) {
                onFlash(`Lock opened (code ${code}).`)
                onAdvance()
                return 'ok'
              }
              return 'wrong'
            }}
          />
        )
      }
      return (
        <CipherScreen>
          <StepFrame head={null} foot={skip}>
            <MooseSays who="Moose">{step.clue}</MooseSays>
            {hints}
            {photoUrl ? <RoomPhoto src={photoUrl} caption="Find this room and find the next clue." /> : null}
            <NfcCard />
          </StepFrame>
        </CipherScreen>
      )
    case 'treasure':
      if (phase === 'b') {
        const mapUrl = step.config.treasure?.mapUrl
        return (
          <CipherScreen>
            <StepFrame
              head={null}
              foot={(
                <>
                  <button className="btn btn-gold btn-lg btn-block" type="button" onClick={() => { onSolved(); onAdvance() }}>
                    We found the bone!
                  </button>
                  {hintBtn}
                </>
              )}
            >
              {mapUrl ? (
                <RoomPhoto
                  src={mapUrl}
                  caption="Tap to enlarge the yard map."
                  alt="Map to Moose’s green drainage spout"
                />
              ) : null}
              {hints}
            </StepFrame>
          </CipherScreen>
        )
      }
      return (
        <CipherScreen>
          <SelfiePuzzle
            head={null}
            step={step}
            level={hint}
            onHint={onHint}
            hintDisabled={false}
            busy={false}
            error={null}
            onSubmit={async () => {
              onFlash('Selfie accepted (sandbox — no upload). Dig map unlocked.')
              onSolved()
              onAdvance()
            }}
          />
        </CipherScreen>
      )
    case 'collar':
      return (
        <CipherScreen>
          <StepFrame head={null} foot={skip}>
            <MooseSays who="Moose">{step.clue}</MooseSays>
            {hints}
            <NfcCard />
          </StepFrame>
        </CipherScreen>
      )
    default:
      return tagStep(step.clue)
  }
}
