// Shapes of the hunt_phone_state payload, the shared hint ladder and check-in copy.
import type { SlideConfig } from './slide'

export type StepType = 'riddle' | 'slide' | 'jigsaw' | 'piano' | 'collar' | 'treasure'
export type Status = 'lobby' | 'running' | 'paused' | 'finished' | 'ended'

export interface JigsawConfig { photoUrl: string; cols: number; rows: number; tray: number[]; placeholder?: boolean }
export interface DiffConfig {
  photoA: string
  photoB: string
  targetBox: { x: number; y: number; w: number; h: number }
  target: string
  options: string[]
  found: string
  show: string
  placeholder?: boolean
}
export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs'
export interface PianoConfig {
  word: string
  /** Riddle verse shown on the parchment card (play phase). */
  clue: string
  /** Short Moose bubble above the riddle card. */
  lead?: string
  kind?: string
  placeholder?: boolean
  /** Suit order for the 4-digit lock UI. The actual code never leaves the server. */
  suits?: Suit[]
  lockClue?: string
  /** Altered room photo shown during the piano lock phase (differences hide the playing cards). */
  lockPhotoUrl?: string
  /** Present in seeded config for local/dev lock testing only — production lock checks the server. */
  lockCode?: string
}
export interface TreasureConfig {
  /** Dig map shown after the Moose selfie unlocks phase b. */
  mapUrl?: string
}

export interface StepConfig {
  placeholder?: boolean
  slide?: SlideConfig
  jigsaw?: JigsawConfig
  diff?: DiffConfig
  piano?: PianoConfig
  treasure?: TreasureConfig
  tagReveal?: string
  handoff?: string
}

export interface PhoneStep {
  n: number
  type: StepType
  short: string
  kind: string
  title: string
  clue: string
  clueB: string | null
  hints: string[]
  diffHints: string[]
  playHints: string[]
  hintsB: string[]
  beat: string
  config: StepConfig
  tag: string | null
}

export interface PhonePlayer { id: string; name: string; color: string }

export interface PhoneSession {
  id: string
  status: Status
  step: number
  phase: string | null
  hintLevel: number
  hintsUsed: number
  startedAt: string | null
  stoppedAt: string | null
  pausedAt: string | null
  pausedTotalSeconds: number
  stepCount: number
}

export interface PhoneState {
  serverNow: string
  session: PhoneSession
  hunt: { no: number; slug: string; title: string; content: { intro?: string; coasters?: boolean; coasterCaption?: string } }
  steps: PhoneStep[]
  players: PhonePlayer[]
  me: PhonePlayer | null
  result: { teamName: string; seconds: number; coasters: number | null; rank: number; total: number } | null
  deviceToken?: string
}

export const COLORS = ['honey', 'clay', 'moss', 'fjord', 'plum', 'berry', 'ocean', 'pine'] as const
export const NAME_MAX = 20

export const currentStep = (st: PhoneState) => st.steps.find((s) => s.n === st.session.step) ?? st.steps[st.steps.length - 1]

export const HINT_PENALTY_SECONDS = 60

/** Milliseconds on the hunt clock, from the server's timestamps, our clock offset, and +1:00 per hint. */
export function elapsedMs(s: PhoneSession, serverNowMs: number) {
  if (!s.startedAt) return 0
  const end = s.stoppedAt ? Date.parse(s.stoppedAt) : s.pausedAt ? Date.parse(s.pausedAt) : serverNowMs
  const penalty = (s.hintsUsed ?? 0) * HINT_PENALTY_SECONDS * 1000
  return Math.max(0, end - Date.parse(s.startedAt) - s.pausedTotalSeconds * 1000 + penalty)
}

