import { Link } from 'react-router-dom'

interface BathroomGamesBannerProps {
  compact?: boolean
}

export function BathroomGamesBanner({ compact = false }: BathroomGamesBannerProps) {
  return (
    <section className={`bathroom-games-banner${compact ? ' compact' : ''}`} aria-labelledby="bathroom-games-heading">
      <div className="bathroom-games-banner-inner">
        <h2 id="bathroom-games-heading">Pass the porcelain</h2>
        <div className="bathroom-games-links">
          <Link className="bathroom-games-link" to="/bathroom-art/games/picasso">
            <span className="bathroom-games-link-title">Porcelain Picasso</span>
            <span className="bathroom-games-link-sub">Draw one slice of a creature</span>
          </Link>
          <Link className="bathroom-games-link" to="/bathroom-art/games/telephone">
            <span className="bathroom-games-link-title">Toilet Telephone</span>
            <span className="bathroom-games-link-sub">Write or draw the next turn</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
