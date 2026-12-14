// Sliding block puzzle (Layton-style crate): free single-cell moves in 4 directions.
// The scroll (piece 0) wins when it sits in the exit gap at the bottom of the board.

export type PieceType = 'scroll' | 'red' | 'Lr' | 'Ll' | 'g1' | 'g2v' | 'g2h'
export interface Piece { t: PieceType; x: number; y: number }
export interface Move { i: number; mx: number; my: number }
export interface SlideConfig { w: number; h: number; exit: number; pieces: Piece[] }

export const SHAPES: Record<PieceType, [number, number][]> = {
  scroll: [[0, 0], [0, 1]],
  red: [[0, 0], [1, 0], [0, 1], [1, 1]],
  Lr: [[0, 0], [1, 0], [0, 1]],
  Ll: [[0, 0], [1, 0], [1, 1]],
  g1: [[0, 0]],
  g2v: [[0, 0], [0, 1]],
  g2h: [[0, 0], [1, 0]],
}

export const PIECE_NAME: Record<PieceType, string> = {
  scroll: 'Scroll', red: 'Big red block', Lr: 'Green L block', Ll: 'Green L block',
  g1: 'Small stone', g2v: 'Tall stone', g2h: 'Wide stone',
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

export const dirWord = (m: Move) => (m.mx > 0 ? 'right' : m.mx < 0 ? 'left' : m.my > 0 ? 'down' : 'up')
export const dirArrow = (m: Move) => (m.mx > 0 ? '→' : m.mx < 0 ? '←' : m.my > 0 ? '↓' : '↑')

export function pieceSize(t: PieceType) {
  const cells = SHAPES[t]
  return { w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 }
}

function grid(cfg: SlideConfig, ps: Piece[], skip: number) {
  const g = Array.from({ length: cfg.h }, () => Array<number>(cfg.w).fill(-1))
  ps.forEach((p, i) => {
    if (i === skip) return
    for (const [dx, dy] of SHAPES[p.t]) g[p.y + dy][p.x + dx] = i
  })
  return g
}

export function canMove(cfg: SlideConfig, ps: Piece[], i: number, mx: number, my: number) {
  const g = grid(cfg, ps, i)
  const p = ps[i]
  for (const [dx, dy] of SHAPES[p.t]) {
    const x = p.x + dx + mx
    const y = p.y + dy + my
    if (x < 0 || y < 0 || x >= cfg.w || y >= cfg.h || g[y][x] !== -1) return false
  }
  return true
}

export function applyMove(ps: Piece[], m: Move): Piece[] {
  return ps.map((p, i) => (i === m.i ? { ...p, x: p.x + m.mx, y: p.y + m.my } : p))
}

export const isWon = (cfg: SlideConfig, ps: Piece[]) => ps[0].x === cfg.exit && ps[0].y === cfg.h - 2

/** Identical pieces are interchangeable, so the state key sorts positions per type. */
function key(ps: Piece[]) {
  const by: Record<string, string[]> = {}
  for (const p of ps) (by[p.t] ??= []).push(`${p.x},${p.y}`)
  return Object.keys(by).sort().map((t) => `${t}:${by[t].sort().join(';')}`).join('|')
}

/** Shortest solution from here (breadth-first). Empty when already solved or unsolvable. */
export function solve(cfg: SlideConfig, start: Piece[]): Move[] {
  const seen = new Map<string, { from: string; m: Move } | null>([[key(start), null]])
  let frontier = [start]
  while (frontier.length) {
    const next: Piece[][] = []
    for (const s of frontier) {
      if (isWon(cfg, s)) {
        const path: Move[] = []
        let e = seen.get(key(s))
        while (e) {
          path.unshift(e.m)
          e = seen.get(e.from)
        }
        return path
      }
      const k = key(s)
      s.forEach((_, i) => {
        for (const [mx, my] of DIRS) {
          if (!canMove(cfg, s, i, mx, my)) continue
          const n = applyMove(s, { i, mx, my })
          const nk = key(n)
          if (!seen.has(nk)) {
            seen.set(nk, { from: k, m: { i, mx, my } })
            next.push(n)
          }
        }
      })
    }
    frontier = next
  }
  return []
}

/** One move toward the shortest solution, for the outline / arrow hints. */
export const nextMove = (cfg: SlideConfig, ps: Piece[]): Move | null => solve(cfg, ps)[0] ?? null
