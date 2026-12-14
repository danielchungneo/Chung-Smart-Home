import { describe, expect, it } from 'vitest'
import { TRASH_SLIDE, applyMove, canMove, isWon, nextMove, solve, type Piece, type SlideConfig } from './slide'

const CRATE: SlideConfig = {
  w: 5,
  h: 6,
  exit: 2,
  pieces: [
    { t: 'scroll', x: 2, y: 0 }, { t: 'red', x: 2, y: 4 }, { t: 'red', x: 3, y: 2 }, { t: 'Lr', x: 0, y: 3 },
    { t: 'Ll', x: 0, y: 1 }, { t: 'g2v', x: 4, y: 0 }, { t: 'g2v', x: 3, y: 0 }, { t: 'g2h', x: 0, y: 0 },
    { t: 'g1', x: 4, y: 4 }, { t: 'g1', x: 2, y: 3 }, { t: 'g1', x: 1, y: 4 },
  ],
}

describe('crate puzzle solver', () => {
  it('finds the 22-move shortest solution from the start', () => {
    const path = solve(CRATE, CRATE.pieces)
    expect(path).toHaveLength(22)
    const end = path.reduce<Piece[]>((ps, m) => {
      expect(canMove(CRATE, ps, m.i, m.mx, m.my)).toBe(true)
      return applyMove(ps, m)
    }, CRATE.pieces)
    expect(isWon(CRATE, end)).toBe(true)
  })

  it('re-plans from the middle of a solve', () => {
    const path = solve(CRATE, CRATE.pieces)
    const mid = path.slice(0, 7).reduce(applyMove, CRATE.pieces)
    expect(solve(CRATE, mid)).toHaveLength(15)
    expect(nextMove(CRATE, mid)).toEqual(path[7])
  })

  it('blocks moves into walls and other pieces', () => {
    expect(canMove(CRATE, CRATE.pieces, 0, 0, -1)).toBe(false)
    expect(canMove(CRATE, CRATE.pieces, 0, 0, 1)).toBe(true)
    expect(canMove(CRATE, CRATE.pieces, 7, -1, 0)).toBe(false)
  })

  it('has nothing to do once the scroll is out', () => {
    const won = CRATE.pieces.map((p, i) => (i === 0 ? { ...p, x: 2, y: 4 } : p))
    expect(solve(CRATE, won)).toEqual([])
    expect(nextMove(CRATE, won)).toBeNull()
  })
})

describe('trash dig puzzle', () => {
  it('walkthrough drops the puzzle box in the bin', () => {
    const path = TRASH_SLIDE.walkthrough!
    expect(path).toHaveLength(38)
    const end = path.reduce<Piece[]>((ps, m) => {
      expect(canMove(TRASH_SLIDE, ps, m.i, m.mx, m.my)).toBe(true)
      return applyMove(ps, m)
    }, TRASH_SLIDE.pieces)
    expect(isWon(TRASH_SLIDE, end)).toBe(true)
  })

  it('blocks moves into wall cells', () => {
    expect(canMove(TRASH_SLIDE, TRASH_SLIDE.pieces, 0, -1, 0)).toBe(false)
    expect(canMove(TRASH_SLIDE, TRASH_SLIDE.pieces, 0, 0, 1)).toBe(true)
  })
})
