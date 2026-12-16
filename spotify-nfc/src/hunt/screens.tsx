import type { ReactNode } from 'react'
import { checkinCopy, currentStep, fmtClock, type CheckinResult, type PhoneState, type PhoneStep, type Reveal } from './logic/game'
import { CenterScreen, ClueStickerTutorial, Coaster, Icon, Moose, MooseSays, Rich, Timer, TopBar } from './ui'

export function NotStarted({ onRetry }: { onRetry: () => void }) {
  return (
    <CenterScreen
      icon="clock"
      tone="warn"
      title="No hunt running yet"
      text="Moose hasn’t lost his bone today. Tap “Start the hunt” on the hub, then scan the new code."
      foot={<button className="btn btn-primary btn-block" onClick={onRetry}>Try again</button>}
    />
  )
}

export function Expired({ onRetry, ended }: { onRetry?: () => void; ended?: boolean }) {
  return (
    <CenterScreen
      icon="lock"
      tone="clay"
      title={ended ? 'This hunt ended' : 'This hunt link expired'}
      text={ended
        ? 'Someone ended the hunt on the hub. Scan the code on the hub to join the next one.'
        : 'That hunt already ended, or a new one started. Scan the code on the hub to join the current hunt.'}
      foot={onRetry ? <button className="btn btn-secondary btn-block" onClick={onRetry}>I scanned a new code</button> : undefined}
    />
  )
}

export function CantConnect({ onRetry }: { onRetry: () => void }) {
  return (
    <CenterScreen
      icon="wifioff"
      tone="alert"
      title="Can’t reach the hunt"
      text="Your phone couldn’t connect. Check your Wi-Fi, then try again."
      foot={<button className="btn btn-primary btn-lg btn-block" onClick={onRetry}>Try again</button>}
    />
  )
}

export function Waiting({ state }: { state: PhoneState }) {
  return (
    <CenterScreen moose title={`You’re in, ${state.me?.name || 'Detective'}.`} text="Waiting for someone to tap “Begin the hunt” on the hub.">
      <div className="p-card p-players">
        <div className="label" style={{ marginBottom: 8 }}>Detectives here</div>
        {state.players.map((p) => (
          <div key={p.id} className="p-player">
            <span className="avatar" data-color={p.color}>{p.name.slice(0, 1).toUpperCase()}</span>
            {p.name}
          </div>
        ))}
      </div>
    </CenterScreen>
  )
}

export function Intro({ state, onGo }: { state: PhoneState; onGo: () => void }) {
  return (
    <>
      <TopBar state={state} />
      <div className="p-body">
        <h1 className="p-h1">{state.hunt.title}</h1>
        {state.hunt.content.intro ? <MooseSays who="Moose">{state.hunt.content.intro}</MooseSays> : null}
        <ClueStickerTutorial />
      </div>
      <div className="p-foot">
        <button className="btn btn-gold btn-lg btn-block" onClick={onGo}>Read the first clue</button>
      </div>
    </>
  )
}

