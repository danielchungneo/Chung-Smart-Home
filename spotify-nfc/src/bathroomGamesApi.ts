import {
  getStoredBathroomToken,
  normalizeBathroomToken,
} from './bathroomArtApi'

export type BathroomGameType = 'porcelain_picasso' | 'toilet_telephone'
export type ContributionType = 'text' | 'drawing'
export type PicassoSection = 'head' | 'torso' | 'legs'

export interface BathroomGuest {
  id: string
  displayName: string
}

export interface GameTurnPublic {
  turnIndex: number
  displayName: string
  contributionType: ContributionType
  section: PicassoSection | null
  textContent: string | null
  drawingUrl: string | null
  createdAt: string
}

export interface GameReveal {
  id: string
  type: BathroomGameType
  status: string
  totalTurns: number
  completedAt: string | null
  createdAt: string
  compositeImageUrl: string | null
  turns: GameTurnPublic[]
}

export interface ArchiveGameSummary {
  id: string
  type: BathroomGameType
  completedAt: string | null
  createdAt: string
  totalTurns: number
  artistCount: number
  compositeImageUrl: string | null
  previewImageUrl: string | null
  previewText: string | null
  artists: string[]
}

export interface PlayClaim {
  status: 'play'
  guest: BathroomGuest
  game: {
    id: string
    type: BathroomGameType
    currentTurn: number
    totalTurns: number
  }
  reservation: {
    token: string
    expiresAt: string
  }
  turn: {
    index: number
    contributionType: ContributionType
    section: PicassoSection | null
    previousText: string | null
    previousDrawingUrl: string | null
  }
}

export interface WaitClaim {
  status: 'wait'
  guest: BathroomGuest
  message: string
  type: BathroomGameType
}

export type ClaimResult = PlayClaim | WaitClaim

export interface SubmitResult {
  ok: boolean
  duplicate: boolean
  completed: boolean
  turn: GameTurnPublic
  reveal: GameReveal | null
  progress?: { currentTurn: number; totalTurns: number }
}

const GUEST_KEY = 'bathroom_guest_id'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function supabaseUrl() {
  return (import.meta.env.VITE_SUPABASE_URL || 'https://zgobtwaajbwxdtiatjyq.supabase.co').replace(/\/$/, '')
}

function gamesBase() {
  return `${supabaseUrl()}/functions/v1/bathroom-games`
}

function newUuid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getOrCreateGuestId() {
  const existing = localStorage.getItem(GUEST_KEY)?.trim() || ''
  if (UUID_RE.test(existing)) return existing
  const id = newUuid()
  localStorage.setItem(GUEST_KEY, id)
  return id
}

export function getStoredGuestId() {
  const existing = localStorage.getItem(GUEST_KEY)?.trim() || ''
  return UUID_RE.test(existing) ? existing : null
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

function requireToken(token?: string | null) {
  const normalized = normalizeBathroomToken(token || getStoredBathroomToken())
  if (!normalized) throw new Error('Missing bathroom art link. Scan the QR code again.')
  return normalized
}

async function callJson<T>(
  action: string,
  init?: RequestInit & { token?: string | null; guestId?: string | null },
): Promise<T> {
  const token = requireToken(init?.token)
  const guestId = init?.guestId || getOrCreateGuestId()
  const { token: _t, guestId: _g, ...rest } = init || {}

  let res: Response
  try {
    res = await fetch(`${gamesBase()}?action=${encodeURIComponent(action)}`, {
      ...rest,
      headers: {
        'x-bathroom-token': token,
        'x-bathroom-guest-id': guestId,
        ...(rest.headers ?? {}),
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

export function ensureBathroomGuest(displayName?: string) {
  const guestId = getOrCreateGuestId()
  return callJson<{ guest: BathroomGuest; household: { id: string; name: string } }>(
    'ensureGuest',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestId, displayName }),
      guestId,
    },
  )
}

export function claimBathroomTurn(type: BathroomGameType, displayName: string) {
  const guestId = getOrCreateGuestId()
  return callJson<ClaimResult>('claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, guestId, displayName }),
    guestId,
  })
}

export function renewBathroomReservation(gameId: string, reservationToken: string) {
  const guestId = getOrCreateGuestId()
  return callJson<{ reservation: { token: string; expiresAt: string } }>('renew', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId, reservationToken, guestId }),
    guestId,
  })
}

export function releaseBathroomReservation(gameId: string, reservationToken: string) {
  const guestId = getOrCreateGuestId()
  return callJson<{ ok: boolean }>('release', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId, reservationToken, guestId }),
    guestId,
  })
}

export async function submitBathroomTurn(payload: {
  gameId: string
  reservationToken: string
  displayName: string
  idempotencyKey: string
  textContent?: string
  blob?: Blob
}) {
  const guestId = getOrCreateGuestId()
  const token = requireToken()
  const form = new FormData()
  form.append('gameId', payload.gameId)
  form.append('reservationToken', payload.reservationToken)
  form.append('displayName', payload.displayName)
  form.append('idempotencyKey', payload.idempotencyKey)
  if (payload.textContent) form.append('textContent', payload.textContent)
  if (payload.blob) form.append('image', payload.blob, 'turn.jpg')

  let res: Response
  try {
    res = await fetch(`${gamesBase()}?action=submit`, {
      method: 'POST',
      headers: {
        'x-bathroom-token': token,
        'x-bathroom-guest-id': guestId,
      },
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
  return await res.json() as SubmitResult
}

export async function fetchGameReveal(gameId: string) {
  const token = requireToken()
  const guestId = getOrCreateGuestId()
  const res = await fetch(
    `${gamesBase()}?action=reveal&gameId=${encodeURIComponent(gameId)}`,
    {
      headers: {
        'x-bathroom-token': token,
        'x-bathroom-guest-id': guestId,
      },
    },
  )
  if (!res.ok) throw new Error(await readError(res))
  return await res.json() as { game: GameReveal }
}

export function listGameArchive(type?: BathroomGameType) {
  const qs = type ? `&type=${encodeURIComponent(type)}` : ''
  return (async () => {
    const token = requireToken()
    const guestId = getOrCreateGuestId()
    const res = await fetch(`${gamesBase()}?action=archive${qs}`, {
      headers: {
        'x-bathroom-token': token,
        'x-bathroom-guest-id': guestId,
      },
    })
    if (!res.ok) throw new Error(await readError(res))
    return await res.json() as {
      household: { id: string; name: string }
      games: ArchiveGameSummary[]
    }
  })()
}

export function draftStorageKey(gameId: string, turnIndex: number) {
  return `bathroom_game_draft:${gameId}:${turnIndex}`
}

export function clearTurnDraft(gameId: string, turnIndex: number) {
  localStorage.removeItem(draftStorageKey(gameId, turnIndex))
}
