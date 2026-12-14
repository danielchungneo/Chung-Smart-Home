import { describe, expect, it } from 'vitest'
import { NoteGate, detectPitch, noteName, spell } from './pitch'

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
    expect(detectPitch(tone(440, 0.002), RATE)).toBeNull()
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

describe('spelling', () => {
  it('keeps letters after a wrong note', () => {
    let s = spell('BADGE', 0, 'B')
    s = spell('BADGE', s.got, 'A')
    expect(s).toEqual({ got: 2, wrong: null })
    s = spell('BADGE', s.got, 'F')
    expect(s).toEqual({ got: 2, wrong: 'F' })
    s = spell('BADGE', s.got, 'D')
    expect(s).toEqual({ got: 3, wrong: null })
  })

  it('stops at the end of the word', () => {
    expect(spell('BADGE', 5, 'C')).toEqual({ got: 5, wrong: null })
  })
})
