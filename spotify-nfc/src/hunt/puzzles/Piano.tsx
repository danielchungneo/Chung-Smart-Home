import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { PhoneStep, PianoConfig } from '../logic/game'
import {
  DEFAULT_QUIET_RMS,
  NoteGate,
  checkAnswer,
  detectPitch,
  noteName,
  pushNote,
  rms,
} from '../logic/pitch'
import { getProgress, setProgress } from '../storage'
import { CipherClue, HintButton, HintCard, Icon, MooseSays } from '../ui'
import { StepFrame } from './frame'

const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const BLACK_AFTER = [0, 1, 3, 4, 5]
const QUIET_AFTER_MS = 5000
const GATE_RMS = DEFAULT_QUIET_RMS
const WIN_HOLD_MS = 1400
const WIN_HOLD_REDUCED_MS = 200

type Mode = 'idle' | 'asking' | 'listening' | 'denied'

function loadEntered(sessionId: string, wordLength: number): string[] {
  const saved = getProgress<string[]>(sessionId, 'piano')
  if (!Array.isArray(saved)) return []
  return saved.filter((n): n is string => typeof n === 'string').slice(0, wordLength)
}

function PianoNoteChart({ highlight, onClose }: { highlight: string | null; onClose: () => void }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const keyW = 50
  const pad = 10
  const totalW = pad * 2 + WHITE.length * keyW
  const topY = 30
  const keyH = 152
  const blackW = 30
  const blackH = 92

  return (
    <div className="lk-lightbox" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={onClose}>
      <div className="lk-lightbox-panel pn-chart-panel" onClick={(e) => e.stopPropagation()}>
        <div className="lk-lightbox-bar">
          <h2 id={titleId} className="lk-lightbox-title">Piano note chart</h2>
          <button type="button" className="btn btn-secondary lk-lightbox-close" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="pn-chart-wrap">
          <svg
            className="pn-chart-svg"
            viewBox={`0 0 ${totalW} ${topY + keyH + pad}`}
            role="img"
            aria-label="Piano keyboard chart showing white keys C, D, E, F, G, A, B with groups of two and three black keys above them"
          >
            {/* Group brackets for 2 black keys and 3 black keys */}
            <path
              className="pn-chart-bracket"
              d={`M ${pad + keyW - blackW / 2} 22 V 16 H ${pad + keyW * 2 + blackW / 2} V 22`}
            />
            <text className="pn-chart-group" x={pad + keyW * 1.5} y={12} textAnchor="middle">2 black</text>

            <path
              className="pn-chart-bracket"
              d={`M ${pad + keyW * 4 - blackW / 2} 22 V 16 H ${pad + keyW * 6 + blackW / 2} V 22`}
            />
            <text className="pn-chart-group" x={pad + keyW * 5} y={12} textAnchor="middle">3 black</text>

            {/* Dark keybed frame */}
            <rect
              className="pn-chart-bed"
              x={pad - 4}
              y={topY - 4}
              width={WHITE.length * keyW + 8}
              height={keyH + 8}
              rx={10}
            />

            {/* White keys */}
            {WHITE.map((note, i) => {
              const x = pad + i * keyW
              const hl = highlight === note
              return (
                <g key={note}>
                  <rect
                    className={hl ? 'pn-chart-white hl' : 'pn-chart-white'}
                    x={x + 1.5}
                    y={topY}
                    width={keyW - 3}
                    height={keyH}
                    rx={6}
                  />
                  <text
                    className={hl ? 'pn-chart-letter hl' : 'pn-chart-letter'}
                    x={x + keyW / 2}
                    y={topY + keyH - 18}
                    textAnchor="middle"
                  >
                    {note}
                  </text>
                </g>
              )
            })}

            {/* Black keys */}
            {BLACK_AFTER.map((i) => (
              <rect
                key={i}
                className="pn-chart-black"
                x={pad + (i + 1) * keyW - blackW / 2}
                y={topY}
                width={blackW}
                height={blackH}
                rx={5}
              />
            ))}
          </svg>
        </div>
        <p className="pn-chart-tip">
          Find any group of <b>2 black keys</b> — the white key just to its left is <b>C</b>. Any octave on the piano works.
        </p>
      </div>
    </div>
  )
}

