// Sliding-block puzzle. The goal piece (index 0) wins when it sits in the bottom pocket.
// Optional wall cells carve a cross-shaped board (trash / trashcan layout).

export type PieceType =
  | 'box' | 'Lp' | 'Lo' | 'Ly' | 'Lg' | 'moon' | 'By' | 'Bg'
  | 'scroll' | 'red' | 'Lr' | 'Ll' | 'g1' | 'g2v' | 'g2h'
export interface Piece { t: PieceType; x: number; y: number }
export interface Move { i: number; mx: number; my: number }
export interface SlideConfig {
  w: number
  h: number
  /** Left column of the goal pocket (2 cells wide for a 2×2 box). */
  exit: number
  /** Top row of the goal pocket. Defaults to h - 2. */
  goalY?: number
  walls?: [number, number][]
  theme?: 'crate' | 'trash'
  /** Precomputed solution from the starting layout (avoids a slow BFS on the phone). */
  walkthrough?: Move[]
  pieces: Piece[]
}

export const SHAPES: Record<PieceType, [number, number][]> = {
  box: [[0, 0], [1, 0], [0, 1], [1, 1]],
  Lp: [[0, 0], [1, 0], [0, 1]],
  Lo: [[0, 0], [1, 0], [1, 1]],
  Ly: [[1, 0], [0, 1], [1, 1]],
  Lg: [[0, 0], [0, 1], [1, 1]],
  moon: [[0, 0], [1, 0]],
  By: [[0, 0]],
  Bg: [[0, 0]],
  // Legacy crate shapes (older sessions / tests).
  scroll: [[0, 0], [0, 1]],
  red: [[0, 0], [1, 0], [0, 1], [1, 1]],
  Lr: [[0, 0], [1, 0], [0, 1]],
  Ll: [[0, 0], [1, 0], [1, 1]],
  g1: [[0, 0]],
  g2v: [[0, 0], [0, 1]],
  g2h: [[0, 0], [1, 0]],
}

export const PIECE_NAME: Record<PieceType, string> = {
  box: 'Puzzle box',
  Lp: 'Purple scrap',
  Lo: 'Orange scrap',
  Ly: 'Yellow scrap',
  Lg: 'Green scrap',
  moon: 'Blue scrap',
  By: 'Yellow bit',
  Bg: 'Green bit',
  scroll: 'Scroll',
  red: 'Big red block',
  Lr: 'Green L block',
  Ll: 'Green L block',
  g1: 'Small stone',
  g2v: 'Tall stone',
  g2h: 'Wide stone',
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

export const dirWord = (m: Move) => (m.mx > 0 ? 'right' : m.mx < 0 ? 'left' : m.my > 0 ? 'down' : 'up')
export const dirArrow = (m: Move) => (m.mx > 0 ? '→' : m.mx < 0 ? '←' : m.my > 0 ? '↓' : '↑')

export function pieceSize(t: PieceType) {
  const cells = SHAPES[t]
  return { w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 }
}

export function goalY(cfg: SlideConfig) {
  return cfg.goalY ?? cfg.h - 2
}

function wallSet(cfg: SlideConfig) {
  return new Set((cfg.walls ?? []).map(([x, y]) => `${x},${y}`))
}

function grid(cfg: SlideConfig, ps: Piece[], skip: number) {
  const g = Array.from({ length: cfg.h }, () => Array<number>(cfg.w).fill(-1))
  const walls = wallSet(cfg)
  for (const key of walls) {
    const [x, y] = key.split(',').map(Number)
    if (y >= 0 && y < cfg.h && x >= 0 && x < cfg.w) g[y][x] = -2
  }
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
    if (x < 0 || y < 0 || x >= cfg.w || y >= cfg.h) return false
    if (g[y][x] !== -1) return false
  }
  return true
}

export function applyMove(ps: Piece[], m: Move): Piece[] {
  return ps.map((p, i) => (i === m.i ? { ...p, x: p.x + m.mx, y: p.y + m.my } : p))
}

export const isWon = (cfg: SlideConfig, ps: Piece[]) =>
  ps[0].x === cfg.exit && ps[0].y === goalY(cfg)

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

/** Cross-shaped trash dig: 2×2 puzzle box into the bottom bin (38-move solution). */
export const TRASH_SLIDE: SlideConfig = {
  w: 4,
  h: 8,
  exit: 1,
  goalY: 6,
  theme: 'trash',
  walls: [
    [0, 0], [3, 0], [0, 1], [3, 1],
    [0, 6], [3, 6], [0, 7], [3, 7],
  ],
  pieces: [
    { t: 'box', x: 1, y: 0 },
    { t: 'Lp', x: 0, y: 3 },
    { t: 'Lo', x: 2, y: 3 },
    { t: 'moon', x: 1, y: 4 },
    { t: 'By', x: 0, y: 5 },
    { t: 'Bg', x: 3, y: 5 },
  ],
  walkthrough: [
    { i: 0, mx: 0, my: 1 }, { i: 4, mx: 1, my: 0 }, { i: 4, mx: 1, my: 0 }, { i: 4, mx: 0, my: 1 },
    { i: 3, mx: 0, my: 1 }, { i: 1, mx: 0, my: 1 }, { i: 4, mx: 0, my: 1 }, { i: 3, mx: 0, my: 1 },
    { i: 5, mx: -1, my: 0 }, { i: 2, mx: 0, my: 1 }, { i: 0, mx: 0, my: 1 }, { i: 0, mx: -1, my: 0 },
    { i: 2, mx: 0, my: -1 }, { i: 1, mx: 1, my: 0 }, { i: 2, mx: 0, my: -1 }, { i: 5, mx: 1, my: 0 },
    { i: 1, mx: 1, my: 0 }, { i: 0, mx: 0, my: 1 }, { i: 2, mx: -1, my: 0 }, { i: 2, mx: 0, my: -1 },
    { i: 0, mx: 0, my: -1 }, { i: 1, mx: 0, my: -1 }, { i: 2, mx: 0, my: -1 }, { i: 1, mx: 0, my: -1 },
    { i: 3, mx: 0, my: -1 }, { i: 3, mx: 0, my: -1 }, { i: 3, mx: 1, my: 0 }, { i: 0, mx: 0, my: 1 },
    { i: 0, mx: 0, my: 1 }, { i: 1, mx: -1, my: 0 }, { i: 3, mx: 0, my: -1 }, { i: 4, mx: 0, my: -1 },
    { i: 4, mx: 0, my: -1 }, { i: 4, mx: 0, my: -1 }, { i: 4, mx: 1, my: 0 }, { i: 0, mx: 1, my: 0 },
    { i: 0, mx: 0, my: 1 }, { i: 0, mx: 0, my: 1 },
  ],
}
