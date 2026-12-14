import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'

const PRESET_COLORS = ['#1c1916', '#c45c4a', '#6b8cae', '#7a9e6e', '#e0b24f', '#f4efe8', '#8b5a2b', '#ffffff'] as const
const BRUSH_SIZES = [3, 6, 12] as const
export const BATHROOM_CANVAS_BG = '#f7f2ea'
const MAX_UNDO = 20

type Tool = 'draw' | 'fill' | 'erase'

export interface BathroomDrawingCanvasHandle {
  hasMarks: () => boolean
  exportBlob: (maxSide?: number, quality?: number) => Promise<Blob>
  clear: () => void
  getDataUrl: () => string | null
  loadDataUrl: (dataUrl: string) => Promise<void>
}

interface BathroomDrawingCanvasProps {
  aspectRatio?: number
  className?: string
  showGuides?: 'neck' | 'waist' | 'neck-and-waist' | null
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

export const BathroomDrawingCanvas = forwardRef<BathroomDrawingCanvasHandle, BathroomDrawingCanvasProps>(
  function BathroomDrawingCanvas({ aspectRatio = 1, className, showGuides = null }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const drawing = useRef(false)
    const last = useRef<{ x: number; y: number } | null>(null)
    const hasMarksRef = useRef(false)
    const undoStack = useRef<ImageData[]>([])
    const cssWRef = useRef(360)
    const cssHRef = useRef(360)
    const dprRef = useRef(1)

    const [color, setColor] = useState<string>(PRESET_COLORS[0])
    const [brush, setBrush] = useState<number>(BRUSH_SIZES[1])
    const [tool, setTool] = useState<Tool>('draw')
    const [canUndo, setCanUndo] = useState(false)
    const [hasMarks, setHasMarks] = useState(false)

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
        // ignore
      }
    }, [])

    const paintBackground = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = BATHROOM_CANVAS_BG
      ctx.fillRect(0, 0, w, h)
    }, [])

    const setupCanvas = useCallback(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      const parent = canvas.parentElement
      const cssW = Math.min(parent?.clientWidth || 360, 420)
      const cssH = Math.round(cssW / aspectRatio)
      cssWRef.current = cssW
      cssHRef.current = cssH
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      dprRef.current = dpr
      canvas.width = Math.round(cssW * dpr)
      canvas.height = Math.round(cssH * dpr)
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paintBackground(ctx, cssW, cssH)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      undoStack.current = []
      setCanUndo(false)
      hasMarksRef.current = false
      setHasMarks(false)
    }, [aspectRatio, paintBackground])

    useEffect(() => {
      setupCanvas()
      const onResize = () => {
        if (!hasMarksRef.current) setupCanvas()
      }
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }, [setupCanvas])

    useImperativeHandle(ref, () => ({
      hasMarks: () => hasMarksRef.current,
      clear: () => setupCanvas(),
      getDataUrl: () => canvasRef.current?.toDataURL('image/png') ?? null,
      loadDataUrl: async (dataUrl: string) => {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d', { willReadFrequently: true })
        if (!canvas || !ctx) return
        const img = new Image()
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error('Could not restore draft'))
          img.src = dataUrl
        })
        paintBackground(ctx, cssWRef.current, cssHRef.current)
        ctx.drawImage(img, 0, 0, cssWRef.current, cssHRef.current)
        hasMarksRef.current = true
        setHasMarks(true)
      },
      exportBlob: (maxSide = 600, quality = 0.82) => {
        const source = canvasRef.current
        if (!source) return Promise.reject(new Error('No canvas'))
        const scale = Math.min(1, maxSide / Math.max(source.width, source.height))
        const w = Math.max(1, Math.round(source.width * scale))
        const h = Math.max(1, Math.round(source.height * scale))
        const out = document.createElement('canvas')
        out.width = w
        out.height = h
        const ctx = out.getContext('2d')
        if (!ctx) {
          return new Promise((resolve, reject) => {
            source.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not export'))), 'image/png')
          })
        }
        ctx.fillStyle = BATHROOM_CANVAS_BG
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(source, 0, 0, w, h)
        return new Promise((resolve, reject) => {
          out.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Could not export'))),
            'image/jpeg',
            quality,
          )
        })
      },
    }), [paintBackground, setupCanvas])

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
      hasMarksRef.current = true
      setHasMarks(true)
    }

    function strokeColor() {
      return tool === 'erase' ? BATHROOM_CANVAS_BG : color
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
      const c = strokeColor()
      ctx.strokeStyle = c
      ctx.fillStyle = c
      ctx.lineWidth = brush
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, brush / 2, 0, Math.PI * 2)
      ctx.fill()
      markDirty()
    }

    function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
      if (!drawing.current || tool === 'fill') return
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true })
      const pt = pointFromEvent(e)
      const prev = last.current
      if (!ctx || !pt || !prev) return
      ctx.strokeStyle = strokeColor()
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

    return (
      <div className={className}>
        <div className="bathroom-canvas-wrap bathroom-game-canvas-wrap">
          <canvas
            ref={canvasRef}
            className={`bathroom-canvas${tool === 'fill' ? ' fill-cursor' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onPointerLeave={endStroke}
          />
          {showGuides ? (
            <div className="picasso-guides" aria-hidden="true">
              {(showGuides === 'neck' || showGuides === 'neck-and-waist') ? (
                <div className="picasso-guide picasso-guide-top">
                  <span /><span /><span />
                </div>
              ) : null}
              {(showGuides === 'waist' || showGuides === 'neck-and-waist') ? (
                <div className="picasso-guide picasso-guide-bottom">
                  <span /><span /><span />
                </div>
              ) : null}
            </div>
          ) : null}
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
          <button
            type="button"
            className={`ghost brush-btn${tool === 'erase' ? ' active' : ''}`}
            aria-pressed={tool === 'erase'}
            onClick={() => setTool('erase')}
          >
            Erase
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

        {tool === 'fill' ? (
          <p className="muted" style={{ margin: 0 }}>Tap an area to fill it with the selected color.</p>
        ) : (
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
        )}

        <span className="sr-only" aria-live="polite">{hasMarks ? 'Drawing started' : 'Blank canvas'}</span>
      </div>
    )
  },
)
