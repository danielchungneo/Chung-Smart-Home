import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { elapsedMs, fmtClock, hintButtonLabel, type PhoneSession, type PhoneState } from './logic/game'

const ICONS = {
  paw: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="5.5" cy="10" rx="2" ry="2.6"/><ellipse cx="9.5" cy="5.6" rx="2" ry="2.6"/><ellipse cx="14.5" cy="5.6" rx="2" ry="2.6"/><ellipse cx="18.5" cy="10" rx="2" ry="2.6"/><path d="M12 11c-3 0-6.2 4-6.2 6.6 0 2 1.7 2.8 3.1 2.3 1.2-.4 2-.8 3.1-.8s1.9.4 3.1.8c1.4.5 3.1-.3 3.1-2.3C18.2 15 15 11 12 11z"/></svg>',
  bone: '<svg viewBox="0 0 24 24" fill="currentColor"><g transform="rotate(-35 12 12)"><rect x="6" y="10" width="12" height="4" rx="1"/><circle cx="5.6" cy="9.6" r="2.7"/><circle cx="5.6" cy="14.4" r="2.7"/><circle cx="18.4" cy="9.6" r="2.7"/><circle cx="18.4" cy="14.4" r="2.7"/></g></svg>',
  nfc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9a4.5 4.5 0 0 1 0 6M9.5 6.5a8 8 0 0 1 0 11M13 4a11.5 11.5 0 0 1 0 16"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  wifioff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 3l18 18M8.5 16a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4.2-2.4M19 12.5a10 10 0 0 0-2.6-1.8M2 9a15 15 0 0 1 5.3-3.1M22 9a15 15 0 0 0-9.5-3.9"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  micoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 3l18 18M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.6-1.5M5.5 11a6.5 6.5 0 0 0 10.7 5M18.4 12.5c.1-.5.1-1 .1-1.5M12 17.5V21"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1z"/><path d="M7 8V6a2 2 0 1 0-2 2h2M9 10h5M9 13h5"/></svg>',
  keypad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>',
  shovel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 10l6-6M18 2l4 4M14 10l-2-2-6 6a3 3 0 0 0 0 4l0 0a3 3 0 0 0 4 0l6-6z"/></svg>',
  piano: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 5v14M12 5v14M16.5 5v14"/><path d="M6 5h3v8H6zM10.5 5h3v8h-3zM15 5h3v8h-3z" fill="currentColor"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  photos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/><circle cx="8.5" cy="12.5" r="1.4" fill="currentColor" stroke="none"/><path d="M5.5 16.5l3-3.2 2.2 2.2 2.8-3.5 3 4.5"/></svg>',
  facescan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M20 8V5a1 1 0 0 0-1-1h-3M4 16v3a1 1 0 0 0 1 1h3M20 16v3a1 1 0 0 1-1 1h-3"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c1.2-2.2 2.7-3.2 4.5-3.2S15.3 15.8 16.5 18"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 10.5V17M12 7.5h.01"/></svg>',
  restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
  lamp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.1 1 1.8l.1.3h4.8l.1-.3c.1-.7.4-1.3 1-1.8A6 6 0 0 0 12 3z"/></svg>',
}

export type IconName = keyof typeof ICONS

/** Static, trusted SVG markup only. */
export function Icon({ name, size, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <span
      className={className ? `ic ${className}` : 'ic'}
      style={size ? { width: size, height: size } : undefined}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  )
}