export function PianoPuzzle({
  head, step, sessionId, level, onHint, onSolved, hintDisabled,
}: {
  head: ReactNode
  step: PhoneStep
  sessionId: string
  level: number
  onHint: () => void
  onSolved: () => void
  hintDisabled: boolean
}) {
  const cfg = step.config.piano as PianoConfig
  const word = cfg.word.toUpperCase()
  const [entered, setEntered] = useState(() => loadEntered(sessionId, word.length))
  const [mode, setMode] = useState<Mode>('idle')
  const [quiet, setQuiet] = useState(false)
  const [verdict, setVerdict] = useState<'ok' | 'bad' | null>(null)
  const [chartOpen, setChartOpen] = useState(false)
  const show = level >= 3
  const full = entered.length >= word.length
  const done = verdict === 'ok'
  const mic = useRef<{ ctx: AudioContext; stream: MediaStream; raf: number } | null>(null)
  const enteredRef = useRef(entered)
  const verdictRef = useRef(verdict)
  enteredRef.current = entered
  verdictRef.current = verdict

  useEffect(() => { setProgress(sessionId, 'piano', entered) }, [sessionId, entered])

  const stopMic = useCallback(() => {
    const m = mic.current
    mic.current = null
    if (!m) return
    cancelAnimationFrame(m.raf)
    m.stream.getTracks().forEach((t) => t.stop())
    void m.ctx.close().catch(() => {})
  }, [])
  useEffect(() => stopMic, [stopMic])

  const hear = useCallback((note: string) => {
    if (verdictRef.current === 'ok' || verdictRef.current === 'bad') return
    const next = pushNote(enteredRef.current, word.length, note)
    if (next === enteredRef.current) return
    enteredRef.current = next
    setEntered(next)
  }, [word.length])

  // Auto-check as soon as the last letter lands — no Submit.
  useEffect(() => {
    if (verdict || entered.length < word.length) return
    setVerdict(checkAnswer(entered, word) ? 'ok' : 'bad')
  }, [entered, word, verdict])

  useEffect(() => {
    if (!done) return
    stopMic()
    setChartOpen(false)
    const hold = matchMedia('(prefers-reduced-motion: reduce)').matches ? WIN_HOLD_REDUCED_MS : WIN_HOLD_MS
    const id = setTimeout(onSolved, hold)
    return () => clearTimeout(id)
  }, [done, onSolved, stopMic])

  function restart() {
    if (verdictRef.current === 'ok') return
    enteredRef.current = []
    setEntered([])
    setVerdict(null)
    setQuiet(false)
  }

  async function start() {
    if (verdict === 'ok') return
    setQuiet(false)
    if (!navigator.mediaDevices?.getUserMedia) {
      setMode('denied')
      return
    }
    setMode('asking')
    // iOS only lets audio start inside the tap, so make the context before awaiting the prompt.
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    } catch {
      void ctx.close().catch(() => {})
      setMode('denied')
      return
    }
    await ctx.resume().catch(() => {})
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    ctx.createMediaStreamSource(stream).connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    const gate = new NoteGate(3)
    let lastSound = performance.now()
    let lastFrame = 0
    const tick = (t: number) => {
      if (!mic.current) return
      mic.current.raf = requestAnimationFrame(tick)
      if (t - lastFrame < 45) return
      lastFrame = t
      analyser.getFloatTimeDomainData(buf)
      const level = rms(buf)
      if (level >= GATE_RMS) {
        lastSound = t
        setQuiet(false)
      } else if (t - lastSound > QUIET_AFTER_MS) {
        setQuiet(true)
      }
      if (verdictRef.current) return
      const hz = detectPitch(buf, ctx.sampleRate, GATE_RMS)
      const named = hz ? noteName(hz) : null
      const note = gate.feed(named)
      if (note) hear(note)
    }
    mic.current = { ctx, stream, raf: requestAnimationFrame(tick) }
    setMode('listening')
  }

  function stop() {
    stopMic()
    setMode('idle')
  }

  const canRestart = entered.length > 0 && !done
  const answerStyle = { ['--pn-len' as string]: word.length } as CSSProperties
  const answer = (
    <div className={`pn-answer${done ? ' win' : ''}${verdict === 'bad' ? ' miss' : ''}`} style={answerStyle}>
      <div className="pn-answer-side">
        <button
          type="button"
          className="pn-restart"
          onClick={restart}
          disabled={!canRestart}
          aria-label="Restart notes"
          aria-hidden={!canRestart}
          tabIndex={canRestart ? 0 : -1}
        >
          <Icon name="restart" size={22} />
        </button>
      </div>
      <div className="pn-slots" role="group" aria-label={`Notes entered: ${entered.join(', ') || 'none'}`}>
        {Array.from({ length: word.length }, (_, i) => {
          const ch = entered[i]
          const filled = ch != null
          const cur = !full && !verdict && i === entered.length && mode === 'listening'
          const flash = verdict === 'ok' ? ' flash-ok' : verdict === 'bad' ? ' flash-bad' : ''
          return (
            <span key={i} className={`pn-slot${filled ? ' on' : ''}${cur ? ' cur' : ''}${flash}`}>
              {ch ?? ''}
            </span>
          )
        })}
      </div>
      <div className="pn-answer-side" aria-hidden="true" />
      {done ? (
        <div className="pn-confetti" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i
              key={i}
              style={{
                ['--a' as string]: `${(i / 24) * 360}deg`,
                ['--d' as string]: `${70 + (i % 7) * 16}px`,
                ['--s' as string]: `${0.7 + (i % 5) * 0.15}`,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  )

  const statusNode: ReactNode = done
    ? <span className="good">You spelled it!</span>
    : verdict === 'bad'
      ? <span className="bad">Not quite — tap restart to try again.</span>
      : mode === 'asking'
        ? 'Allow the microphone when your phone asks.'
        : mode === 'listening'
          ? (quiet
              ? <span className="bad">Too quiet — play louder or hold the phone closer.</span>
              : <span className="pn-listening"><i className="pn-live-dot" aria-hidden="true" />Listening for note {entered.length + 1} of {word.length}</span>)
          : null

  const hints = (
    <div className="p-hints" aria-live="polite">
      {show ? (
        <HintCard label="Show me how" final>
          The word is <b>{word}</b>. Play these notes on the piano in order:
          <div className="pn-seq" aria-label={`Play ${word.split('').join(', ')}`}>
            {word.split('').map((ch, i) => (
              <span key={i} style={{ display: 'contents' }}>
                {i ? <span className="pn-seq-a" aria-hidden="true">→</span> : null}
                <span className={`pn-seq-n${entered[i] === ch ? ' done' : i === entered.length ? ' next' : ''}`}>{ch}</span>
              </span>
            ))}
          </div>
          <span className="pn-seq-t">Not sure which key is which? Tap “Notes” below for a chart.</span>
        </HintCard>
      ) : (
        step.playHints.slice(0, level).map((t, i) => <HintCard key={i} label={`Hint ${i + 1}`}>{t}</HintCard>)
      )}
    </div>
  )

  const hintBtn = show ? null : <HintButton level={level} max={3} onHint={onHint} disabled={hintDisabled} />

  const deniedCard = mode === 'denied' ? (
    <>
      <div className="p-banner alert" role="alert"><Icon name="micoff" />The microphone is off for this page.</div>
      <div className="p-card">
        <b>To turn it on</b>
        <ol>
          <li>iPhone: tap <b>aA</b> in the address bar → Website Settings → Microphone → Allow.</li>
          <li>Android: tap the lock icon → Permissions → Microphone.</li>
        </ol>
      </div>
    </>
  ) : null

  const foot = (
    <div className="pn-dock">
      {mode === 'listening' ? (
        <button type="button" className="btn btn-lg btn-block pn-dock-live pn-dock-main" onClick={stop}>
          <span className="pn-live-dot" aria-hidden="true" />Stop listening
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-lg btn-block pn-dock-main" onClick={start} disabled={mode === 'asking'}>
          <Icon name="mic" size={24} />
          {mode === 'asking' ? 'Allowing mic…' : mode === 'denied' ? 'Retry microphone' : 'Start listening'}
        </button>
      )}
      <div className="pn-dock-sub">
        <button type="button" className="btn btn-secondary pn-dock-mode" onClick={() => setChartOpen(true)} aria-label="Open piano note chart">
          <Icon name="piano" size={18} />Notes
        </button>
        {hintBtn}
      </div>
    </div>
  )

  const lead = cfg.lead
    ?? 'Looks like the key to this puzzle is found through music. Turn the piano on and figure out the 5-letter word from the riddle below. When you\'re ready to play the notes on the piano, tap "Start listening" below — hold your phone near the piano and play one note at a time!'

  return (
    <StepFrame head={head} foot={done ? null : foot}>
      <MooseSays who="Moose">{lead}</MooseSays>
      <CipherClue>{cfg.clue}</CipherClue>
      {answer}
      {statusNode ? <div className="pn-status" role="status" aria-live="polite">{statusNode}</div> : null}
      {hints}
      {deniedCard}
      {chartOpen ? (
        <PianoNoteChart
          highlight={show && !full && !verdict ? word[entered.length] : null}
          onClose={() => setChartOpen(false)}
        />
      ) : null}
    </StepFrame>
  )
}
