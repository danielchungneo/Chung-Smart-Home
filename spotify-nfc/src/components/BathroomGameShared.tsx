import { Link } from 'react-router-dom'
import type { BathroomGameType, GameReveal, GameTurnPublic } from '../bathroomGamesApi'

export function formatGameDate(iso: string | null) {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function gameTypeLabel(type: BathroomGameType) {
  return type === 'porcelain_picasso' ? 'Porcelain Picasso' : 'Toilet Telephone'
}

export function GameProgress({
  current,
  total,
  label,
}: {
  current: number
  total: number
  label?: string
}) {
  return (
    <p className="game-progress" aria-live="polite">
      {label || `Artist ${current} of ${total}`}
    </p>
  )
}

export function WaitForNextVisitor({ message }: { message: string }) {
  return (
    <div className="game-wait stack">
      <h2>Hold that thought</h2>
      <p>{message}</p>
      <p className="muted">
        Games need a fresh visitor for each turn — no playing against yourself.
      </p>
      <div className="row game-wait-actions">
        <Link className="gallery-cta-link" to="/bathroom-art/gallery">
          Browse the gallery
        </Link>
        <Link className="secondary" to="/bathroom-art">
          Leave a doodle instead
        </Link>
      </div>
    </div>
  )
}

export function NicknameField({
  value,
  onChange,
  id = 'display-name',
}: {
  value: string
  onChange: (value: string) => void
  id?: string
}) {
  return (
    <div className="field">
      <label htmlFor={id}>Your name</label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={80}
        required
        placeholder="Name or nickname"
        autoComplete="nickname"
      />
    </div>
  )
}

export function PicassoReveal({ turns }: { turns: GameTurnPublic[] }) {
  const ordered = [...turns].sort((a, b) => a.turnIndex - b.turnIndex)
  return (
    <div className="picasso-reveal">
      <div className="picasso-stack" role="img" aria-label="Completed Porcelain Picasso">
        {ordered.map((t) => (
          t.drawingUrl ? (
            <img
              key={t.turnIndex}
              src={t.drawingUrl}
              alt={`${t.section || `section ${t.turnIndex}`} by ${t.displayName}`}
              className="picasso-section-img"
            />
          ) : null
        ))}
      </div>
      <ul className="game-credits">
        {ordered.map((t) => (
          <li key={t.turnIndex}>
            <strong>{t.section || `Turn ${t.turnIndex}`}</strong>
            {' — '}
            {t.displayName}
            {t.createdAt ? <span className="muted"> · {formatGameDate(t.createdAt)}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TelephoneReveal({ turns }: { turns: GameTurnPublic[] }) {
  const ordered = [...turns].sort((a, b) => a.turnIndex - b.turnIndex)
  return (
    <ol className="telephone-timeline">
      {ordered.map((t) => (
        <li key={t.turnIndex} className="telephone-step">
          <div className="telephone-step-meta">
            <span className="eyebrow">Turn {t.turnIndex}</span>
            <strong>{t.displayName}</strong>
            {t.createdAt ? <time dateTime={t.createdAt}>{formatGameDate(t.createdAt)}</time> : null}
          </div>
          {t.contributionType === 'text' ? (
            <p className="telephone-text">“{t.textContent}”</p>
          ) : t.drawingUrl ? (
            <img src={t.drawingUrl} alt={`Drawing by ${t.displayName}`} className="telephone-drawing" />
          ) : null}
        </li>
      ))}
    </ol>
  )
}

export function GameRevealView({ game }: { game: GameReveal }) {
  return (
    <div className="stack game-reveal">
      <header>
        <p className="eyebrow">Completed</p>
        <h1>{gameTypeLabel(game.type)}</h1>
        {game.completedAt ? (
          <p className="muted">Finished {formatGameDate(game.completedAt)}</p>
        ) : null}
      </header>
      {game.type === 'porcelain_picasso' ? (
        <PicassoReveal turns={game.turns} />
      ) : (
        <TelephoneReveal turns={game.turns} />
      )}
      <p className="muted">
        <Link to="/bathroom-art/gallery">Back to gallery</Link>
        {' · '}
        <Link to={game.type === 'porcelain_picasso' ? '/bathroom-art/games/picasso' : '/bathroom-art/games/telephone'}>
          Play again
        </Link>
      </p>
    </div>
  )
}

export function SubmittedHandoff({
  currentTurn,
  totalTurns,
}: {
  currentTurn: number
  totalTurns: number
}) {
  return (
    <div className="stack game-handoff">
      <h2>Your masterpiece is in someone else&apos;s hands</h2>
      <GameProgress current={currentTurn} total={totalTurns} label={`Turn ${currentTurn} of ${totalTurns} queued`} />
      <p>The next bathroom visitor will continue the chain. Come back later to see the reveal in the gallery.</p>
      <div className="row game-wait-actions">
        <Link className="gallery-cta-link" to="/bathroom-art/gallery">
          See the gallery
        </Link>
        <Link className="secondary" to="/bathroom-art">
          Leave a doodle
        </Link>
      </div>
    </div>
  )
}
