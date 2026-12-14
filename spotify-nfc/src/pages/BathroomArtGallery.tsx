import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  captureBathroomTokenFromLocation,
  getStoredBathroomToken,
  listBathroomDoodles,
  type BathroomDoodle,
} from '../bathroomArtApi'
import {
  listGameArchive,
  type ArchiveGameSummary,
} from '../bathroomGamesApi'
import { formatGameDate, gameTypeLabel } from '../components/BathroomGameShared'

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function PoopRating({ rating }: { rating: number }) {
  return (
    <span className="gallery-poops" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rating ? 'on' : undefined}>💩</span>
      ))}
    </span>
  )
}

export function BathroomArtGallery() {
  const { token: pathToken } = useParams()
  const [doodles, setDoodles] = useState<BathroomDoodle[]>([])
  const [games, setGames] = useState<ArchiveGameSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const active = captureBathroomTokenFromLocation(pathToken) || getStoredBathroomToken()
    if (!active) {
      setError('Scan the bathroom QR code first so we know which gallery to show.')
      setLoading(false)
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const [doodleData, gameData] = await Promise.all([
          listBathroomDoodles(active),
          listGameArchive().catch(() => ({ games: [] as ArchiveGameSummary[] })),
        ])
        if (cancelled) return
        setDoodles(Array.isArray(doodleData.doodles) ? doodleData.doodles : [])
        setGames(Array.isArray(gameData.games) ? gameData.games : [])
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [pathToken])

  return (
    <div className="bathroom-gallery">
      <header className="gallery-hero">
        <h1>Loo-vre Art Gallery</h1>
        <p>The Chung collection of bathroom doodles and games</p>
      </header>

      {loading ? <p className="muted">Hanging the collection…</p> : null}
      {error ? <div className="error">{error}</div> : null}

      {!loading && !error && games.length > 0 ? (
        <section className="gallery-section" aria-labelledby="bathroom-games-gallery">
          <h2 id="bathroom-games-gallery" className="gallery-section-title">Bathroom games</h2>
          <div className="gallery-grid">
            {games.map((g) => (
              <article key={g.id} className="gallery-hanging">
                <Link to={`/bathroom-art/games/${g.id}`} className="gallery-game-link">
                  <div className="gallery-frame">
                    <div className="gallery-mat">
                      {g.previewImageUrl || g.compositeImageUrl ? (
                        <img
                          src={g.compositeImageUrl || g.previewImageUrl || ''}
                          alt={`${gameTypeLabel(g.type)} by ${g.artists.join(', ')}`}
                          className="gallery-image"
                        />
                      ) : (
                        <div className="gallery-image missing">
                          {g.previewText || 'Open reveal'}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="gallery-plaque">
                    <strong>{gameTypeLabel(g.type)}</strong>
                    <span className="muted">{g.artists.join(' · ')}</span>
                    {g.completedAt ? (
                      <time dateTime={g.completedAt}>{formatGameDate(g.completedAt)}</time>
                    ) : null}
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {!loading && !error ? (
        <section className="gallery-section" aria-labelledby="bathroom-doodles-gallery">
          <h2 id="bathroom-doodles-gallery" className="gallery-section-title">Bathroom doodles</h2>
          {!doodles.length ? (
            <div className="gallery-empty">
              <p>The walls are bare. Yours could be the opening piece.</p>
            </div>
          ) : (
            <div className="gallery-grid">
              {doodles.map((d) => (
                <article key={d.id} className="gallery-hanging">
                  <div className="gallery-frame" aria-hidden={false}>
                    <div className="gallery-mat">
                      {d.imageUrl ? (
                        <img src={d.imageUrl} alt={`Doodle by ${d.signature}`} className="gallery-image" />
                      ) : (
                        <div className="gallery-image missing">No image</div>
                      )}
                    </div>
                  </div>
                  <div className="gallery-plaque">
                    <strong>{d.signature}</strong>
                    <PoopRating rating={d.rating} />
                    <time dateTime={d.createdAt}>{formatDate(d.createdAt)}</time>
                    {d.comment ? <p className="gallery-comment">{d.comment}</p> : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <div className="gallery-cta-spacer" aria-hidden="true" />

      <div className="gallery-cta">
        <Link className="gallery-cta-link" to="/bathroom-art">
          Leave a doodle
        </Link>
      </div>
    </div>
  )
}
