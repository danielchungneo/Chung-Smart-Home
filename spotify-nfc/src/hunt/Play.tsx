import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NetError, checkinLetters, checkinTag, submitLock } from './api'
import { currentStep, ladderFor, revealFor, textHintCards, type PhoneState, type PhoneStep } from './logic/game'
import { StepFrame } from './puzzles/frame'
import { JigsawPuzzle } from './puzzles/Jigsaw'
import { LockPuzzle } from './puzzles/Lock'
import { PianoPuzzle } from './puzzles/Piano'
import { SlidePuzzle } from './puzzles/Slide'
import {
  CantConnect, CheckinScreen, ClockStopped, Done, Expired, Intro, KioskHandoff, NotStarted, RevealScreen, Waiting,
  type CheckinView,
} from './screens'
import { useHunt } from './session'
import { getDevice, getIntroSeen, getSeen, setDevice, setIntroSeen, setSeen } from './storage'
import { HintButton, HintCard, Icon, MooseSays, NfcCard, OfflineBanner, Placeholder, Sheet, Spinner, TopBar } from './ui'

/** /hunt/play and /hunt/tag/:tagId. One instance, so a tag check-in flows straight into the clue. */
export function PlayPage({ tagId }: { tagId: string | null }) {
  const device = getDevice()
  const navigate = useNavigate()
  if (!device) {
    if (tagId) return <CheckinScreen view={{ phase: 'result', r: { result: 'nojoin' }, viaLetters: false }} state={null} onBack={() => {}} />
    return <NotStarted onRetry={() => navigate('/hunt/play', { replace: true })} />
  }
  return <Joined token={device.token} tagId={tagId} />
}

function Joined({ token, tagId }: { token: string; tagId: string | null }) {
  const navigate = useNavigate()
  const hunt = useHunt(token)
  const { state, accept } = hunt
  const [checkin, setCheckin] = useState<CheckinView | null>(null)
  const [, bump] = useState(0)

  const runCheckin = useCallback(async (kind: 'tag' | 'letters', value: string) => {
    setCheckin({ phase: 'loading' })
    const retry = () => { void runCheckin(kind, value) }
    try {
      const r = kind === 'tag' ? await checkinTag(token, value) : await checkinLetters(token, value)
      hunt.setOffline(false)
      if (r.result === 'ok') {
        accept(r.state)
        setCheckin(null)
      } else {
        setCheckin({ phase: 'result', r, viaLetters: kind === 'letters' })
        if (r.result === 'nojoin') setDevice(null)
        void hunt.refresh()
      }
    } catch (e) {
      setCheckin(e instanceof NetError ? { phase: 'net', retry } : { phase: 'result', r: { result: 'unknown' }, viaLetters: kind === 'letters' })
    }
  }, [token, accept, hunt])

  const handledTag = useRef<string | null>(null)
  useEffect(() => {
    if (!tagId || handledTag.current === tagId) return
    handledTag.current = tagId
    void runCheckin('tag', tagId)
    navigate('/hunt/play', { replace: true })
  }, [tagId, runCheckin, navigate])

  // Bring the "last seen" marker along once the phone has shown the intro.
  const sid = state?.session.id
  useEffect(() => {
    if (!state || !sid || !getIntroSeen(sid) || getSeen(sid)) return
    setSeen(sid, { step: state.session.step, phase: state.session.phase })
  }, [state, sid])

  const toCurrent = () => {
    if (!state) return
    setSeen(state.session.id, { step: state.session.step, phase: state.session.phase })
    bump((n) => n + 1)
    window.scrollTo(0, 0)
  }

  if (checkin) return <CheckinScreen view={checkin} state={state} onBack={() => { setCheckin(null); window.scrollTo(0, 0) }} />
  if (hunt.error === 'nojoin') {
    return <NotStarted onRetry={() => { setDevice(null); navigate('/hunt', { replace: true }) }} />
  }
  if (!state) return hunt.offline ? <CantConnect onRetry={() => { void hunt.refresh() }} /> : <Spinner title="Opening the case file…" text="Loading the hunt." />

  const { session } = state
  if (session.status === 'lobby') return <Waiting state={state} />
  if (session.status === 'ended') return <Expired ended />
  if (session.status === 'finished') return state.result ? <Done state={state} /> : <ClockStopped state={state} />

  if (!getIntroSeen(session.id)) {
    return <Intro state={state} onGo={() => { setIntroSeen(session.id); toCurrent() }} />
  }
  const reveal = revealFor(getSeen(session.id), state)
  if (reveal) return <RevealScreen state={state} reveal={reveal} onNext={toCurrent} />

  const step = currentStep(state)
  if (step.type === 'treasure' && session.phase === 'dug') return <KioskHandoff state={state} />

  return (
    <>
      <TopBar state={state} />
      <StepScreen key={`${session.id}:${step.n}:${session.phase}`} state={state} step={step} hunt={hunt} onLetters={(l) => runCheckin('letters', l)} />
    </>
  )
}