/** Golden-retriever Moose: floppy feathered ears, warm coat, soft muzzle. */
export function Moose({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      {/* Floppy ears (behind the head) */}
      <path
        className="moose-ear"
        d="M34 44c-6-8-18-10-24-4-7 7-6 26 1 40 5 10 16 14 24 8 6-5 8-16 6-26-1-7-3-12-7-18z"
      />
      <path
        className="moose-ear"
        d="M86 44c6-8 18-10 24-4 7 7 6 26-1 40-5 10-16 14-24 8-6-5-8-16-6-26 1-7 3-12 7-18z"
      />
      {/* Inner ear */}
      <path className="moose-muzzle" d="M28 56c-3 5-3 16 1 24 3 6 9 8 12 4 2-8 1-18-2-24-2-3-7-6-11-4z" opacity=".55" />
      <path className="moose-muzzle" d="M92 56c3 5 3 16-1 24-3 6-9 8-12 4-2-8-1-18 2-24 2-3 7-6 11-4z" opacity=".55" />
      {/* Head + soft cheek fluff */}
      <circle className="moose-fur" cx="60" cy="56" r="36" />
      <ellipse className="moose-fur" cx="28" cy="68" rx="10" ry="14" opacity=".9" />
      <ellipse className="moose-fur" cx="92" cy="68" rx="10" ry="14" opacity=".9" />
      {/* Cream muzzle */}
      <ellipse className="moose-muzzle" cx="60" cy="74" rx="22" ry="18" />
      {/* Nose + eyes */}
      <ellipse className="moose-ink" cx="60" cy="66" rx="8" ry="6" />
      <circle className="moose-ink" cx="45" cy="50" r="5.2" />
      <circle className="moose-ink" cx="75" cy="50" r="5.2" />
      <circle className="moose-shine" cx="46.6" cy="48.4" r="1.7" />
      <circle className="moose-shine" cx="76.6" cy="48.4" r="1.7" />
      <path className="moose-mouth" d="M50 82q10 8 20 0" />
      <rect className="moose-collar" x="30" y="92" width="60" height="10" rx="5" />
      <circle className="moose-tag" cx="60" cy="110" r="8" />
    </svg>
  )
}

function coasterFontSize(text: string) {
  if (text.length <= 10) return 34
  if (text.length <= 12) return 26
  if (text.length <= 16) return 21
  return 17
}

