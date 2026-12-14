import { describe, expect, it } from 'vitest'
import { NoteGate, checkAnswer, detectPitch, noteName, pushNote } from './pitch'

const RATE = 44100

/** A piano-ish tone: fundamental plus decaying harmonics. */
function tone(hz: number, amp = 0.4, n = 2048) {
  const buf = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / RATE
    buf[i] = amp * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(4 * Math.PI * hz * t) + 0.25 * Math.sin(6 * Math.PI * hz * t))
  }
  return buf
}

describe('pitch detection', () => {
  it.each([
    ['B', 246.94], ['A', 220], ['D', 293.66], ['G', 392], ['E', 329.63], ['C', 523.25], ['F', 174.61],
  ])('hears %s', (name, hz) => {
    const f = detectPitch(tone(hz), RATE)
    expect(f).not.toBeNull()
    expect(noteName(f!)).toBe(name)
  })

  it('ignores near-silence', () => {
    expect(detectPitch(tone(440, 0.0002), RATE, 0.001)).toBeNull()
  })

  it('tolerates a slightly out-of-tune piano but not a note in between', () => {
    expect(noteName(440 * 2 ** (25 / 1200))).toBe('A')
    expect(noteName(440 * 2 ** (-25 / 1200))).toBe('A')
    expect(noteName(440 * 2 ** (50 / 1200))).toBeNull()
  })

  it('names black keys as sharps, which never match a letter', () => {
    expect(noteName(466.16)).toBe('A#')
  })
})

describe('note gate', () => {
  it('needs a held note and fires once per press', () => {
    const g = new NoteGate(3)
    expect([g.feed('B'), g.feed('B'), g.feed('B'), g.feed('B')]).toEqual([null, null, 'B', null])
    g.feed(null)
    expect([g.feed('B'), g.feed('B'), g.feed('B')]).toEqual([null, null, 'B'])
  })

  it('drops a flicker to another note', () => {
    const g = new NoteGate(3)
    expect([g.feed('A'), g.feed('E'), g.feed('A'), g.feed('A')]).toEqual([null, null, null, null])
  })
})

describe('answer entry', () => {
  it('records every note until the word is full', () => {
    let entered = pushNote([], 5, 'B')
    entered = pushNote(entered, 5, 'F')
    entered = pushNote(entered, 5, 'A')
    expect(entered).toEqual(['B', 'F', 'A'])
    entered = pushNote(entered, 5, 'D')
    entered = pushNote(entered, 5, 'G')
    entered = pushNote(entered, 5, 'E')
    expect(entered).toEqual(['B', 'F', 'A', 'D', 'G'])
  })

  it('accepts only an exact ordered match on submit', () => {
    expect(checkAnswer(['B', 'A', 'D', 'G', 'E'], 'BADGE')).toBe(true)
    expect(checkAnswer(['B', 'A', 'D', 'G'], 'BADGE')).toBe(false)
    expect(checkAnswer(['B', 'A', 'F', 'G', 'E'], 'BADGE')).toBe(false)
  })
})
