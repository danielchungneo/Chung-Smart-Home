import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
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
const BARS = 14
const QUIET_AFTER_MS = 5000
const GATE_RMS = DEFAULT_QUIET_RMS
const WIN_HOLD_MS = 1400
const WIN_HOLD_REDUCED_MS = 200

type Mode = 'idle' | 'asking' | 'listening' | 'denied' | 'fallback'

function loadEntered(sessionId: string, wordLength: number): string[] {
  const saved = getProgress<string[]>(sessionId, 'piano')
  if (!Array.isArray(saved)) return []
  return saved.filter((n): n is string => typeof n === 'string').slice(0, wordLength)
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
  const show = level >= 3
  const full = entered.length >= word.length
  const done = verdict === 'ok'
  const meter = useRef<HTMLDivElement>(null)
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
      setMode('fallback')
      return
    }
    setMode('asking')
    // iOS only lets audio start inside the tap, so make the context before awaiting the prompt.
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    } catch (e) {
      void ctx.close().catch(() => {})
      setMode((e as DOMException)?.name === 'NotFoundError' ? 'fallback' : 'denied')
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
      const bars = meter.current?.children
      if (bars) {
        // Scale so the gate sits ~1/3 up the meter — crossing it is obvious.
        const scale = 1 / Math.max(GATE_RMS * 3, 0.0005)
        for (let i = 0; i < bars.length; i++) {
          const jitter = 0.6 + 0.4 * Math.sin(t / 90 + i * 1.7)
          ;(bars[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.15, Math.min(1, level * scale * jitter))})`
        }
      }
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

  function fallback() {
    stopMic()
    setMode('fallback')
  }

  const canRestart = entered.length > 0 && !done
  const answer = (
    <div className={`pn-answer${done ? ' win' : ''}${verdict === 'bad' ? ' miss' : ''}`}>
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
          <Icon name="restart" size={26} />
        </button>
      </div>
      <div className="pn-slots" role="group" aria-label={`Notes entered: ${entered.join(', ') || 'none'}`}>
        {Array.from({ length: word.length }, (_, i) => {
          const ch = entered[i]
          const filled = ch != null
          const cur = !full && !verdict && i === entered.length && (mode === 'listening' || mode === 'fallback')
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

  const hints = (
    <div className="p-hints" aria-live="polite">
      {show ? (
        <HintCard label="Show me how" final>
          The word is <b>{word}</b>. Play these notes in order:
          <div className="pn-seq" aria-label={`Play ${word.split('').join(', ')}`}>
            {word.split('').map((ch, i) => (
              <span key={i} style={{ display: 'contents' }}>
                {i ? <span className="pn-seq-a" aria-hidden="true">→</span> : null}
                <span className={`pn-seq-n${entered[i] === ch ? ' done' : i === entered.length ? ' next' : ''}`}>{ch}</span>
              </span>
            ))}
          </div>
          {mode === 'fallback' ? null : (
            <span className="pn-seq-t">Fill all {word.length} slots. No piano? Tap “Play on screen”.</span>
          )}
        </HintCard>
      ) : (
        step.playHints.slice(0, level).map((t, i) => <HintCard key={i} label={`Hint ${i + 1}`}>{t}</HintCard>)
      )}
    </div>
  )

  const hintBtn = (block?: boolean) => (show ? null : <HintButton level={level} max={3} onHint={onHint} disabled={hintDisabled} block={block} />)
  const status = done ? 'You spelled it!'
    : verdict === 'bad' ? <span className="bad">Not quite. Tap restart and try again.</span>
      : quiet ? <span className="bad">Too quiet. Play louder or hold the phone nearer.</span>
        : mode === 'asking' ? 'Allow the microphone when your phone asks.'
          : `Listening for note ${entered.length + 1} of ${word.length}… play one note and let it ring.`

  let body: ReactNode = null
  let foot: ReactNode = null
  if (mode === 'idle') {
    body = (
      <div className="p-card p-card-row">
        <Icon name="mic" size={32} className="ink-fjord" />
        <span>Use the notes of the piano to solve the riddle. Press the button below to start listening.</span>
      </div>
    )
    foot = (
      <>
        <button className="btn btn-primary btn-lg btn-block" onClick={start}><Icon name="mic" size={24} />Start listening</button>
        <div className="p-row">
          <button className="btn btn-ghost" onClick={fallback}>Play on screen</button>
          {hintBtn()}
        </div>
      </>
    )
  } else if (mode === 'listening' || mode === 'asking') {
    body = (
      <div className="p-card" style={{ textAlign: 'center' }}>
        <div className="meter" ref={meter} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</div>
        <div className="pn-status" role="status" aria-live="polite">{status}</div>
      </div>
    )
    foot = (
      <>
        <button className="btn btn-secondary btn-block" onClick={stop}>Stop listening</button>
        <div className="p-row">
          <button className="btn btn-ghost" onClick={fallback}>Play on screen</button>
          {hintBtn()}
        </div>
      </>
    )
  } else if (mode === 'denied') {
    body = (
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
    )
    foot = (
      <>
        <button className="btn btn-primary btn-lg btn-block" onClick={start}>Try the mic again</button>
        <div className="p-row">
          <button className="btn btn-secondary" onClick={fallback}>Play on screen</button>
          {hintBtn()}
        </div>
      </>
    )
  } else {
    body = (
      <>
        <div className="pn-say" role="status" aria-live="polite">
          {done ? 'You spelled it!'
            : verdict === 'bad' ? <span className="bad">Not quite. Tap restart and try again.</span>
              : 'Tap the keys. Every note is kept. Play along on the real piano if you like.'}
        </div>
        <div className="pn-keys" role="group" aria-label="Piano keys, one octave">
          {WHITE.map((n) => {
            const hl = show && !full && !verdict && n === word[entered.length]
            return (
              <button key={n} className={hl ? 'pn-key hl' : 'pn-key'} onClick={() => hear(n)} aria-label={hl ? `${n}, next note` : n} disabled={done || full}>
                {n}
              </button>
            )
          })}
          {BLACK_AFTER.map((i) => <span key={i} className="pn-black" style={{ left: `calc(${i + 1} * (100% / 7) - 14px)` }} aria-hidden="true" />)}
        </div>
      </>
    )
    foot = (
      <>
        {hintBtn(true)}
        <button className="btn btn-ghost btn-block" onClick={start}>Use the mic instead</button>
      </>
    )
  }

  const lead = cfg.lead
    ?? 'Looks like the key to this puzzle is found through music. Turn that piano on and solve the riddle!'

  return (
    <StepFrame head={head} foot={done ? null : foot}>
      {show && mode === 'fallback' ? null : (
        <>
          <MooseSays>{lead}</MooseSays>
          <CipherClue>{cfg.clue}</CipherClue>
        </>
      )}
      {answer}
      {mode === 'fallback' ? <>{body}{hints}</> : <>{hints}{body}</>}
    </StepFrame>
  )
}