export function RevealScreen({ state, reveal, onNext }: { state: PhoneState; reveal: NonNullable<Reveal>; onNext: () => void }) {
  const next = currentStep(state)
  if (reveal.kind === 'tag7a') {
    return (
      <>
        <TopBar state={state} />
        <div className="p-body">
          <div className="p-kicker">Got it!{next.tag ? ` ${next.tag}` : ''}</div>
          <h1 className="p-h1">Dig map unlocked</h1>
          {next.config.tagReveal ? <MooseSays who="Moose">{next.config.tagReveal}</MooseSays> : null}
        </div>
        <div className="p-foot"><button className="btn btn-gold btn-lg btn-block" onClick={onNext}>Open the map</button></div>
      </>
    )
  }
  const done = state.steps.find((s) => s.n === reveal.done) as PhoneStep
  const trashSlide = done.type === 'slide' && done.config.slide?.theme === 'trash'
  const crateSlide = done.type === 'slide' && !trashSlide
  const unlockTrashDig = next.type === 'slide' && next.config.slide?.theme === 'trash'
  const unlockCrate = next.type === 'slide' && !unlockTrashDig

  let clueClass = 'p-nextclue paper'
  let clueLabel = 'Next clue'
  let clueBody = next.clue
  let cta = 'Got it, go'
  if (trashSlide) {
    clueClass = 'p-nextclue torn'
    clueLabel = 'You pulled this from the trash'
    clueBody = 'You found a torn photo — but the pieces are still mixed up. Put it back together.'
    cta = 'Open the torn photo puzzle'
  } else if (crateSlide) {
    clueClass = 'p-nextclue scroll'
    clueLabel = 'The scroll says'
    clueBody = next.clue
    cta = next.type === 'jigsaw' ? 'Open the photo puzzle' : 'Got it, go'
  } else if (unlockTrashDig) {
    clueBody = 'Puzzle unlocked: dig through the trash. Slide the scraps until the puzzle box drops into the can.'
    cta = 'Open the trash dig'
  } else if (unlockCrate) {
    clueBody = 'Puzzle unlocked: Moose’s crate. Slide the scroll out to get the next clue.'
    cta = 'Open the crate puzzle'
  } else if (next.type === 'jigsaw') {
    cta = 'Open the photo puzzle'
  }

  return (
    <>
      <TopBar state={state} />
      <div className="p-body">
        <div className="p-kicker">{done.tag ? `Got it! ${done.tag}` : 'Solved!'}</div>
        <h1 className="p-h1">
          {trashSlide ? 'Torn photo recovered' : 'Keep going'}
        </h1>
        {done.type === 'jigsaw' && done.config.diff?.found ? (
          <div className="p-banner ok"><Icon name="piano" />{done.config.diff.found}</div>
        ) : null}
        {(trashSlide || done.type !== 'slide') && done.beat ? (
          <MooseSays who="Moose remembers">{done.beat}</MooseSays>
        ) : null}
        <div className={clueClass}>
          <div className="label">{clueLabel}</div>
          <p>{clueBody}</p>
        </div>
        <p className="p-small">Saved on every phone and on the hub.</p>
      </div>
      <div className="p-foot">
        <button className="btn btn-gold btn-lg btn-block" onClick={onNext}>{cta}</button>
      </div>
    </>
  )
}

export function KioskHandoff({ state }: { state: PhoneState }) {
  const s = currentStep(state)
  return (
    <>
      <TopBar state={state} />
      <div className="p-body">
        <div className="p-center">
          <div className="bone-burst" aria-hidden="true">
            <span className="bone-burst-bit bit-1" />
            <span className="bone-burst-bit bit-2" />
            <span className="bone-burst-bit bit-3" />
            <span className="bone-burst-bit bit-4" />
            <span className="bone-burst-bit bit-5" />
            <span className="bone-burst-bit bit-6" />
            <span className="bone-burst-bit bit-7" />
            <span className="bone-burst-bit bit-8" />
            <span className="bone-burst-tilt">
              <svg className="bone-burst-bone" viewBox="0 0 120 56" fill="currentColor">
                <rect x="26" y="22" width="68" height="12" rx="3" />
                <circle cx="26" cy="18" r="11" />
                <circle cx="26" cy="38" r="11" />
                <circle cx="94" cy="18" r="11" />
                <circle cx="94" cy="38" r="11" />
              </svg>
            </span>
          </div>
          <div className="p-kicker">Last stop</div>
          <h1 className="p-h1">You found it! But you&apos;re not done yet — time is still ticking.</h1>
          {s.config.handoff ? (
            <MooseSays who="Moose">{s.config.handoff}</MooseSays>
          ) : (
            <MooseSays who="Moose">
              You found it! Go back inside and enter the code on the home hub to get a gift from me!
            </MooseSays>
          )}
        </div>
      </div>
      <div className="p-foot">
        <div className="p-card p-handoff"><Icon name="keypad" /><b>Enter the code on the home hub</b></div>
      </div>
    </>
  )
}

