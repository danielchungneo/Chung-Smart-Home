import type { ReactNode } from 'react'
import { checkinCopy, currentStep, fmtClock, type CheckinResult, type PhoneState, type PhoneStep, type Reveal } from './logic/game'
import { CenterScreen, Coaster, Icon, Moose, MooseSays, Rich, Timer, TopBar } from './ui'

export function NotStarted({ onRetry }: { onRetry: () => void }) {
  return (
    <CenterScreen
      icon="clock"
      tone="warn"
      title="No hunt running yet"
      text="Moose hasn’t stolen anything today. Tap “Start the hunt” on the hub, then scan the new code."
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
        <div className="p-kicker">Case file #{state.hunt.no}</div>
        <h1 className="p-h1">{state.hunt.title}</h1>
        {state.hunt.content.intro ? <MooseSays who="A note from Moose">{state.hunt.content.intro}</MooseSays> : null}
        <div className="p-card">
          <b>How it works</b>
          <ol>
            <li>Read the clue here.</li>
            <li>Find the spot and tap its tag, or solve the puzzle.</li>
            <li>{state.session.stepCount} steps. The last one ends at the hub.</li>
          </ol>
        </div>
      </div>
      <div className="p-foot">
        <button className="btn btn-gold btn-lg btn-block" onClick={onGo}>Read the first clue</button>
      </div>
    </>
  )
}

export function RevealScreen({ state, reveal, onNext }: { state: PhoneState; reveal: NonNullable<Reveal>; onNext: () => void }) {
  const total = state.session.stepCount
  const next = currentStep(state)
  if (reveal.kind === 'tag7a') {
    return (
      <>
        <TopBar state={state} />
        <div className="p-body">
          <div className="p-kicker">Got it!{next.tag ? ` ${next.tag}` : ''}</div>
          <h1 className="p-h1">One more riddle…</h1>
          {next.config.tagReveal ? <MooseSays>{next.config.tagReveal}</MooseSays> : null}
          <div className="p-nextclue paper">
            <div className="label">Riddle 2 of 2</div>
            <p>{next.clueB}</p>
          </div>
        </div>
        <div className="p-foot"><button className="btn btn-gold btn-lg btn-block" onClick={onNext}>Go dig</button></div>
      </>
    )
  }
  const done = state.steps.find((s) => s.n === reveal.done) as PhoneStep
  const trashSlide = done.type === 'slide' && done.config.slide?.theme === 'trash'
  const crateSlide = done.type === 'slide' && !trashSlide
  const unlockTrashDig = next.type === 'slide' && next.config.slide?.theme === 'trash'
  const unlockCrate = next.type === 'slide' && !unlockTrashDig

  let clueClass = 'p-nextclue paper'
  let clueLabel = `Next clue · step ${next.n}`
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
          {trashSlide ? 'Torn photo recovered' : `Step ${done.n} of ${total} done`}
        </h1>
        {done.type === 'jigsaw' && done.config.diff?.found ? (
          <div className="p-banner ok"><Icon name="piano" />{done.config.diff.found}</div>
        ) : null}
        {(trashSlide || done.type !== 'slide') && done.beat ? (
          <MooseSays who="Moose’s confession">{done.beat}</MooseSays>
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
          <div className="bonecode" aria-hidden="true"><Icon name="bone" /><span className="dots">• • • • •</span></div>
          <div className="p-kicker">Step {s.n} of {state.session.stepCount} · last stop</div>
          <h1 className="p-h1">Head to the kiosk and enter the code from the bone.</h1>
          <p className="p-text">The clock is still running. It stops when the hub accepts Moose’s 5-digit code.</p>
          {s.config.handoff ? <MooseSays>{s.config.handoff}</MooseSays> : null}
        </div>
      </div>
      <div className="p-foot">
        <div className="p-card p-handoff"><Icon name="keypad" /><b>Enter the code on the hub’s keypad</b></div>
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
          <h1 className="p-h1" style={{ marginTop: 14 }}>Case closed!</h1>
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
        <p className="p-text">Case closed in {time}.{coasters ? ' Your coaster is being made:' : ''}</p>
        {coasters ? <Coaster name={r.teamName} size={200} caption={state.hunt.content.coasterCaption || state.hunt.title} time={time} /> : null}
        <p className="p-text" style={{ marginTop: 14 }}>Moose is serving his sentence: one (1) real bone.</p>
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
