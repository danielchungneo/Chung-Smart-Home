// Piano note detection for the "spell it on the piano" step. No dependencies: autocorrelation on
// raw microphone samples, then the nearest equal-tempered note. Only the letter matters (any octave).

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** Default loudness gate for mic note detection. Lower = more sensitive (hears quieter piano). */
export const DEFAULT_QUIET_RMS = 0.001
/** @deprecated Use DEFAULT_QUIET_RMS */
export const QUIET_RMS = DEFAULT_QUIET_RMS

export const QUIET_RMS_MIN = 0.0005
export const QUIET_RMS_MAX = 0.03

const MIN_HZ = 60
const MAX_HZ = 1500

export function rms(buf: Float32Array) {
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
  return Math.sqrt(sum / buf.length)
}

export function clampQuietRms(v: number) {
  if (!Number.isFinite(v)) return DEFAULT_QUIET_RMS
  return Math.min(QUIET_RMS_MAX, Math.max(QUIET_RMS_MIN, v))
}

/** Fundamental frequency in Hz, or null when the sound is too quiet or has no clear pitch. */
export function detectPitch(buf: Float32Array, sampleRate: number, minRms = DEFAULT_QUIET_RMS): number | null {
  if (rms(buf) < minRms) return null
  const n = buf.length
  const minLag = Math.floor(sampleRate / MAX_HZ)
  const maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), n - 1)
  const corr = new Float32Array(maxLag + 1)
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0
    for (let i = 0; i + lag < n; i++) sum += buf[i] * buf[i + lag]
    corr[lag] = sum / (n - lag)
  }
  let energy = 0
  for (let i = 0; i < n; i++) energy += buf[i] * buf[i]
  energy /= n

  // First lag after the correlation dips that comes close to the best peak: avoids octave errors.
  let best = -1
  let bestVal = 0
  for (let lag = minLag; lag <= maxLag; lag++) if (corr[lag] > bestVal) { bestVal = corr[lag]; best = lag }
  if (best < 0 || bestVal < energy * 0.3) return null
  let lag = minLag
  while (lag < maxLag && corr[lag] > 0) lag++
  for (; lag <= maxLag; lag++) {
    if (corr[lag] >= bestVal * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= (corr[lag + 1] ?? 0)) { best = lag; break }
  }
  // Parabolic interpolation around the peak for sub-sample accuracy.
  const a = corr[best - 1] ?? corr[best]
  const b = corr[best]
  const c = corr[best + 1] ?? corr[best]
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1)
  return sampleRate / (best + (Number.isFinite(shift) ? shift : 0))
}

/** Note name for a frequency ('A', 'C#', ...), or null if it's between notes (more than 35 cents off). */
export function noteName(hz: number): string | null {
  if (!(hz > 0)) return null
  const midi = 69 + 12 * Math.log2(hz / 440)
  const nearest = Math.round(midi)
  if (Math.abs(midi - nearest) > 0.35) return null
  return NAMES[((nearest % 12) + 12) % 12]
}

/**
 * Turns per-frame notes into deliberate key presses: a note counts once it holds for `hold`
 * frames, and the same note only counts again after a gap (silence or another note).
 */
export class NoteGate {
  private current: string | null = null
  private frames = 0
  private fired = false
  constructor(private hold = 3) {}

  feed(note: string | null): string | null {
    if (note !== this.current) {
      this.current = note
      this.frames = 0
      this.fired = false
    }
    if (!note) return null
    this.frames++
    if (!this.fired && this.frames >= this.hold) {
      this.fired = true
      return note
    }
    return null
  }
}

/** Append a heard note to the attempt. Every note counts; nothing is filtered for correctness. */
export function pushNote(entered: string[], wordLength: number, note: string): string[] {
  if (entered.length >= wordLength) return entered
  return [...entered, note]
}

/** True when the player has filled every slot and the sequence matches the word. */
export function checkAnswer(entered: string[], word: string): boolean {
  return entered.length === word.length && entered.every((n, i) => n === word[i])
}

/** @deprecated Prefer pushNote + checkAnswer. Kept for any leftover call sites. */
export function spell(word: string, got: number, note: string): { got: number; wrong: string | null } {
  if (got >= word.length) return { got, wrong: null }
  if (note === word[got]) return { got: got + 1, wrong: null }
  return { got, wrong: note }
}