export function fmtClock(ms: number) {
  const t = Math.floor(ms / 1000)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sec = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

export type LadderKind = 'text' | 'slide' | 'jig' | 'lock' | 'piano'
export interface Ladder { kind: LadderKind; list: string[]; max: number }

/** One hint ladder per step and phase. The last rung is always "Show me how". */
export function ladderFor(step: PhoneStep, phase: string | null): Ladder {
  if (step.type === 'slide') return { kind: 'slide', list: step.hints, max: 4 }
  if (step.type === 'jigsaw') return { kind: 'jig', list: step.hints, max: 3 }
  if (step.type === 'piano' && phase === 'lock') {
    const list = step.diffHints
    return { kind: 'lock', list, max: list.length || 1 }
  }
  if (step.type === 'piano' && phase === 'play') return { kind: 'piano', list: step.playHints, max: 3 }
  const list = step.type === 'treasure' && (phase === 'b' || phase === 'dug') ? step.hintsB : step.hints
  return { kind: 'text', list, max: list.length || 1 }
}

export function hintButtonLabel(level: number, max: number) {
  if (level >= max - 1) return 'Show me how'
  return level ? 'Another hint' : 'Hint'
}

/** Text hint cards to show: every hint so far, or only the final one once "Show me how" is open. */
export function textHintCards(list: string[], level: number) {
  if (!list.length || level <= 0) return []
  const final = level >= list.length
  const from = final ? list.length - 1 : 0
  return list.slice(from, Math.min(level, list.length)).map((text, k) => ({
    label: final ? 'Show me how' : level > 1 ? `Hint ${from + k + 1}` : 'Hint',
    text,
    final,
  }))
}

export type CheckinResult =
  | { result: 'ok'; label: string; step: number; phase: string | null; state: PhoneState }
  | { result: 'wrong'; label: string; step: number }
  | { result: 'early'; label: string; step: number }
  | { result: 'dupe'; label: string; step: number; byName: string | null; agoSeconds: number | null; byMe: boolean }
  | { result: 'unknown'; step?: number }
  | { result: 'nojoin' | 'not_started' | 'expired' }

export type CheckinTone = 'alert' | 'warn' | 'ok' | 'info'
export interface CheckinCopy { title: string; text: string; tone: CheckinTone; icon: 'x' | 'lock' | 'check' | 'nfc' | 'clock' }

export function agoText(seconds: number | null) {
  if (seconds == null || seconds < 60) return 'just now'
  if (seconds < 120) return '1 minute ago'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`
  return 'over an hour ago'
}

/** What a phone shows for a check-in that didn't move the hunt forward. */
export function checkinCopy(r: Exclude<CheckinResult, { result: 'ok' }>, viaLetters = false): CheckinCopy {
  switch (r.result) {
    case 'wrong':
      return { tone: 'alert', icon: 'x', title: 'Not this one', text: `That’s the **${r.label}** tag. It isn’t on Moose’s trail. Re-read the clue and keep sniffing.` }
    case 'early':
      return { tone: 'warn', icon: 'lock', title: 'Too early!', text: `You found the **${r.label}** tag, but that’s further along the trail. Remember it and come back to the clue you’re on.` }
    case 'dupe':
      return {
        tone: 'ok',
        icon: 'check',
        title: 'Already found',
        text: r.byMe
          ? `You already checked in at the ${r.label}. Keep following the trail.`
          : `${r.byName || 'A teammate'} checked in here ${agoText(r.agoSeconds)}. Keep following the trail.`,
      }
    case 'unknown':
      return viaLetters
        ? { tone: 'alert', icon: 'x', title: 'No tag with those letters', text: 'Check the 4 letters printed on the tag and try again. They’re not Moose’s 5-digit code.' }
        : { tone: 'alert', icon: 'x', title: 'Not a hunt tag', text: 'This tag isn’t part of the hunt. Re-read the clue and keep sniffing.' }
    case 'not_started':
      return { tone: 'warn', icon: 'clock', title: 'The hunt hasn’t started', text: 'Wait for someone to tap “Begin the hunt” on the hub, then tap the tag again.' }
    case 'expired':
      return { tone: 'warn', icon: 'lock', title: 'You found a secret of this house!', text: 'That escape game isn’t active anymore. Ask the Chungs how to play an escape game!' }
    case 'nojoin':
      return { tone: 'info', icon: 'nfc', title: 'You found a secret of this house!', text: 'This tag is part of an escape game, and there isn’t one active on your phone right now. Ask the Chungs how to play!' }
  }
}

/** What changed since this phone last looked: drives the "step done" and "riddle 2" reveal screens. */
export type Reveal = { kind: 'step'; done: number } | { kind: 'tag7a' } | null

export function revealFor(seen: { step: number; phase: string | null } | null, st: PhoneState): Reveal {
  if (!seen) return null
  const { step, phase, status } = st.session
  if (status !== 'running' && status !== 'paused') return null
  if (seen.step < step) return { kind: 'step', done: step - 1 }
  const s = currentStep(st)
  if (seen.step === step && s?.type === 'treasure' && seen.phase === 'a' && phase === 'b') return { kind: 'tag7a' }
  return null
}
