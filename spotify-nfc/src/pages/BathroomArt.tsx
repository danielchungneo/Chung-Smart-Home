import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  captureBathroomTokenFromLocation,
  canvasToUploadBlob,
  getStoredBathroomToken,
  submitBathroomDoodle,
} from '../bathroomArtApi'
import { BathroomGamesBanner } from '../components/BathroomGamesBanner'

type HubTab = 'games' | 'gallery'

const PRESET_COLORS = ['#1c1916', '#c45c4a', '#6b8cae', '#7a9e6e', '#e0b24f', '#f4efe8', '#8b5a2b', '#ffffff'] as const
const BRUSH_SIZES = [3, 6, 12] as const
const CANVAS_BG = '#f7f2ea'
const MAX_UNDO = 20

type Tool = 'draw' | 'fill'

const DRAW_PROMPTS = [
  'A volcano',
  'A puppy',
  'A scenic view',
  'A house',
  'A tree',
  'A cat',
  'The sun',
  'A flower',
  'A car',
  'A fish',
  'A mountain',
  'A bird',
  'A boat',
  'A rainbow',
  'A dinosaur',
  'A pizza',
  'A rocket',
  'A castle',
  'A butterfly',
  'A happy face',
] as const

function pickPrompt(exclude?: string) {
  const prompts: readonly string[] = DRAW_PROMPTS
  let next = prompts[Math.floor(Math.random() * prompts.length)]!
  if (!exclude || prompts.length < 2) return next
  for (let i = 0; i < 8 && next === exclude; i++) {
    next = prompts[Math.floor(Math.random() * prompts.length)]!
  }
  return next
}

function hexToRgba(hex: string): [number, number, number, number] {
  const raw = hex.replace('#', '')
  const full = raw.length === 3
    ? raw.split('').map((c) => c + c).join('')
    : raw.padEnd(6, '0').slice(0, 6)
  const n = Number.parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]
}

function colorsMatch(
  data: Uint8ClampedArray,
  idx: number,
  target: [number, number, number, number],
  tolerance = 24,
) {
  return (
    Math.abs(data[idx]! - target[0]) <= tolerance
    && Math.abs(data[idx + 1]! - target[1]) <= tolerance
    && Math.abs(data[idx + 2]! - target[2]) <= tolerance
    && Math.abs(data[idx + 3]! - target[3]) <= tolerance
  )
}

function floodFill(
  ctx: CanvasRenderingContext2D,
  cssX: number,
  cssY: number,
  cssW: number,
  cssH: number,
  fillHex: string,
) {
  const image = ctx.getImageData(0, 0, cssW, cssH)
  const { data, width, height } = image
  const x = Math.max(0, Math.min(width - 1, Math.floor(cssX)))
  const y = Math.max(0, Math.min(height - 1, Math.floor(cssY)))
  const start = (y * width + x) * 4
  const target: [number, number, number, number] = [
    data[start]!,
    data[start + 1]!,
    data[start + 2]!,
    data[start + 3]!,
  ]
  const fill = hexToRgba(fillHex)
  if (colorsMatch(data, start, fill, 0)) return false

  const stack: number[] = [x, y]
  const seen = new Uint8Array(width * height)

  while (stack.length) {
    const cy = stack.pop()!
    const cx = stack.pop()!
    let left = cx
    while (left >= 0) {
      const i = (cy * width + left) * 4
      if (!colorsMatch(data, i, target)) break
      left -= 1
    }
    left += 1
    let spanUp = false
    let spanDown = false
    for (let xi = left; xi < width; xi++) {
      const idx = cy * width + xi
      const i = idx * 4
      if (seen[idx] || !colorsMatch(data, i, target)) break
      seen[idx] = 1
      data[i] = fill[0]
      data[i + 1] = fill[1]
      data[i + 2] = fill[2]
      data[i + 3] = fill[3]
      if (cy > 0) {
        const up = ((cy - 1) * width + xi) * 4
        if (colorsMatch(data, up, target)) {
          if (!spanUp) {
            stack.push(xi, cy - 1)
            spanUp = true
          }
        } else spanUp = false
      }
      if (cy < height - 1) {
        const down = ((cy + 1) * width + xi) * 4
        if (colorsMatch(data, down, target)) {
          if (!spanDown) {
            stack.push(xi, cy + 1)
            spanDown = true
          }
        } else spanDown = false
      }
    }
  }

  ctx.putImageData(image, 0, 0)
  return true
}