export function Coaster({ name, size, caption, time }: { name: string; size: number; caption: string; time: string }) {
  return (
    <svg className="p-coaster" viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Coaster engraved: ${name}`}>
      <circle className="coaster-wood" cx="100" cy="100" r="96" />
      <circle className="coaster-edge" cx="100" cy="100" r="96" />
      <circle className="coaster-ring" cx="100" cy="100" r="78" />
      <g className="coaster-ink" transform="translate(88 40)">
        <ellipse cx="5.5" cy="10" rx="2" ry="2.6" />
        <ellipse cx="9.5" cy="5.6" rx="2" ry="2.6" />
        <ellipse cx="14.5" cy="5.6" rx="2" ry="2.6" />
        <ellipse cx="18.5" cy="10" rx="2" ry="2.6" />
        <path d="M12 11c-3 0-6.2 4-6.2 6.6 0 2 1.7 2.8 3.1 2.3 1.2-.4 2-.8 3.1-.8s1.9.4 3.1.8c1.4.5 3.1-.3 3.1-2.3C18.2 15 15 11 12 11z" />
      </g>
      <text className="coaster-name coaster-ink" x="100" y="112" textAnchor="middle" fontSize={coasterFontSize(name)}>{name}</text>
      <text className="coaster-caption coaster-ink" x="100" y="146" textAnchor="middle" fontSize="11">
        {`${caption.toUpperCase()} · ${time}`}
      </text>
    </svg>
  )
}

/** **bold** spans in server copy, rendered without HTML injection. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>
}

export function MooseSays({ who = 'Moose says', children }: { who?: string; children: ReactNode }) {
  return (
    <div className="p-moose">
      <Moose className="face" />
      <div className="p-bubble">
        <small>{who}</small>
        {children}
      </div>
    </div>
  )
}

function BoneMark() {
  return (
    <svg className="bone" viewBox="0 0 48 20" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 4a4 4 0 0 0-4 4v4a4 4 0 1 0 8 0V9h24v3a4 4 0 1 0 8 0V8a4 4 0 1 0-8 0v1H12V8a4 4 0 0 0-4-4z"
      />
    </svg>
  )
}

function PawMark() {
  return (
    <svg className="paw" viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="5.5" cy="10" rx="2" ry="2.6" fill="currentColor" />
      <ellipse cx="9.5" cy="5.6" rx="2" ry="2.6" fill="currentColor" />
      <ellipse cx="14.5" cy="5.6" rx="2" ry="2.6" fill="currentColor" />
      <ellipse cx="18.5" cy="10" rx="2" ry="2.6" fill="currentColor" />
      <path
        fill="currentColor"
        d="M12 11c-3 0-6.2 4-6.2 6.6 0 2 1.7 2.8 3.1 2.3 1.2-.4 2-.8 3.1-.8s1.9.4 3.1.8c1.4.5 3.1-.3 3.1-2.3C18.2 15 15 11 12 11z"
      />
    </svg>
  )
}

function CipherOrnament() {
  return (
    <span className="cipher-ornament" aria-hidden="true">
      <PawMark />
      <BoneMark />
      <PawMark />
    </span>
  )
}

/** Riddle slip for adventure screens — parchment, paws, and bones. */
export function CipherClue({ children }: { children: ReactNode }) {
  return (
    <div className="cipher-note" role="article">
      <span className="cipher-paw cipher-paw-tl" aria-hidden="true"><PawMark /></span>
      <span className="cipher-paw cipher-paw-tr" aria-hidden="true"><PawMark /></span>
      <span className="cipher-paw cipher-paw-bl" aria-hidden="true"><PawMark /></span>
      <span className="cipher-paw cipher-paw-br" aria-hidden="true"><PawMark /></span>
      <CipherOrnament />
      <div className="cipher-verse">{children}</div>
      <CipherOrnament />
    </div>
  )
}

const CIPHER_BG = '#E6DCC8'

/** Soft dusk-yard atmosphere for tag / riddle / jigsaw screens. */
export function CipherScreen({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.querySelector('.hh')
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = {
      body: document.body.style.background,
      theme: meta?.content,
    }
    root?.classList.add('cipher-mode')
    document.body.style.background = CIPHER_BG
    if (meta) meta.content = CIPHER_BG
    return () => {
      root?.classList.remove('cipher-mode')
      document.body.style.background = prev.body
      if (meta && prev.theme) meta.content = prev.theme
    }
  }, [])
  return <div className="cipher-screen">{children}</div>
}

/** Thumbnail of the rebuilt room photo — tap to open a full-screen closer look. */
export function RoomPhoto({
  src,
  caption = 'Find this room and search for the next clue.',
  alt = 'The rebuilt photo of this room',
}: {
  src: string
  caption?: string
  alt?: string
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <figure className="lk-photo">
        <button
          type="button"
          className="lk-photo-btn"
          onClick={() => setOpen(true)}
          aria-label="Open a larger view of the photo"
        >
          <img src={src} alt={alt} />
          <span className="lk-photo-zoom" aria-hidden="true">Tap to enlarge</span>
        </button>
        {caption ? <figcaption>{caption}</figcaption> : null}
      </figure>
      {open ? (
        <div
          className="lk-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={() => setOpen(false)}
        >
          <div className="lk-lightbox-panel" onClick={(e) => e.stopPropagation()}>
            <div className="lk-lightbox-bar">
              <h2 id={titleId} className="lk-lightbox-title">Room photo</h2>
              <button type="button" className="btn btn-secondary lk-lightbox-close" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <div className="lk-lightbox-frame">
              <img src={src} alt={alt} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export const Placeholder = ({ text = 'Riddle TBD' }: { text?: string }) => <> <span className="placeholder-tag">{text}</span></>

// ---------- Clock ----------

let clockOffsetMs = 0
export const setClockOffset = (ms: number) => { clockOffsetMs = ms }
export const serverNowMs = () => Date.now() + clockOffsetMs

/** Repaints a text node twice a second instead of re-rendering the screen. */
export function Timer({ session, className }: { session: PhoneSession; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const paint = () => {
      if (ref.current) ref.current.textContent = fmtClock(elapsedMs(session, serverNowMs()))
    }
    paint()
    if (session.stoppedAt || session.pausedAt) return
    const id = setInterval(paint, 500)
    return () => clearInterval(id)
  }, [session])
  return <span ref={ref} className={className} />
}

export function TopBar({ state }: { state: PhoneState }) {
  const { session } = state
  return (
    <div className="p-bar">
      <span className="p-mini p-mini-grow">
        <Icon name={session.pausedAt ? 'pause' : 'clock'} />
        <Timer session={session} />
      </span>
    </div>
  )
}

// ---------- Hints ----------

export function HintCard({ label, final, children }: { label: string; final?: boolean; children: ReactNode }) {
  return (
    <div className={final ? 'sticky p-hint final' : 'sticky p-hint'} role="status">
      <b>{label}</b>
      {children}
    </div>
  )
}

export function HintButton({ level, max, onHint, disabled, block }: { level: number; max: number; onHint: () => void; disabled?: boolean; block?: boolean }) {
  const [confirming, setConfirming] = useState(false)
  const titleId = useId()
  const label = hintButtonLabel(level, max)

  useEffect(() => {
    if (!confirming) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setConfirming(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirming])

  function confirm() {
    setConfirming(false)
    onHint()
  }

  return (
    <>
      <button
        type="button"
        className={block ? 'btn btn-hint btn-block' : 'btn btn-hint'}
        onClick={() => setConfirming(true)}
        disabled={disabled}
        aria-label={level ? `${label}, hint ${Math.min(level, max)} of ${max}, adds 1 minute` : `${label}, adds 1 minute`}
      >
        <Icon name="lamp" />
        {label}
      </button>
      {confirming ? (
        <div className="lk-lightbox" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={() => setConfirming(false)}>
          <div className="lk-lightbox-panel p-hint-confirm" onClick={(e) => e.stopPropagation()}>
            <div className="p-hint-confirm-head">
              <span className="p-hint-confirm-badge" aria-hidden="true"><Icon name="lamp" size={24} /></span>
              <h2 id={titleId} className="lk-lightbox-title">{level >= max - 1 ? 'Show me how?' : 'Want a hint?'}</h2>
            </div>
            <p className="p-hint-confirm-text">
              Taking a hint adds <b>+1:00</b> to your team’s time.
            </p>
            <div className="p-row">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="btn btn-gold" onClick={confirm}>Use hint (+1:00)</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export const CLUE_STICKER = `${import.meta.env.BASE_URL}clue-sticker.png`

/** Shows the physical clue sticker players should find, then tap with the phone. */
export function NfcCard() {
  return (
    <div className="p-nfc-find">
      <img
        className="p-nfc-sticker"
        src={CLUE_STICKER}
        alt="Clue sticker: a keyhole with a tap symbol"
        width={220}
        height={220}
        decoding="async"
      />
      <p className="cipher-find">Solve the riddle and find this sticker, then tap it with your phone.</p>
    </div>
  )
}

/** Compact intro tip: what clue stickers look like and how to use them. */
export function ClueStickerTutorial() {
  return (
    <div className="p-intro-howto">
      <img
        className="p-intro-sticker"
        src={CLUE_STICKER}
        alt="Clue sticker: a keyhole with a tap symbol"
        width={96}
        height={96}
        decoding="async"
      />
      <div className="p-intro-howto-copy">
        <b>How clues work</b>
        <p>
          During this hunt, look for clue stickers like this one. Tap a sticker with your phone to reveal the next clue.
        </p>
      </div>
    </div>
  )
}

export function OfflineBanner({ pending }: { pending: boolean }) {
  return (
    <div className="p-banner warn" role="status">
      <Icon name="wifioff" />
      {pending ? 'You’re offline. Your solve is saved; we’ll send it when you’re back.' : 'You’re offline. Keep solving; we’ll send it when you’re back.'}
    </div>
  )
}

export function CenterScreen({
  icon, tone, title, text, children, foot, moose,
}: {
  icon?: IconName
  tone?: string
  title: string
  text?: ReactNode
  children?: ReactNode
  foot?: ReactNode
  moose?: boolean
}) {
  return (
    <>
      <div className="p-body top">
        <div className="p-center">
          {moose ? <Moose className="p-moose-hero" /> : icon ? <div className={`p-icon-circle tone-${tone ?? 'info'}`}><Icon name={icon} /></div> : null}
          <h1 className="p-h1">{title}</h1>
          {text ? <p className="p-text" role={tone === 'alert' ? 'alert' : 'status'}>{text}</p> : null}
          {children}
        </div>
      </div>
      {foot ? <div className="p-foot">{foot}</div> : null}
    </>
  )
}

export function Spinner({ title, text }: { title: string; text: string }) {
  return (
    <div className="p-body top">
      <div className="p-center">
        <div className="p-spinner" aria-hidden="true" />
        <h1 className="p-h2" style={{ marginTop: 20 }}>{title}</h1>
        <p className="p-text" role="status">{text}</p>
      </div>
    </div>
  )
}

/** Bottom sheet with Escape and scrim to close, focus moved inside. */
export function Sheet({ labelledBy, onClose, children }: { labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('input, button')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [onClose])
  return (
    <div className="p-sheet-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className="p-sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <div className="grab" />
        {children}
      </div>
    </div>
  )
}
