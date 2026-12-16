import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NetError, checkinTag, submitLock, submitSelfie } from './api'
import { currentStep, ladderFor, revealFor, textHintCards, type PhoneState, type PhoneStep } from './logic/game'
import { StepFrame } from './puzzles/frame'
import { JigsawPuzzle } from './puzzles/Jigsaw'
import { LockPuzzle } from './puzzles/Lock'
import { PianoPuzzle } from './puzzles/Piano'
import { SelfiePuzzle } from './puzzles/Selfie'
import { SlidePuzzle } from './puzzles/Slide'
import {
  CantConnect, CheckinScreen, ClockStopped, Done, Expired, Intro, KioskHandoff, NotStarted, RevealScreen, Waiting,
  type CheckinView,
} from './screens'
import { useHunt } from './session'
import { getDevice, getIntroSeen, getSeen, setDevice, setIntroSeen, setSeen } from './storage'
import { CipherClue, CipherScreen, HintButton, HintCard, Icon, MooseSays, NfcCard, OfflineBanner, RoomPhoto, Spinner, TopBar } from './ui'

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

  const runCheckin = useCallback(async (tag: string) => {
    setCheckin({ phase: 'loading' })
    const retry = () => { void runCheckin(tag) }
    try {
      const r = await checkinTag(token, tag)
      hunt.setOffline(false)
      if (r.result === 'ok') {
        accept(r.state)
        setCheckin(null)
      } else {
        setCheckin({ phase: 'result', r, viaLetters: false })
        if (r.result === 'nojoin') setDevice(null)
        void hunt.refresh()
      }
    } catch (e) {
      setCheckin(e instanceof NetError ? { phase: 'net', retry } : { phase: 'result', r: { result: 'unknown' }, viaLetters: false })
    }
  }, [token, accept, hunt])

  const handledTag = useRef<string | null>(null)
  useEffect(() => {
    if (!tagId || handledTag.current === tagId) return
    handledTag.current = tagId
    void runCheckin(tagId)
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
  const cipher = isCipherStep(step, session.phase)

  return (
    <>
      {cipher ? null : <TopBar state={state} />}
      <StepScreen key={`${session.id}:${step.n}:${session.phase}`} state={state} step={step} hunt={hunt} />
    </>
  )
}

/** Mysterious cipher vibe, no step chrome. */
function isCipherStep(step: PhoneStep, phase: string | null) {
  if (step.type === 'riddle' || step.type === 'collar' || step.type === 'jigsaw' || step.type === 'slide') return true
  if (step.type === 'piano' && phase !== 'lock' && phase !== 'play') return true
  if (step.type === 'treasure' && phase !== 'dug') return true
  return false
}

function StepScreen({
  state, step, hunt,
}: {
  state: PhoneState
  step: PhoneStep
  hunt: ReturnType<typeof useHunt>
}) {
  const { session } = state
  const phase = session.phase
  const ladder = ladderFor(step, phase)
  const level = session.hintLevel
  const paused = session.status === 'paused'
  const pending = hunt.pendingSolve(step.n, phase)
  const [lockBusy, setLockBusy] = useState(false)
  const [selfieBusy, setSelfieBusy] = useState(false)
  const [selfieError, setSelfieError] = useState<string | null>(null)
  const onHint = () => { void hunt.hint() }
  // Puzzles fire this from a timer after the win animation, so it must stay the same function.
  const solvedRef = useRef(hunt.solved)
  solvedRef.current = hunt.solved
  const onSolved = useCallback(() => { void solvedRef.current(step.n, phase) }, [step.n, phase])
  const photoUrl = state.steps.find((s) => s.type === 'jigsaw')?.config.jigsaw?.photoUrl
  const mapUrl = step.config.treasure?.mapUrl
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
      {kind ? <div className="p-kicker">{kind}</div> : null}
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
  const tagStep = (clue: ReactNode) => (
    <CipherScreen>
      <StepFrame
        head={banners}
        foot={hintBtn}
      >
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
            head={<>{banners}<MooseSays who="Moose">{step.clue}</MooseSays></>}
            step={step}
            sessionId={session.id}
            level={level}
            onHint={onHint}
            onSolved={onSolved}
            hintDisabled={paused}
            solvedPending={pending}
          />
        </CipherScreen>
      )
    case 'jigsaw':
      return (
        <CipherScreen>
          <JigsawPuzzle
            head={banners}
            step={step}
            sessionId={session.id}
            level={level}
            onHint={onHint}
            onPeek={() => { void hunt.hint(true) }}
            onSolved={onSolved}
            hintDisabled={paused}
          />
        </CipherScreen>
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
            photoUrl={photoUrl}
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
        <CipherScreen>
          <StepFrame head={banners} foot={hintBtn}>
            <MooseSays who="Moose">{step.clue}</MooseSays>
            {hints}
            {photoUrl ? <RoomPhoto src={photoUrl} caption="Find this room and find the next clue." /> : null}
            <NfcCard />
          </StepFrame>
        </CipherScreen>
      )
    case 'treasure':
      if (phase === 'b') {
        return (
          <CipherScreen>
            <StepFrame
              head={banners}
              foot={(
                <>
                  <button className="btn btn-gold btn-lg btn-block" onClick={onSolved} disabled={pending}>
                    {pending ? 'Sending…' : 'We found the bone!'}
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
            head={banners}
            step={step}
            level={level}
            onHint={onHint}
            hintDisabled={paused || selfieBusy}
            busy={selfieBusy}
            error={selfieError}
            onSubmit={async (blob) => {
              if (!device) {
                setSelfieError('This phone is not joined to the hunt.')
                return
              }
              setSelfieBusy(true)
              setSelfieError(null)
              try {
                const res = await submitSelfie(device, blob)
                hunt.setOffline(false)
                if (res.state) hunt.accept(res.state)
                if (!res.ok) {
                  setSelfieError(
                    res.reason === 'wrong_step'
                      ? 'This step already moved on — refresh and try again.'
                      : 'Could not unlock the map. Try another photo.',
                  )
                }
              } catch (e) {
                if (e instanceof NetError) {
                  hunt.setOffline(true)
                  setSelfieError('You are offline. Connect and try again.')
                } else {
                  setSelfieError(e instanceof Error ? e.message : 'Upload failed.')
                }
              } finally {
                setSelfieBusy(false)
              }
            }}
          />
        </CipherScreen>
      )
    case 'collar':
      return (
        <CipherScreen>
          <StepFrame head={banners} foot={hintBtn}>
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