export function BathroomArt() {
  const navigate = useNavigate()
  const { token: pathToken } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: HubTab = searchParams.get('tab') === 'games' ? 'games' : 'gallery'
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const hasMarksRef = useRef(false)
  const undoStack = useRef<ImageData[]>([])
  const cssSizeRef = useRef(360)
  const dprRef = useRef(1)

  const [token, setToken] = useState(() => getStoredBathroomToken() || '')
  const [prompt, setPrompt] = useState(() => pickPrompt())
  const [color, setColor] = useState<string>(PRESET_COLORS[0])
  const [brush, setBrush] = useState<number>(BRUSH_SIZES[1])
  const [tool, setTool] = useState<Tool>('draw')
  const [canUndo, setCanUndo] = useState(false)
  const [hasMarks, setHasMarks] = useState(false)
  const [signature, setSignature] = useState('')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const captured = captureBathroomTokenFromLocation(pathToken)
    if (captured) setToken(captured)
  }, [pathToken])

  const markDirty = useCallback(() => {
    hasMarksRef.current = true
    setHasMarks(true)
  }, [])

  const pushUndo = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { willReadFrequently: true })
    if (!canvas || !ctx) return
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height)
      undoStack.current.push(snap)
      if (undoStack.current.length > MAX_UNDO) undoStack.current.shift()
      setCanUndo(true)
    } catch {
      // ignore read failures
    }
  }, [])

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const parent = canvas.parentElement
    const cssSize = Math.min(parent?.clientWidth || 360, 420)
    cssSizeRef.current = cssSize
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    dprRef.current = dpr
    canvas.width = Math.round(cssSize * dpr)
    canvas.height = Math.round(cssSize * dpr)
    canvas.style.width = `${cssSize}px`
    canvas.style.height = `${cssSize}px`
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = CANVAS_BG
    ctx.fillRect(0, 0, cssSize, cssSize)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    undoStack.current = []
    setCanUndo(false)
    hasMarksRef.current = false
    setHasMarks(false)
  }, [])

  useEffect(() => {
    setupCanvas()
    const onResize = () => {
      if (!hasMarksRef.current) setupCanvas()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [setupCanvas])

  function pointFromEvent(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  function undo() {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { willReadFrequently: true })
    const snap = undoStack.current.pop()
    if (!canvas || !ctx || !snap) {
      setCanUndo(false)
      return
    }
    ctx.putImageData(snap, 0, 0)
    setCanUndo(undoStack.current.length > 0)
    // Rough empty check: if undo emptied everything, keep hasMarks if stack had content before clear-only
    hasMarksRef.current = true
    setHasMarks(true)
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { willReadFrequently: true })
    const pt = pointFromEvent(e)
    if (!canvas || !ctx || !pt) return

    if (tool === 'fill') {
      pushUndo()
      const dpr = dprRef.current
      floodFill(ctx, pt.x * dpr, pt.y * dpr, canvas.width, canvas.height, color)
      markDirty()
      return
    }

    pushUndo()
    canvas.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = pt
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = brush
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, brush / 2, 0, Math.PI * 2)
    ctx.fill()
    markDirty()
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || tool !== 'draw') return
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true })
    const pt = pointFromEvent(e)
    const prev = last.current
    if (!ctx || !pt || !prev) return
    ctx.strokeStyle = color
    ctx.lineWidth = brush
    ctx.beginPath()
    ctx.moveTo(prev.x, prev.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
    last.current = pt
  }

  function endStroke(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    drawing.current = false
    last.current = null
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // already released
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!token) {
      setError('Scan the bathroom QR code first so we know which home wall to save to.')
      return
    }
    if (!hasMarks) {
      setError('Draw something before saving.')
      return
    }
    if (!signature.trim()) {
      setError('Sign your art.')
      return
    }
    if (rating < 1 || rating > 5) {
      setError('Pick a rating from 1 to 5.')
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return

    setBusy(true)
    try {
      const blob = await canvasToUploadBlob(canvas)
      await submitBathroomDoodle(token, {
        blob,
        signature: signature.trim(),
        rating,
        comment: comment.trim() || undefined,
      })
      navigate('/bathroom-art/gallery')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  function setTab(next: HubTab) {
    if (next === 'gallery') setSearchParams({}, { replace: true })
    else setSearchParams({ tab: 'games' }, { replace: true })
  }

  return (
    <div className="stack bathroom-art">
      <header className="bathroom-hub-intro">
        <h1>Doodle While you Doo Doo</h1>
      </header>

      <div className="bathroom-hub-toggle" role="tablist" aria-label="Bathroom paths">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'games'}
          className={`bathroom-hub-toggle-btn${tab === 'games' ? ' active' : ''}`}
          onClick={() => setTab('games')}
        >
          Games
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'gallery'}
          className={`bathroom-hub-toggle-btn${tab === 'gallery' ? ' active' : ''}`}
          onClick={() => setTab('gallery')}
        >
          Gallery
        </button>
      </div>

      {tab === 'games' ? (
        <div role="tabpanel" className="stack bathroom-hub-panel">
          <BathroomGamesBanner />
        </div>
      ) : (
        <form className="stack bathroom-hub-panel" role="tabpanel" onSubmit={onSubmit}>
          <div className="bathroom-doodle-toolbar">
            <p className="bathroom-doodle-hint">Create a Masterpiece</p>
            <Link
              className="bathroom-view-gallery-link"
              to="/bathroom-art/gallery"
              aria-label="Browse previous bathroom art in the Loo-vre gallery"
            >
              <span className="bathroom-view-gallery-title">See previous art</span>
              <span className="bathroom-view-gallery-sub">Loo-vre gallery</span>
            </Link>
          </div>

          <div className="bathroom-canvas-wrap">
            <canvas
              ref={canvasRef}
              className={`bathroom-canvas${tool === 'fill' ? ' fill-cursor' : ''}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onPointerLeave={endStroke}
            />
          </div>

          <div className="bathroom-prompt-chip" aria-live="polite">
            <p className="bathroom-prompt-chip-text">{prompt}</p>
            <button
              type="button"
              className="ghost"
              onClick={() => setPrompt(pickPrompt(prompt))}
            >
              Shuffle
            </button>
          </div>

          <div className="row bathroom-tools">
            <button
              type="button"
              className={`ghost brush-btn${tool === 'draw' ? ' active' : ''}`}
              aria-pressed={tool === 'draw'}
              onClick={() => setTool('draw')}
            >
              Draw
            </button>
            <button
              type="button"
              className={`ghost brush-btn${tool === 'fill' ? ' active' : ''}`}
              aria-pressed={tool === 'fill'}
              onClick={() => setTool('fill')}
            >
              Fill
            </button>
            <button type="button" className="ghost" disabled={!canUndo} onClick={undo}>
              Undo
            </button>
            <button type="button" className="ghost" onClick={setupCanvas}>Clear</button>
          </div>

          <div className="row bathroom-tools">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`swatch${color.toLowerCase() === c.toLowerCase() ? ' active' : ''}`}
                style={{ background: c }}
                aria-label={`Color ${c}`}
                aria-pressed={color.toLowerCase() === c.toLowerCase()}
                onClick={() => setColor(c)}
              />
            ))}
            <label className="color-picker-wrap" title="Pick a color">
              <span className="muted">Pick</span>
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#1c1916'}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom color"
              />
            </label>
          </div>

          {tool === 'draw' ? (
            <div className="row bathroom-tools">
              {BRUSH_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`ghost brush-btn${brush === size ? ' active' : ''}`}
                  aria-pressed={brush === size}
                  onClick={() => setBrush(size)}
                >
                  {size === 3 ? 'Fine' : size === 6 ? 'Med' : 'Bold'}
                </button>
              ))}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="signature">Signature</label>
            <input
              id="signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              maxLength={80}
              required
              placeholder="Name or nickname"
              autoComplete="nickname"
            />
          </div>

          <div className="field">
            <span id="rating-label">Rating</span>
            <div className="row poop-row" role="group" aria-labelledby="rating-label">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`poop-btn${rating >= n ? ' on' : ''}`}
                  aria-label={`${n} out of 5`}
                  aria-pressed={rating === n}
                  onClick={() => setRating(n)}
                >
                  💩
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="comment">Comment</label>
            <textarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={500}
              placeholder="Optional"
            />
          </div>

          {error ? <div className="error">{error}</div> : null}

          <button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save doodle'}
          </button>
        </form>
      )}
    </div>
  )
}
