import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { PhoneStep } from '../logic/game'
import {
  PIECE_NAME, SHAPES, applyMove, canMove, dirArrow, dirWord, goalY, isWon, nextMove, pieceSize, solve,
  type Move, type Piece, type SlideConfig,
} from '../logic/slide'
import { getProgress, setProgress } from '../storage'
import { HintButton, HintCard, Icon } from '../ui'
import { StepFrame, useFit } from './frame'

interface Saved { pieces: Piece[]; moves: number }

/** Single SVG outline for a polyomino — no per-cell seams. */
function polyominoPath(shape: [number, number][], sc: number, radius: number): string {
  const key = (x: number, y: number) => `${x},${y}`
  const cells = new Set(shape.map(([x, y]) => key(x, y)))
  const has = (x: number, y: number) => cells.has(key(x, y))

  type Pt = [number, number]
  const edges: [Pt, Pt][] = []
  for (const [x, y] of shape) {
    if (!has(x, y - 1)) edges.push([[x, y], [x + 1, y]])
    if (!has(x + 1, y)) edges.push([[x + 1, y], [x + 1, y + 1]])
    if (!has(x, y + 1)) edges.push([[x + 1, y + 1], [x, y + 1]])
    if (!has(x - 1, y)) edges.push([[x, y + 1], [x, y]])
  }

  const startKey = (a: Pt) => `${a[0]},${a[1]}`
  const byStart = new Map<string, [Pt, Pt]>()
  for (const e of edges) byStart.set(startKey(e[0]), e)

  const ring: Pt[] = []
  let [cur, next] = edges[0]
  const origin = startKey(cur)
  ring.push(cur)
  for (;;) {
    ring.push(next)
    const step = byStart.get(startKey(next))
    if (!step) break
    ;[cur, next] = step
    if (startKey(cur) === origin) break
  }

  const r = Math.min(radius / sc, 0.42)
  const n = ring.length - 1
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n]
    const p = ring[i]
    const nxt = ring[(i + 1) % n]
    const inDx = p[0] - prev[0]
    const inDy = p[1] - prev[1]
    const outDx = nxt[0] - p[0]
    const outDy = nxt[1] - p[1]
    const turn = inDx * outDy - inDy * outDx // >0 = left (convex outer for CW ring)
    const ax = (p[0] - inDx * r) * sc
    const ay = (p[1] - inDy * r) * sc
    const bx = (p[0] + outDx * r) * sc
    const by = (p[1] + outDy * r) * sc
    if (i === 0) parts.push(`M ${ax} ${ay}`)
    else parts.push(`L ${ax} ${ay}`)
    if (turn > 0) parts.push(`Q ${p[0] * sc} ${p[1] * sc} ${bx} ${by}`)
    else parts.push(`L ${p[0] * sc} ${p[1] * sc}`, `L ${bx} ${by}`)
  }
  parts.push('Z')
  return parts.join(' ')
}

