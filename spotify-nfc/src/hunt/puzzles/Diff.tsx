import { useState, type MouseEvent, type ReactNode } from 'react'
import type { DiffConfig, PhoneStep } from '../logic/game'
import { HintButton, HintCard, Icon } from '../ui'
import { StepFrame } from './frame'

/** Is a tap (in % of the photo) inside the target box? */
export const inBox = (b: DiffConfig['targetBox'], x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h

export function DiffPuzzle({
  head, step, level, onHint, onSolved, hintDisabled, solvedPending,
}: {
  head: ReactNode
  step: PhoneStep
  level: number
  onHint: () => void
  onSolved: () => void
  hintDisabled: boolean
  solvedPending: boolean
}) {
  const cfg = step.config.diff as DiffConfig
  const [found, setFound] = useState(false)
  const [wrong, setWrong] = useState(0)
  const [miss, setMiss] = useState<{ x: number; y: number; img: 'a' | 'b' } | null>(null)
  const [list, setList] = useState(false)
  const [listMsg, setListMsg] = useState<string | null>(null)
  // Two misses earn the first hint for free, without touching the team's hint count.
  const shown = Math.min(3, Math.max(level, wrong >= 2 ? 1 : 0))
  const box = cfg.targetBox
  const ringStyle = { left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }

  function tap(e: MouseEvent<HTMLDivElement>, img: 'a' | 'b') {
    if (found) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    setListMsg(null)
    if (inBox(box, x, y)) {
      setFound(true)
      setMiss(null)
    } else {
      setWrong((w) => w + 1)
      setMiss({ x, y, img })
    }
  }

  function pickOption(o: string) {
    if (o === cfg.target) {
      setFound(true)
      setMiss(null)
      setListMsg(null)
    } else {
      setWrong((w) => w + 1)
      setListMsg(`The ${o.toLowerCase()} is in both photos. Try again.`)
    }
  }

  const ring = found ? <span className="df-ring" style={ringStyle} /> : shown >= 3 ? <span className="df-ring hint" style={ringStyle} /> : null
  const missMark = (img: 'a' | 'b') => (miss?.img === img
    ? <span className="df-miss" style={{ left: `${miss.x}%`, top: `${miss.y}%` }}><Icon name="x" /></span>
    : null)

  return (
    <StepFrame
      head={head}
      foot={found ? (
        <button className="btn btn-gold btn-lg btn-block" onClick={onSolved} disabled={solvedPending}>
          {solvedPending ? 'Sending…' : 'Next clue'}
        </button>
      ) : (
        <div className="p-row">
          <button className="btn btn-secondary" onClick={() => setList(!list)} aria-pressed={list}>{list ? 'Hide list' : 'Pick from list'}</button>
          {level < 3 ? <HintButton level={shown} max={3} onHint={onHint} disabled={hintDisabled} /> : null}
        </div>
      )}
    >
      <p className="p-text" style={{ marginBottom: 8 }}>Your rebuilt photo is on top. Moose’s copy is below. Tap the thing that’s different.</p>
      {shown >= 1 && !found ? (
        <div style={{ marginBottom: 8 }}>
          <HintCard label={shown >= 3 ? 'Show me how' : `Hint ${shown}`} final={shown >= 3}>
            {shown >= 3 ? cfg.show : step.diffHints[shown - 1]}
          </HintCard>
        </div>
      ) : null}
      <div className="label df-label">Your photo</div>
      <div className="df-img" role="img" aria-label="Rebuilt photo of the room" onClick={(e) => tap(e, 'a')}>
        <img src={cfg.photoA} alt="" draggable={false} />
        {ring}
        {missMark('a')}
      </div>
      <div className="label df-label second">
        Moose’s copy {cfg.placeholder ? <span className="placeholder-tag">Stand-in photo</span> : null}
      </div>
      <div className="df-img" role="img" aria-label="Moose’s copy of the photo" onClick={(e) => tap(e, 'b')}>
        <img src={cfg.photoB} alt="" draggable={false} />
        {ring}
        {missMark('b')}
      </div>
      <div className="jg-msg" role="status" aria-live="polite">
        {found ? <b className="good">{cfg.found}</b>
          : listMsg ? <span className="bad">{listMsg}</span>
            : miss ? <span className="bad">Nope, that’s the same in both. Keep looking.</span> : null}
      </div>
      {list && !found ? (
        <div className="df-list" role="group" aria-label="What’s different?">
          {cfg.options.map((o) => <button key={o} className="btn btn-secondary" onClick={() => pickOption(o)}>{o}</button>)}
        </div>
      ) : null}
    </StepFrame>
  )
}