export function ClockStopped({ state }: { state: PhoneState }) {
  const coasters = state.hunt.content.coasters !== false
  return (
    <>
      <TopBar state={state} />
      <div className="p-body">
        <div className="p-center">
          <div className="p-icon-circle tone-star"><Icon name="check" size={52} /></div>
          <div className="p-kicker">Clock stopped</div>
          <Timer session={state.session} className="p-clock" />
          <h1 className="p-h1" style={{ marginTop: 14 }}>Bone found!</h1>
          <p className="p-text">
            {coasters ? 'Name your team on the hub to get on the leaderboard and claim your coasters.' : 'Name your team on the hub to get on the leaderboard.'}
          </p>
        </div>
      </div>
      <div className="p-foot">
        <div className="p-card p-handoff"><Icon name="keypad" /><b>Go to the hub to name your team</b></div>
      </div>
    </>
  )
}

export function Done({ state }: { state: PhoneState }) {
  const r = state.result!
  const time = fmtClock(r.seconds * 1000)
  const coasters = state.hunt.content.coasters !== false && (r.coasters ?? 0) > 0
  return (
    <div className="p-body top">
      <div className="p-center">
        <Moose className="p-moose-hero" />
        <h1 className="p-h1" style={{ marginTop: 12 }}>{r.teamName} is #{r.rank}!</h1>
        <p className="p-text">Bone found in {time}.{coasters ? ' Your coaster is being made:' : ''}</p>
        {coasters ? <Coaster name={r.teamName} size={200} caption={state.hunt.content.coasterCaption || state.hunt.title} time={time} /> : null}
        <p className="p-text" style={{ marginTop: 14 }}>Moose is celebrating with one (1) prized bone, chewed carefully.</p>
      </div>
    </div>
  )
}

export type CheckinView =
  | { phase: 'loading' }
  | { phase: 'result'; r: Exclude<CheckinResult, { result: 'ok' }>; viaLetters: boolean }
  | { phase: 'net'; retry: () => void }

export function CheckinScreen({ view, state, onBack }: { view: CheckinView; state: PhoneState | null; onBack: () => void }) {
  const bar = state ? <TopBar state={state} /> : null
  if (view.phase === 'loading') {
    return (
      <>
        {bar}
        <div className="p-body top">
          <div className="p-center">
            <div className="p-spinner" aria-hidden="true" />
            <h1 className="p-h2" style={{ marginTop: 20 }}>Checking in…</h1>
            <p className="p-text" role="status">Asking the hunt if this is the right spot.</p>
          </div>
        </div>
      </>
    )
  }
  const back = <button className="btn btn-secondary btn-block" onClick={onBack}>Back to the clue</button>
  if (view.phase === 'net') {
    return (
      <>
        {bar}
        <CenterScreen
          icon="wifioff"
          tone="alert"
          title="Couldn’t check in"
          text="Your phone couldn’t reach the hunt, so this tap didn’t count yet. Check your Wi-Fi, then try again or tap the tag again."
          foot={<><button className="btn btn-primary btn-lg btn-block" onClick={view.retry}>Try again</button>{back}</>}
        />
      </>
    )
  }
  const copy = checkinCopy(view.r, view.viaLetters)
  let foot: ReactNode = back
  if (view.r.result === 'dupe') foot = <button className="btn btn-primary btn-lg btn-block" onClick={onBack}>See the current clue</button>
  else if (view.r.result === 'nojoin') foot = null
  else if (view.r.result === 'not_started' || view.r.result === 'expired') foot = <button className="btn btn-secondary btn-block" onClick={onBack}>OK</button>
  return (
    <>
      {view.r.result === 'nojoin' ? null : bar}
      <CenterScreen icon={copy.icon} tone={copy.tone} title={copy.title} text={<Rich text={copy.text} />} foot={foot} />
    </>
  )
}