export function SlidePuzzle({
  head, step, sessionId, level, onHint, onSolved, hintDisabled, solvedPending,
}: {
  head: ReactNode
  step: PhoneStep
  sessionId: string
  level: number
  onHint: () => void
  onSolved: () => void
  hintDisabled: boolean
  solvedPending: boolean
}) {
  const cfg = step.config.slide as SlideConfig
  const trash = cfg.theme === 'trash'
  const [saved, setSaved] = useState<Saved>(() => getProgress<Saved>(sessionId, 'slide') ?? { pieces: cfg.pieces, moves: 0 })
  const live = useRef(saved.pieces)
  live.current = saved.pieces
  const won = isWon(cfg, saved.pieces)
  const [walk, setWalk] = useState<{ sol: Move[]; at: number } | null>(null)
  const sc = useFit(trash ? 58 : 54, cfg.w, 60)
  const tier = Math.min(level, 4)
  const walls = useMemo(() => new Set((cfg.walls ?? []).map(([x, y]) => `${x},${y}`)), [cfg.walls])

  useEffect(() => { setProgress(sessionId, 'slide', saved) }, [sessionId, saved])

  // "Show me how": prefer a precomputed walkthrough (trash dig is too big for live BFS).
  useEffect(() => {
    if (tier < 4 || walk || won) return
    if (cfg.walkthrough?.length) {
      setSaved({ pieces: cfg.pieces, moves: 0 })
      live.current = cfg.pieces
      setWalk({ sol: cfg.walkthrough, at: 0 })
      return
    }
    setWalk({ sol: solve(cfg, live.current), at: 0 })
  }, [tier, walk, won, cfg])

  const hint = useMemo(() => {
    if (tier < 2 || tier >= 4 || won || trash) return null
    return nextMove(cfg, saved.pieces)
  }, [tier, won, cfg, saved.pieces, trash])

  useEffect(() => {
    if (!won) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setTimeout(onSolved, reduce ? 200 : 1800)
    return () => clearTimeout(id)
  }, [won, onSolved])

  function commit(pieces: Piece[], mv: Move | null) {
    setSaved((s) => ({ pieces, moves: s.moves + 1 }))
    if (walk) {
      const shown = walk.sol[walk.at]
      if (mv && shown && mv.i === shown.i && mv.mx === shown.mx && mv.my === shown.my) setWalk({ ...walk, at: walk.at + 1 })
      else if (cfg.walkthrough?.length) setWalk({ sol: cfg.walkthrough, at: 0 })
      else setWalk({ sol: solve(cfg, pieces), at: 0 })
    }
  }

  function walkStep(dir: 1 | -1) {
    if (!walk) return
    if (dir > 0) {
      const m = walk.sol[walk.at]
      if (!m) return
      setSaved((s) => ({ pieces: applyMove(s.pieces, m), moves: s.moves + 1 }))
      setWalk({ ...walk, at: walk.at + 1 })
    } else {
      if (walk.at <= 0) return
      const m = walk.sol[walk.at - 1]
      setSaved((s) => ({ ...s, pieces: applyMove(s.pieces, { i: m.i, mx: -m.mx, my: -m.my }) }))
      setWalk({ ...walk, at: walk.at - 1 })
    }
  }

  function restart() {
    setSaved({ pieces: cfg.pieces, moves: 0 })
    live.current = cfg.pieces
    if (walk) setWalk({ sol: cfg.walkthrough?.length ? cfg.walkthrough : solve(cfg, cfg.pieces), at: 0 })
  }

  const drag = useRef<{ i: number; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)

  function onPointerDown(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (won) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = live.current[i]
    drag.current = { i, ox: e.clientX, oy: e.clientY, sx: p.x, sy: p.y, moved: false }
    setDragging(i)
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d) return
    let pieces = live.current
    let dx = (e.clientX - d.ox) / sc
    let dy = (e.clientY - d.oy) / sc
    for (;;) {
      if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 0.5) {
        const s = Math.sign(dx)
        if (!canMove(cfg, pieces, d.i, s, 0)) break
        pieces = applyMove(pieces, { i: d.i, mx: s, my: 0 })
        d.ox += s * sc
        dx -= s
      } else if (Math.abs(dy) > 0.5) {
        const s = Math.sign(dy)
        if (!canMove(cfg, pieces, d.i, 0, s)) break
        pieces = applyMove(pieces, { i: d.i, mx: 0, my: s })
        d.oy += s * sc
        dy -= s
      } else break
      d.moved = true
    }
    if (pieces !== live.current) {
      live.current = pieces
      setSaved((s) => ({ ...s, pieces }))
    }
  }

  function onPointerUp() {
    const d = drag.current
    drag.current = null
    setDragging(null)
    if (!d || !d.moved) return
    const p = live.current[d.i]
    const mv = { i: d.i, mx: p.x - d.sx, my: p.y - d.sy }
    if (mv.mx || mv.my) commit(live.current, Math.abs(mv.mx) + Math.abs(mv.my) === 1 ? mv : null)
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
    if (!dir || won) return
    e.preventDefault()
    if (!canMove(cfg, live.current, i, dir[0], dir[1])) return
    const mv = { i, mx: dir[0], my: dir[1] }
    commit(applyMove(live.current, mv), mv)
  }

  const show = walk && !won ? walk.sol[Math.min(walk.at, walk.sol.length - 1)] ?? null : null
  const mark = show ?? (hint && tier >= 2 ? hint : null)
  const arrow = show ? dirArrow(show) : hint && tier >= 3 ? dirArrow(hint) : ''
  const goalLabel = trash ? 'puzzle box' : 'scroll'
  let help = 'Drag a block, or focus it and use arrow keys.'
  if (won) help = solvedPending ? `Got it! Sending the ${goalLabel} to your team…` : `Got it! The ${goalLabel} is free!`
  else if (show && walk) help = `Show me how · move ${Math.min(walk.at, walk.sol.length - 1) + 1} of ${walk.sol.length}: slide the ${PIECE_NAME[saved.pieces[show.i].t].toLowerCase()} ${dirWord(show)}.`
  else if (hint && tier >= 3) help = `Move the outlined block ${dirWord(hint)}.`
  else if (hint && tier >= 2) help = 'Move the outlined block next.'
  else if (trash) help = 'Slide the scraps. Drop the puzzle box into the trashcan.'

  const gy = goalY(cfg)

  return (
    <StepFrame
      head={head}
      foot={walk && !won ? (
        <div className="p-row">
          <button className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }} onClick={() => walkStep(-1)} disabled={walk.at <= 0} aria-label="Undo the last shown move">← Back</button>
          <button className="btn btn-primary btn-lg" style={{ flex: 2.2, whiteSpace: 'nowrap', padding: '0 16px' }} onClick={() => walkStep(1)}>Next move →</button>
          <button className="btn btn-ghost" onClick={restart} aria-label="Restart the puzzle"><Icon name="restart" size={22} /></button>
        </div>
      ) : won ? null : (
        <div className="p-row">
          <HintButton level={tier} max={4} onHint={onHint} disabled={hintDisabled} />
          <button className="btn btn-ghost" onClick={restart} aria-label="Restart the puzzle"><Icon name="restart" size={22} />Restart</button>
        </div>
      )}
    >
      <div className="sp2-top">
        <span className={`sp2-counter${trash ? ' trash' : ''}`} aria-label={`Moves: ${saved.moves}`}>{String(saved.moves).padStart(4, '0')}</span>
        <span className="sp2-help" role="status">{help}</span>
      </div>
      <div className={`sp2-tray${trash ? ' theme-trash' : ''}`}>
        <div
          className="sp2-board"
          style={{ width: cfg.w * sc, height: cfg.h * sc, backgroundSize: `${sc}px ${sc}px` }}
          role="group"
          aria-label={trash
            ? `Trash dig puzzle, ${cfg.w} by ${cfg.h}. Drop the puzzle box into the trashcan at the bottom.`
            : `Crate puzzle, ${cfg.w} by ${cfg.h}. Get the scroll out through the gap at the bottom.`}
        >
          {trash ? Array.from({ length: cfg.h * cfg.w }, (_, n) => {
            const x = n % cfg.w
            const y = Math.floor(n / cfg.w)
            if (!walls.has(`${x},${y}`)) return null
            return <span key={`w${n}`} className="sp2-wall" style={{ left: x * sc, top: y * sc, width: sc, height: sc }} aria-hidden="true" />
          }) : null}
          {trash ? (
            <div
              className="sp2-bin"
              style={{ left: cfg.exit * sc, top: gy * sc, width: 2 * sc, height: 2 * sc }}
              aria-hidden="true"
            />
          ) : (
            <div className="sp2-exit" style={{ left: cfg.exit * sc, width: 2 * sc }} aria-hidden="true" />
          )}
          {saved.pieces.map((p, i) => {
            const size = pieceSize(p.t)
            const shape = SHAPES[p.t]
            const out = won && i === 0
            const r = Math.max(6, Math.round(sc * 0.18))
            const w = size.w * sc
            const h = size.h * sc
            return (
              <button
                key={i}
                className={`sp2-piece t-${p.t}${mark?.i === i ? ' hint' : ''}${out ? ' out' : ''}${dragging === i ? ' dragging' : ''}`}
                style={{
                  width: w,
                  height: h,
                  transform: `translate(${p.x * sc}px, ${p.y * sc + (out ? sc * 2.2 : 0)}px)`,
                }}
                aria-label={`${PIECE_NAME[p.t]}, row ${p.y + 1}, column ${p.x + 1}`}
                onPointerDown={(e) => onPointerDown(e, i)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={(e) => onKey(e, i)}
              >
                <svg className="sp2-sil" width={w} height={h} aria-hidden="true">
                  {p.t === 'box' ? (
                    <defs>
                      <linearGradient id={`box-fill-${i}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#F6DE8A" />
                        <stop offset="45%" stopColor="#E8C15A" />
                        <stop offset="100%" stopColor="#D4A84B" />
                      </linearGradient>
                    </defs>
                  ) : null}
                  <path
                    className="sp2-sil-fill"
                    d={polyominoPath(shape, sc, r)}
                    fill={p.t === 'box' ? `url(#box-fill-${i})` : 'currentColor'}
                  />
                  {p.t === 'box' ? (
                    <path
                      className="sp2-sil-rim"
                      d={polyominoPath(shape, sc, r)}
                      fill="none"
                      stroke="#8A6A2F"
                      strokeWidth={3}
                      strokeLinejoin="round"
                    />
                  ) : null}
                </svg>
                {p.t === 'scroll' ? <span className="scrollic"><Icon name="scroll" /></span> : null}
                {p.t === 'box' ? <span className="scrollic"><Icon name="photos" /></span> : null}
                {arrow && mark?.i === i ? <span className="sp2-arrow" aria-hidden="true">{arrow}</span> : null}
              </button>
            )
          })}
        </div>
      </div>
      {tier >= 1 && tier < 4 && !won && step.hints[tier - 1] ? (
        <div style={{ marginTop: 10 }}>
          <HintCard label={`Hint ${tier}`}>{step.hints[tier - 1]}</HintCard>
        </div>
      ) : null}
      {won ? (
        <div className="sp2-confetti" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} style={{ ['--a' as string]: `${(i / 28) * 360}deg`, ['--d' as string]: `${80 + (i % 7) * 18}px`, ['--s' as string]: `${0.7 + (i % 5) * 0.15}` }} />
          ))}
        </div>
      ) : null}
    </StepFrame>
  )
}
