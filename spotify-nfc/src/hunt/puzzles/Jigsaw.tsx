import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { JigsawConfig, PhoneStep } from '../logic/game'
import { getProgress, setProgress } from '../storage'
import { HintButton, HintCard, Icon } from '../ui'
import { StepFrame, useFit } from './frame'

interface Saved { placed: boolean[]; applied: number }

const TRAY = 64

export function JigsawPuzzle({
  head, step, sessionId, level, onHint, onPeek, onSolved, hintDisabled,
}: {
  head: ReactNode
  step: PhoneStep
  sessionId: string
  level: number
  onHint: () => void
  onPeek: () => void
  onSolved: () => void
  hintDisabled: boolean
}) {
  const cfg = step.config.jigsaw as JigsawConfig
  const count = cfg.cols * cfg.rows
  const [saved, setSaved] = useState<Saved>(() => getProgress<Saved>(sessionId, 'jig') ?? { placed: Array(count).fill(false), applied: 0 })
  const [sel, setSel] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [peek, setPeek] = useState(false)
  const cell = useFit(82, cfg.cols, 44)
  const { placed } = saved
  const solved = placed.every(Boolean)
  const left = placed.filter((p) => !p).length
  const target = level >= 2 && !solved ? placed.findIndex((p) => !p) : -1

  useEffect(() => { setProgress(sessionId, 'jig', saved) }, [sessionId, saved])

  // "Show me how": every press from the last rung drops one more piece in for the team.
  useEffect(() => {
    if (level < 3 || level <= saved.applied) return
    setSaved((s) => {
      const next = [...s.placed]
      for (let k = Math.max(s.applied, 2); k < level; k++) {
        const i = next.findIndex((p) => !p)
        if (i >= 0) next[i] = true
      }
      return { placed: next, applied: level }
    })
    setSel(null)
    setMsg(null)
  }, [level, saved.applied])

  useEffect(() => {
    if (!solved) return
    const id = setTimeout(onSolved, matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 900)
    return () => clearTimeout(id)
  }, [solved, onSolved])

  function place(piece: number, slot: number) {
    if (placed[slot]) return
    if (piece === slot) {
      setSaved((s) => ({ ...s, placed: s.placed.map((p, i) => p || i === slot) }))
      setMsg(null)
    } else {
      setMsg('Not quite. That piece belongs somewhere else.')
    }
    setSel(null)
  }

  const bg = (i: number, size: number): CSSProperties => ({
    backgroundImage: `url("${cfg.photoUrl}")`,
    backgroundSize: `${size * cfg.cols}px ${size * cfg.rows}px`,
    backgroundPosition: `-${(i % cfg.cols) * size}px -${Math.floor(i / cfg.cols) * size}px`,
  })

  const dragged = useRef(false)
  function onPiecePointerDown(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const start = { x: e.clientX, y: e.clientY }
    let ghost: HTMLDivElement | null = null
    const move = (ev: globalThis.PointerEvent) => {
      if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) {
        ghost = document.createElement('div')
        ghost.className = 'jg-ghost'
        Object.assign(ghost.style, { width: `${cell}px`, height: `${cell}px`, ...bg(i, cell) })
        document.querySelector('.hh')?.appendChild(ghost)
      }
      if (ghost) {
        ghost.style.left = `${ev.clientX - cell / 2}px`
        ghost.style.top = `${ev.clientY - cell / 2}px`
      }
    }
    const up = (ev: globalThis.PointerEvent) => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
      document.removeEventListener('pointercancel', up)
      if (!ghost) return
      ghost.remove()
      dragged.current = true
      const slot = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-jslot]')
      if (slot) place(i, Number(slot.dataset.jslot))
      else setMsg(null)
    }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
  }

  function pick(i: number) {
    if (dragged.current) {
      dragged.current = false
      return
    }
    setSel((s) => (s === i ? null : i))
    setMsg(null)
  }

  function togglePeek() {
    if (!peek) onPeek()
    setPeek(!peek)
  }

  const hintCard = solved || level < 1 ? null
    : level >= 3 ? <HintCard label="Show me how" final>Moose put the next piece in for you. The glowing spot shows where the next one goes.</HintCard>
      : level >= 2 ? <HintCard label="Hint 2">The glowing piece in the tray goes in the glowing spot on the board.</HintCard>
        : <HintCard label="Hint 1">{step.hints[0]}</HintCard>

  return (
    <StepFrame
      head={head}
      foot={solved ? null : (
        <div className="p-row">
          <button className="btn btn-secondary" onClick={togglePeek} aria-pressed={peek}>
            <Icon name="eye" size={22} />{peek ? 'Hide photo' : 'Peek'}
          </button>
          <HintButton level={Math.min(level, 3)} max={3} onHint={onHint} disabled={hintDisabled} />
        </div>
      )}
    >
      <p className="p-text" style={{ marginBottom: 8 }}>{step.clue}</p>
      <div className="jg-meta">
        <span>{count - left} of {count} placed</span>
        {cfg.placeholder ? <span className="placeholder-tag">Stand-in photo</span> : null}
      </div>
      <div
        className={peek ? 'jg-board peek' : 'jg-board'}
        style={{
          gridTemplateColumns: `repeat(${cfg.cols}, ${cell}px)`,
          gridTemplateRows: `repeat(${cfg.rows}, ${cell}px)`,
          ...(peek ? ({ '--peek': `url("${cfg.photoUrl}")` } as CSSProperties) : null),
        }}
        role="group"
        aria-label={`Photo board, ${cfg.cols} columns by ${cfg.rows} rows`}
      >
        {placed.map((on, i) => (
          <button
            key={i}
            data-jslot={i}
            className={`jg-slot${on ? ' on' : ''}${target === i ? ' target' : ''}`}
            style={on ? bg(i, cell) : undefined}
            aria-label={`Row ${Math.floor(i / cfg.cols) + 1}, column ${(i % cfg.cols) + 1}${on ? ', placed' : ', empty'}`}
            aria-disabled={on || undefined}
            onClick={() => {
              if (on) return
              if (sel == null) setMsg('Pick a piece from the tray first.')
              else place(sel, i)
            }}
          />
        ))}
      </div>
      <div className="jg-msg" role="status" aria-live="polite">
        {solved ? <b className="good">Photo rebuilt!</b>
          : msg ? <span className="bad">{msg}</span>
            : sel != null ? `Now tap where piece ${sel + 1} goes.`
              : 'Drag a piece onto the board, or tap a piece then tap a spot.'}
      </div>
      {hintCard}
      <div className="jg-tray" aria-label="Loose pieces">
        {cfg.tray.filter((i) => !placed[i]).map((i) => (
          <button
            key={i}
            className={`jg-piece${sel === i ? ' sel' : ''}${target === i ? ' hint' : ''}`}
            style={bg(i, TRAY)}
            aria-label={`Piece ${i + 1}${sel === i ? ', selected' : ''}`}
            aria-pressed={sel === i}
            onPointerDown={(e) => onPiecePointerDown(e, i)}
            onClick={() => pick(i)}
          />
        ))}
        {left ? null : <span className="empty">All pieces placed.</span>}
      </div>
    </StepFrame>
  )
}