function StepScreen({
  state, step, hunt, onLetters,
}: {
  state: PhoneState
  step: PhoneStep
  hunt: ReturnType<typeof useHunt>
  onLetters: (letters: string) => void
}) {
  const { session } = state
  const phase = session.phase
  const ladder = ladderFor(step, phase)
  const level = session.hintLevel
  const paused = session.status === 'paused'
  const pending = hunt.pendingSolve(step.n, phase)
  const [sheet, setSheet] = useState(false)
  const [lockBusy, setLockBusy] = useState(false)
  const onHint = () => { void hunt.hint() }
  // Puzzles fire this from a timer after the win animation, so it must stay the same function.
  const solvedRef = useRef(hunt.solved)
  solvedRef.current = hunt.solved
  const onSolved = useCallback(() => { void solvedRef.current(step.n, phase) }, [step.n, phase])
  const photoUrl = state.steps.find((s) => s.type === 'jigsaw')?.config.jigsaw?.photoUrl
  const device = getDevice()?.token

  const banners = (
    <>
      {hunt.offline ? <OfflineBanner pending={pending} /> : null}
      {paused ? (
        <div className="p-banner info" role="status"><Icon name="pause" />The hunt is paused on the hub. The clock is stopped.</div>
      ) : null}
    </>
  )
  const head = (title?: string, kind?: string) => (
    <>
      {banners}
      <div className="p-kicker">Step {step.n} of {session.stepCount} · {kind ?? step.kind}</div>
      <h1 className="p-h1">{title ?? step.title}</h1>
    </>
  )
  const hints = (
    <div className="p-hints" aria-live="polite">
      {textHintCards(ladder.list, level).map((c, i) => <HintCard key={i} label={c.label} final={c.final}>{c.text}</HintCard>)}
    </div>
  )
  const hintBtn = level < ladder.max
    ? <HintButton level={level} max={ladder.max} onHint={onHint} disabled={paused} block />
    : null
  const placeholder = step.config.placeholder ? <Placeholder /> : null
  const letters = sheet ? (
    <LettersSheet onClose={() => setSheet(false)} onSubmit={(l) => { setSheet(false); onLetters(l) }} />
  ) : null

  const tagStep = (title: string | undefined, clue: ReactNode) => (
    <StepFrame head={head(title)} foot={hintBtn}>
      <MooseSays>{clue}</MooseSays>
      {hints}
      <NfcCard onLetters={() => setSheet(true)} />
      {letters}
    </StepFrame>
  )

  switch (step.type) {
    case 'slide':
      return (
        <SlidePuzzle
          head={<>{head()}<p className="p-text" style={{ marginBottom: 8 }}>{step.clue}</p></>}
          step={step}
          sessionId={session.id}
          level={level}
          onHint={onHint}
          onSolved={onSolved}
          hintDisabled={paused}
          solvedPending={pending}
        />
      )
    case 'jigsaw':
      return (
        <JigsawPuzzle
          head={head()}
          step={step}
          sessionId={session.id}
          level={level}
          onHint={onHint}
          onPeek={() => { void hunt.hint(true) }}
          onSolved={onSolved}
          hintDisabled={paused}
        />
      )
    case 'piano':
      if (phase === 'play') {
        return (
          <PianoPuzzle
            head={head(step.title, step.config.piano?.kind)}
            step={step}
            sessionId={session.id}
            level={level}
            onHint={onHint}
            onSolved={onSolved}
            hintDisabled={paused}
          />
        )
      }
      if (phase === 'lock') {
        return (
          <LockPuzzle
            head={head('Open the piano lock', 'Suit lock')}
            step={step}
            level={level}
            onHint={onHint}
            hintDisabled={paused}
            busy={lockBusy}
            onSubmit={async (code) => {
              if (!device) return 'error'
              setLockBusy(true)
              try {
                const res = await submitLock(device, code)
                hunt.setOffline(false)
                if (res.state) hunt.accept(res.state)
                if (res.ok) return 'ok'
                return res.reason === 'wrong' ? 'wrong' : 'error'
              } catch (e) {
                if (e instanceof NetError) hunt.setOffline(true)
                return 'error'
              } finally {
                setLockBusy(false)
              }
            }}
          />
        )
      }
      return (
        <StepFrame head={head('Hunt the room')} foot={hintBtn}>
          <MooseSays>{step.clue}</MooseSays>
          {hints}
          {photoUrl ? (
            <figure className="lk-photo">
              <img src={photoUrl} alt="The rebuilt photo of this room" />
              <figcaption>Your rebuilt photo — compare it to the real room.</figcaption>
            </figure>
          ) : null}
          <NfcCard onLetters={() => setSheet(true)} />
          {letters}
        </StepFrame>
      )
    case 'treasure':
      if (phase === 'b') {
        return (
          <StepFrame
            head={head('Riddle 2 of 2: dig it up')}
            foot={(
              <>
                <button className="btn btn-gold btn-lg btn-block" onClick={onSolved} disabled={pending}>
                  {pending ? 'Sending…' : 'We dug up the bone!'}
                </button>
                {hintBtn}
              </>
            )}
          >
            <MooseSays>{step.clueB}{placeholder}</MooseSays>
            {hints}
            <div className="p-card p-card-row">
              <Icon name="shovel" size={36} className="ink-sand" />
              <span>The treasure is a bone with a 5-digit code on it. No tag here: bring the code to the hub.</span>
            </div>
          </StepFrame>
        )
      }
      return tagStep('Riddle 1 of 2', <>{step.clue}{placeholder}</>)
    default:
      return tagStep(undefined, <>{step.clue}{placeholder}</>)
  }
}

function LettersSheet({ onClose, onSubmit }: { onClose: () => void; onSubmit: (letters: string) => void }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const l = value.trim().toUpperCase()
    if (!/^[A-Z]{4}$/.test(l)) {
      setErr(true)
      return
    }
    onSubmit(l)
  }
  return (
    <Sheet labelledBy="hh-letters" onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="p-h2" id="hh-letters">Type the letters on the tag</h2>
        <p className="p-text">Every tag has 4 letters printed on it, like <b>MNKJ</b>. They’re only for checking in. They’re not Moose’s 5-digit code.</p>
        <input
          className="p-input letters"
          maxLength={4}
          placeholder="ABCD"
          aria-label="Letters printed on the tag"
          aria-invalid={err || undefined}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => { setValue(e.target.value.replace(/[^A-Za-z]/g, '')); setErr(false) }}
        />
        {err ? <div className="p-field-help err" role="alert">Type all 4 letters.</div> : null}
        <button className="btn btn-primary btn-lg btn-block" type="submit" style={{ marginTop: 12 }}>Check in</button>
      </form>
    </Sheet>
  )
}
