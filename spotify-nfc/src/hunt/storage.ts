// What a phone remembers between taps and reloads. Tag taps open a fresh page, so everything
// that matters (device token, puzzle progress, unsent solves) lives in localStorage.

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode or full: progress just won't survive a reload */
  }
}

export interface Device { token: string; sessionId: string }
export const getDevice = () => read<Device>('hunt.device')
export const setDevice = (d: Device | null) => write('hunt.device', d)

export interface Profile { name: string; color: string }
export const getProfile = () => read<Profile>('hunt.profile')
export const setProfile = (p: Profile) => write('hunt.profile', p)

export const getJoinToken = () => read<string>('hunt.join')
export const setJoinToken = (t: string | null) => write('hunt.join', t)

export interface Seen { step: number; phase: string | null }
export const getSeen = (sid: string) => read<Seen>(`hunt.seen.${sid}`)
export const setSeen = (sid: string, seen: Seen) => write(`hunt.seen.${sid}`, seen)

export const getIntroSeen = (sid: string) => read<boolean>(`hunt.intro.${sid}`) === true
export const setIntroSeen = (sid: string) => write(`hunt.intro.${sid}`, true)

/** Per-session puzzle progress (slide pieces, placed jigsaw pieces, piano letters). */
export function getProgress<T>(sid: string, key: string) {
  return read<T>(`hunt.p.${sid}.${key}`)
}
export function setProgress(sid: string, key: string, value: unknown) {
  write(`hunt.p.${sid}.${key}`, value)
}

/** Piano mic loudness gate (RMS). Device-wide so you can dial it in once per phone. */
export const getPianoQuietRms = () => read<number>('hunt.piano.quietRms')
export const setPianoQuietRms = (v: number) => write('hunt.piano.quietRms', v)

/** Solves and hint presses made while offline, replayed in order when the phone reconnects. */
export type QueuedAction =
  | { kind: 'puzzle'; sessionId: string; step: number; phase: string | null }
  | { kind: 'hint'; sessionId: string; step: number; phase: string | null; peek: boolean }

export const getQueue = () => read<QueuedAction[]>('hunt.queue') ?? []
export const setQueue = (q: QueuedAction[]) => write('hunt.queue', q.length ? q : null)
export function enqueue(a: QueuedAction) {
  const q = getQueue()
  if (a.kind === 'puzzle' && q.some((x) => x.kind === 'puzzle' && x.sessionId === a.sessionId && x.step === a.step && x.phase === a.phase)) return
  setQueue([...q, a])
}
