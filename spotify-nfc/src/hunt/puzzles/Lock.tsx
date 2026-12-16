import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { PhoneStep } from '../logic/game'
import { HintButton, HintCard, MooseSays, RoomPhoto } from '../ui'
import { StepFrame } from './frame'

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs'

const SUIT_GLYPH: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
}

const SUIT_CLASS: Record<Suit, string> = {
  spades: 'ink',
  clubs: 'ink',
  hearts: 'suit-red',
  diamonds: 'suit-red',
}

/** 4-digit piano lock: each box is labeled with a suit matching the cards hidden in the room. */
export function LockPuzzle({
  head, step, level, onHint, onSubmit, hintDisabled, busy, photoUrl,
}: {
  head: ReactNode
  step: PhoneStep
  level: number
  onHint: () => void
  onSubmit: (code: string) => Promise<'ok' | 'wrong' | 'error'>
  hintDisabled?: boolean
  busy?: boolean
  /** Rebuilt room photo — differences vs real life mark where the suit cards are hidden. */
  photoUrl?: string
}) {
  const cfg = step.config.piano!
  const suits = (cfg.suits?.length === 4 ? cfg.suits : ['spades', 'diamonds', 'clubs', 'hearts']) as Suit[]
  const hints = step.diffHints
  const [digits, setDigits] = useState(['', '', '', ''])
  const [wrong, setWrong] = useState(false)
  const [shake, setShake] = useState(0)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => { refs.current[0]?.focus() }, [])

  const setAt = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '').slice(-1)
    setDigits((prev) => {
      const next = [...prev]
      next[i] = d
      return next
    })
    setWrong(false)
    if (d && i < 3) refs.current[i + 1]?.focus()
  }

  const onKey = (i: number, key: string) => {
    if (key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    const code = digits.join('')
    if (code.length !== 4 || busy) return
    const res = await onSubmit(code)
    if (res === 'wrong') {
      setWrong(true)
      setShake((n) => n + 1)
      setDigits(['', '', '', ''])
      refs.current[0]?.focus()
    }
  }

  useEffect(() => {
    if (digits.every((d) => d !== '') && !busy) void submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits.join('')])

  const shown = Math.min(level, hints.length || 1)
  const cards = hints.slice(0, shown).map((text, i) => (
    <HintCard key={i} label={shown >= hints.length && i === shown - 1 ? 'Show me how' : shown > 1 ? `Hint ${i + 1}` : 'Hint'} final={shown >= hints.length && i === shown - 1}>
      {text}
    </HintCard>
  ))

  return (
    <StepFrame
      head={head}
      foot={level < Math.max(1, hints.length) ? <HintButton level={level} max={Math.max(1, hints.length)} onHint={onHint} disabled={hintDisabled} block /> : null}
    >
      <MooseSays>
        {cfg.lockClue
          ?? 'Looks like there’s a code needed to unlock another clue. I bet there are more secrets in this room to find.'}
      </MooseSays>
      {photoUrl ? (
        <RoomPhoto
          src={photoUrl}
          caption=""
          alt="Photo of the music room"
        />
      ) : null}
      <div className="p-hints" aria-live="polite">{cards}</div>
      <form className={`lk-form${wrong ? ' shake' : ''}`} key={shake} onSubmit={(e) => void submit(e)} aria-label="Piano combination">
        <div className="lk-row" role="group" aria-label="Four digit code">
          {suits.map((suit, i) => (
            <label key={suit + i} className="lk-cell">
              <span className={`lk-suit ${SUIT_CLASS[suit]}`} aria-hidden="true">{SUIT_GLYPH[suit]}</span>
              <input
                ref={(el) => { refs.current[i] = el }}
                className={`lk-digit${wrong ? ' bad' : ''}`}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                autoComplete="off"
                aria-label={`${suit} digit`}
                value={digits[i]}
                disabled={busy}
                onChange={(e) => setAt(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e.key)}
              />
            </label>
          ))}
        </div>
        {wrong ? <div className="p-field-help err" role="alert">Not that combination. Check the suits and try again.</div> : null}
        <button className="btn btn-gold btn-lg btn-block" type="submit" disabled={busy || digits.join('').length !== 4} style={{ marginTop: 14 }}>
          {busy ? 'Checking…' : 'Open the lock'}
        </button>
      </form>
    </StepFrame>
  )
}
