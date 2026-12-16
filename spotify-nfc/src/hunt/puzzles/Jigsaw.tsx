import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { JigsawConfig, PhoneStep } from '../logic/game'
import { getProgress, setProgress } from '../storage'
import { HintButton, HintCard, Icon, MooseSays } from '../ui'
import { StepFrame, useFit } from './frame'

/** board[slot] = piece id, or null if empty. Piece id matches its correct slot. */
interface Saved { board: (number | null)[]; applied: number }

const TRAY = 56

function emptyBoard(count: number): (number | null)[] {
  return Array(count).fill(null)
}

function loadSaved(sessionId: string, count: number): Saved {
  const raw = getProgress<Saved & { placed?: boolean[] }>(sessionId, 'jig')
  if (!raw) return { board: emptyBoard(count), applied: 0 }
  if (Array.isArray(raw.board) && raw.board.length === count) {
    return { board: raw.board, applied: raw.applied ?? 0 }
  }
  // Migrate old boolean[] progress (true meant piece i locked in slot i).
  if (Array.isArray(raw.placed) && raw.placed.length === count) {
    return {
      board: raw.placed.map((on, i) => (on ? i : null)),
      applied: raw.applied ?? 0,
    }
  }
  return { board: emptyBoard(count), applied: 0 }
}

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
  const [saved, setSaved] = useState<Saved>(() => loadSaved(sessionId, count))
  const [sel, setSel] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [peek, setPeek] = useState(false)
  const cell = useFit(82, cfg.cols, 44)
  const { board } = saved
  const solved = board.every((p, i) => p === i)
  const onBoard = board.filter((p) => p != null).length
  const loose = count - onBoard
  const target = level >= 2 && !solved ? board.findIndex((p, i) => p !== i) : -1

  useEffect(() => { setProgress(sessionId, 'jig', saved) }, [sessionId, saved])

  // "Show me how": every press from the last rung drops one more correct piece in for the team.
  useEffect(() => {
    if (level < 3 || level <= saved.applied) return
    setSaved((s) => {
      const next = [...s.board]
      for (let k = Math.max(s.applied, 2); k < level; k++) {
        const slot = next.findIndex((p, i) => p !== i)
        if (slot < 0) break
        const piece = slot
        const from = next.indexOf(piece)
        if (from >= 0 && from !== slot) next[from] = null
        next[slot] = piece
      }
      return { board: next, applied: level }
    })
    setSel(null)
    setMsg(null)
  }, [level, saved.applied])

  useEffect(() => {
    if (!solved) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setTimeout(onSolved, reduce ? 200 : 1800)
    return () => clearTimeout(id)
  }, [solved, onSolved])

  function place(piece: number, toSlot: number) {
    setSaved((s) => {
      const next = [...s.board]
      const fromSlot = next.indexOf(piece)
      if (fromSlot === toSlot) return s
      const displaced = next[toSlot]
      if (fromSlot >= 0) {
        next[fromSlot] = displaced
        next[toSlot] = piece
      } else {
        next[toSlot] = piece
      }
      return { ...s, board: next }
    })
    setSel(null)
    setMsg(null)
  }

  const bg = (i: number, size: number): CSSProperties => ({
    backgroundImage: `url("${cfg.photoUrl}")`,
    backgroundSize: `${size * cfg.cols}px ${size * cfg.rows}px`,
    backgroundPosition: `-${(i % cfg.cols) * size}px -${Math.floor(i / cfg.cols) * size}px`,
  })

  const dragged = useRef(false)
  function onPiecePointerDown(e: PointerEvent<HTMLButtonElement>, piece: number) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const start = { x: e.clientX, y: e.clientY }
    let ghost: HTMLDivElement | null = null
    const move = (ev: globalThis.PointerEvent) => {
      if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) {
        ghost = document.createElement('div')
        ghost.className = 'jg-ghost'
        Object.assign(ghost.style, { width: `${cell}px`, height: `${cell}px`, ...bg(piece, cell) })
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
      if (slot) place(piece, Number(slot.dataset.jslot))
      else setMsg(null)
    }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
  }

  function pick(piece: number) {
    if (dragged.current) {
      dragged.current = false
      return
    }
    setSel((s) => (s === piece ? null : piece))
    setMsg(null)
  }

  function onSlotClick(slot: number) {
    const occupant = board[slot]
    if (sel != null) {
      place(sel, slot)
      return
    }
    if (occupant != null) {
      setSel(occupant)
      setMsg(null)
      return
    }
    setMsg('Pick a piece from the tray first.')
  }

  function togglePeek() {
    if (!peek) onPeek()
    setPeek(!peek)
  }

  const hintCard = solved || level < 1 ? null
    : level >= 3 ? <HintCard label="Show me how" final>Moose put the next piece in for you. The glowing spot shows where the next one goes.</HintCard>
      : level >= 2 ? <HintCard label="Hint 2">The glowing piece goes in the glowing spot on the board.</HintCard>
        : <HintCard label="Hint 1">{step.hints[0]}</HintCard>

  const trayPieces = cfg.tray.filter((i) => !board.includes(i))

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
      <MooseSays who="Moose">{step.clue}</MooseSays>
      <div className="jg-meta">
        <span>{onBoard} of {count} placed</span>
        {cfg.placeholder ? <span className="placeholder-tag">Stand-in photo</span> : null}
      </div>
      <div
        className={`jg-board${peek ? ' peek' : ''}${solved ? ' solved' : ''}`}
        style={{
          gridTemplateColumns: `repeat(${cfg.cols}, ${cell}px)`,
          gridTemplateRows: `repeat(${cfg.rows}, ${cell}px)`,
          ...(peek ? ({ '--peek': `url("${cfg.photoUrl}")` } as CSSProperties) : null),
        }}
        role="group"
        aria-label={`Photo board, ${cfg.cols} columns by ${cfg.rows} rows`}
      >
        {board.map((piece, i) => {
          const wrong = piece != null && piece !== i
          const correct = piece === i
          const hintPiece = target >= 0 && piece === target && wrong
          return (
            <button
              key={i}
              data-jslot={i}
              className={`jg-slot${piece != null ? ' on' : ''}${wrong ? ' wrong' : ''}${correct ? ' ok' : ''}${target === i ? ' target' : ''}${hintPiece ? ' hint-piece' : ''}${sel != null && piece === sel ? ' sel' : ''}`}
              style={piece != null ? bg(piece, cell) : undefined}
              aria-label={`Row ${Math.floor(i / cfg.cols) + 1}, column ${(i % cfg.cols) + 1}${piece == null ? ', empty' : wrong ? ', wrong piece' : ', correct'}`}
              onPointerDown={piece != null ? (e) => onPiecePointerDown(e, piece) : undefined}
              onClick={() => {
                if (dragged.current) {
                  dragged.current = false
                  return
                }
                onSlotClick(i)
              }}
            />
          )
        })}
      </div>
      <div className="jg-msg" role="status" aria-live="polite">
        {solved ? <b className="good">Photo rebuilt!</b>
          : msg ? <span className="bad">{msg}</span>
            : sel != null ? `Now tap where piece ${sel + 1} goes — wrong spots are fine.`
              : loose === 0 ? 'Looks off — drag or tap pieces to swap them around.'
                : 'Drag a piece onto the board, or tap a piece then tap a spot.'}
      </div>
      {hintCard}
      <div className="jg-tray" aria-label="Loose pieces">
        {trayPieces.map((i) => (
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
        {loose ? null : <span className="empty">All pieces placed — rearrange on the board.</span>}
      </div>
      {solved ? (
        <div className="sp2-confetti" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} style={{ ['--a' as string]: `${(i / 28) * 360}deg`, ['--d' as string]: `${80 + (i % 7) * 18}px`, ['--s' as string]: `${0.7 + (i % 5) * 0.15}` }} />
          ))}
        </div>
      ) : null}
    </StepFrame>
  )
}
