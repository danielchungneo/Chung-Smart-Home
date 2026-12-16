import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import type { PhoneStep } from '../logic/game'
import { PianoPuzzle } from '../puzzles/Piano'
import '../hunt.css'

const PAPER = '#F0EBE3'
const SESSION = 'dev-mic'

const STEP: PhoneStep = {
  n: 0,
  type: 'piano',
  short: 'Mic test',
  kind: 'Dev',
  title: 'Mic note testing',
  clue: '',
  clueB: null,
  hints: [],
  diffHints: [],
  playHints: [],
  hintsB: [],
  beat: '',
  config: {
    piano: {
      word: 'BADGE',
      clue: 'Dev harness — play 5 notes into the mic (or on-screen keys), then Submit. Restart clears the slots. Sensitivity is saved on this phone.',
    },
  },
  tag: null,
}

/** Always-on page to dial in mic pitch detection without joining a hunt. */
export function MicNoteTestingPage() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = { bg: document.body.style.background, theme: meta?.content, title: document.title }
    document.body.style.background = PAPER
    if (meta) meta.content = PAPER
    document.title = 'Mic note testing'
    return () => {
      document.body.style.background = prev.bg
      if (meta && prev.theme) meta.content = prev.theme
      document.title = prev.title
    }
  }, [])

  return (
    <div className="hh">
      <PianoPuzzle
        head={(
          <>
            <div className="p-kicker">Dev · Mic note testing</div>
            <h1 className="p-h1">Spell BADGE by ear</h1>
            <p className="p-text">
              <Link to="/hunt/dev/puzzles">Puzzle sandbox</Link>
              {' · '}
              <Link to="/hunt">Back to hunt</Link>
              {' · '}
              Progress for this page is local only.
            </p>
          </>
        )}
        step={STEP}
        sessionId={SESSION}
        level={0}
        onHint={() => {}}
        onSolved={() => {}}
        hintDisabled
      />
    </div>
  )
}
