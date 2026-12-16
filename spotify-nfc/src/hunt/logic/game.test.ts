import { describe, expect, it } from 'vitest'
import { agoText, checkinCopy, elapsedMs, hintButtonLabel, ladderFor, revealFor, textHintCards, type PhoneState, type PhoneStep } from './game'

const step = (n: number, type: PhoneStep['type'], extra: Partial<PhoneStep> = {}): PhoneStep => ({
  n, type, short: '', kind: '', title: '', clue: '', clueB: null, hints: ['a', 'b', 'c'], diffHints: ['d1', 'd2'],
  playHints: ['p1', 'p2'], hintsB: ['b1', 'b2', 'b3'], beat: '', config: {}, tag: null, ...extra,
})

const state = (n: number, phase: string | null, type: PhoneStep['type'] = 'riddle'): PhoneState => ({
  serverNow: new Date().toISOString(),
  session: { id: 's', status: 'running', step: n, phase, hintLevel: 0, hintsUsed: 0, startedAt: null, stoppedAt: null, pausedAt: null, pausedTotalSeconds: 0, stepCount: 7 },
  hunt: { no: 1, slug: 'x', title: 'x', content: {} },
  steps: Array.from({ length: n }, (_, i) => step(i + 1, i + 1 === n ? type : 'riddle')),
  players: [], me: null, result: null,
})

describe('check-in results', () => {
  it('names the tag that was wrong or early', () => {
    expect(checkinCopy({ result: 'wrong', label: 'bathroom', step: 3 }).text).toContain('**bathroom**')
    const early = checkinCopy({ result: 'early', label: 'Moose’s collar', step: 3 })
    expect(early.title).toBe('Too early!')
    expect(early.text).toContain('further along the trail')
    expect(early.text).not.toMatch(/step \d/)
  })

  it('says who already found it, and how long ago', () => {
    expect(checkinCopy({ result: 'dupe', label: 'Food bowl', step: 2, byName: 'Shelby', agoSeconds: 130, byMe: false }).text)
      .toBe('Shelby checked in here 2 minutes ago. Keep following the trail.')
    expect(checkinCopy({ result: 'dupe', label: 'Food bowl', step: 2, byName: 'Noah', agoSeconds: 5, byMe: true }).text)
      .toContain('You already checked in')
    expect(checkinCopy({ result: 'dupe', label: 'Food bowl', step: 2, byName: 'Noah', agoSeconds: 5, byMe: true }).text)
      .not.toMatch(/step \d/)
  })

  it('explains letters that match no tag', () => {
    expect(checkinCopy({ result: 'unknown' }, true).title).toBe('No tag with those letters')
    expect(checkinCopy({ result: 'nojoin' }).title).toBe('You found a secret of this house!')
  })

  it('formats elapsed time', () => {
    expect([agoText(null), agoText(20), agoText(90), agoText(600), agoText(4000)])
      .toEqual(['just now', 'just now', '1 minute ago', '10 minutes ago', 'over an hour ago'])
  })

  it('adds 1 minute per hint to elapsed time', () => {
    const start = '2026-12-16T12:00:00.000Z'
    const now = Date.parse('2026-12-16T12:05:30.000Z')
    const base = { ...state(1, null).session, startedAt: start, hintsUsed: 0 }
    expect(elapsedMs(base, now)).toBe(330_000)
    expect(elapsedMs({ ...base, hintsUsed: 2 }, now)).toBe(450_000)
  })
})

describe('hint ladder', () => {
  it('picks the ladder for the step and phase', () => {
    expect(ladderFor(step(2, 'slide'), null)).toMatchObject({ kind: 'slide', max: 4 })
    expect(ladderFor(step(4, 'jigsaw'), 'jig')).toMatchObject({ kind: 'jig', max: 3 })
    expect(ladderFor(step(5, 'piano'), 'find')).toMatchObject({ kind: 'text', list: ['a', 'b', 'c'] })
    expect(ladderFor(step(5, 'piano'), 'lock')).toMatchObject({ kind: 'lock', list: ['d1', 'd2'] })
    expect(ladderFor(step(5, 'piano'), 'play')).toMatchObject({ kind: 'piano', max: 3 })
    expect(ladderFor(step(7, 'treasure'), 'b')).toMatchObject({ kind: 'text', list: ['b1', 'b2', 'b3'] })
  })

  it('labels the button', () => {
    expect([0, 1, 2].map((l) => hintButtonLabel(l, 3))).toEqual(['Hint', 'Another hint', 'Show me how'])
  })

  it('shows hints so far, then only the answer', () => {
    expect(textHintCards(['a', 'b', 'c'], 1)).toEqual([{ label: 'Hint', text: 'a', final: false }])
    expect(textHintCards(['a', 'b', 'c'], 2).map((c) => c.label)).toEqual(['Hint 1', 'Hint 2'])
    expect(textHintCards(['a', 'b', 'c'], 5)).toEqual([{ label: 'Show me how', text: 'c', final: true }])
  })
})

describe('reveals', () => {
  it('shows the step-done screen once per new step', () => {
    expect(revealFor({ step: 1, phase: null }, state(2, null, 'slide'))).toEqual({ kind: 'step', done: 1 })
    expect(revealFor({ step: 2, phase: null }, state(2, null, 'slide'))).toBeNull()
    expect(revealFor(null, state(2, null))).toBeNull()
  })

  it('shows riddle 2 after the back door tag', () => {
    expect(revealFor({ step: 7, phase: 'a' }, state(7, 'b', 'treasure'))).toEqual({ kind: 'tag7a' })
    expect(revealFor({ step: 5, phase: 'find' }, state(5, 'play', 'piano'))).toBeNull()
  })
})
