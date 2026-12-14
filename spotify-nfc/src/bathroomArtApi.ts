export interface BathroomDoodle {
  id: string
  signature: string
  rating: number
  comment: string | null
  createdAt: string
  imageUrl: string | null
}

export interface BathroomArtList {
  household: { id: string; name: string }
  doodles: BathroomDoodle[]
}

const TOKEN_KEY = 'bathroom_art_token'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function normalizeBathroomToken(raw: string | null | undefined) {
  const token = raw?.trim() || ''
  if (!token || !UUID_RE.test(token)) return null
  return token
}

export function getStoredBathroomToken() {
  return normalizeBathroomToken(localStorage.getItem(TOKEN_KEY))
}

export function setStoredBathroomToken(token: string) {
  const normalized = normalizeBathroomToken(token)
  if (!normalized) return
  localStorage.setItem(TOKEN_KEY, normalized)
}

/** Read token from ?token= or /bathroom-art/t/:token, then hide it from the address bar. */
export function captureBathroomTokenFromLocation(pathToken?: string | null) {
  const params = new URLSearchParams(window.location.search)
  const fromQuery = normalizeBathroomToken(params.get('token'))
  const fromPath = normalizeBathroomToken(pathToken)
  const token = fromQuery || fromPath || getStoredBathroomToken()
  if (!token) return null

  setStoredBathroomToken(token)

  const path = window.location.pathname
  const cleanPath = path.match(/\/bathroom-art\/t\/[^/]+/i)
    ? path.replace(/\/bathroom-art\/t\/[^/]+/i, '/bathroom-art')
    : path
  const next = `${cleanPath}${window.location.hash || ''}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash || ''}`
  if (next !== current) {
    window.history.replaceState(null, '', next)
  }
  return token
}

function supabaseUrl() {
  return (import.meta.env.VITE_SUPABASE_URL || 'https://zgobtwaajbwxdtiatjyq.supabase.co').replace(/\/$/, '')
}

function artBase() {
  return `${supabaseUrl()}/functions/v1/bathroom-art`
}

async function readError(res: Response) {
  const text = await res.text()
  try {
    const data = text ? JSON.parse(text) as { error?: string } : {}
    return data.error || `Request failed (${res.status})`
  } catch {
    return res.ok ? 'Server returned an invalid response.' : `Request failed (${res.status})`
  }
}

async function callJson<T>(token: string, action: string, init?: RequestInit): Promise<T> {
  const normalized = normalizeBathroomToken(token)
  if (!normalized) throw new Error('Missing bathroom art link. Scan the QR code again.')

  let res: Response
  try {
    res = await fetch(`${artBase()}?action=${encodeURIComponent(action)}`, {
      ...init,
      headers: {
        'x-bathroom-token': normalized,
        ...(init?.headers ?? {}),
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new Error(
      /failed to fetch|networkerror|load failed/i.test(msg)
        ? 'Could not reach the server. Check your connection and try again.'
        : msg,
    )
  }

  if (!res.ok) throw new Error(await readError(res))
  return await res.json() as T
}

export function listBathroomDoodles(token: string) {
  return callJson<BathroomArtList>(token, 'list')
}

export async function submitBathroomDoodle(
  token: string,
  payload: { blob: Blob; signature: string; rating: number; comment?: string },
) {
  const normalized = normalizeBathroomToken(token)
  if (!normalized) throw new Error('Missing bathroom art link. Scan the QR code again.')

  const form = new FormData()
  form.append('signature', payload.signature)
  form.append('rating', String(payload.rating))
  if (payload.comment) form.append('comment', payload.comment)
  form.append('image', payload.blob, 'doodle.jpg')

  let res: Response
  try {
    // Multipart blob upload is much more reliable on phones than giant JSON base64 bodies.
    res = await fetch(`${artBase()}?action=submit`, {
      method: 'POST',
      headers: { 'x-bathroom-token': normalized },
      body: form,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new Error(
      /failed to fetch|networkerror|load failed/i.test(msg)
        ? 'Could not reach the server. Check your connection and try again.'
        : msg,
    )
  }

  if (!res.ok) throw new Error(await readError(res))
  return await res.json() as { doodle: BathroomDoodle }
}

/** Export a canvas as a small JPEG blob for phone uploads. */
export function canvasToUploadBlob(source: HTMLCanvasElement, maxSide = 512, quality = 0.72): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height))
  const w = Math.max(1, Math.round(source.width * scale))
  const h = Math.max(1, Math.round(source.height * scale))
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')
  if (!ctx) {
    return new Promise((resolve, reject) => {
      source.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not export doodle'))), 'image/png')
    })
  }
  ctx.fillStyle = '#f7f2ea'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0, w, h)
  return new Promise((resolve, reject) => {
    out.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else {
          source.toBlob(
            (fallback) => (fallback ? resolve(fallback) : reject(new Error('Could not export doodle'))),
            'image/png',
          )
        }
      },
      'image/jpeg',
      quality,
    )
  })
}
