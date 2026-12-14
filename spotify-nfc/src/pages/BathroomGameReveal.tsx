import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  captureBathroomTokenFromLocation,
  getStoredBathroomToken,
} from '../bathroomArtApi'
import { fetchGameReveal, type GameReveal } from '../bathroomGamesApi'
import { GameRevealView } from '../components/BathroomGameShared'

export function BathroomGameReveal() {
  const { gameId, token: pathToken } = useParams()
  const [game, setGame] = useState<GameReveal | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    captureBathroomTokenFromLocation(pathToken)
    const active = getStoredBathroomToken()
    if (!active) {
      setError('Scan the bathroom QR code first so we know which gallery to show.')
      setLoading(false)
      return
    }
    if (!gameId) {
      setError('Missing game.')
      setLoading(false)
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const data = await fetchGameReveal(gameId)
        if (!cancelled) setGame(data.game)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [gameId, pathToken])

  if (loading) return <p className="muted">Unrolling the masterpiece…</p>
  if (error) {
    return (
      <div className="stack">
        <div className="error">{error}</div>
        <Link to="/bathroom-art/gallery">Back to gallery</Link>
      </div>
    )
  }
  if (!game) return null
  return <GameRevealView game={game} />
}
