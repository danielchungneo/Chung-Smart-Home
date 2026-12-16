import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { MicNoteTestingPage } from './hunt/dev/MicNoteTesting'
import { PuzzleSandboxPage } from './hunt/dev/PuzzleSandbox'
import { HuntApp } from './hunt/HuntApp'
import { BathroomArt } from './pages/BathroomArt'
import { BathroomArtGallery } from './pages/BathroomArtGallery'
import { BathroomGameReveal } from './pages/BathroomGameReveal'
import { BathroomGames } from './pages/BathroomGames'
import { BathroomPicasso } from './pages/BathroomPicasso'
import { BathroomTelephone } from './pages/BathroomTelephone'

function BathroomArtNav() {
  const { pathname } = useLocation()
  const isHub =
    pathname === '/bathroom-art'
    || pathname.startsWith('/bathroom-art/t/')

  // Hub has its own Games | Gallery toggle; nested pages get a way home.
  if (isHub) return null

  return (
    <nav className="nav-links" aria-label="Bathroom art">
      <NavLink to="/bathroom-art" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
        Home
      </NavLink>
      <NavLink to="/bathroom-art?tab=games" className={() => (pathname.includes('/games') ? 'active' : undefined)}>
        Games
      </NavLink>
      <NavLink to="/bathroom-art/gallery" className={({ isActive }) => (isActive ? 'active' : undefined)}>
        Loo-vre
      </NavLink>
    </nav>
  )
}

export function App() {
  const { pathname } = useLocation()

  // Dev sandboxes live under /hunt/… so Vite’s public base (/hunt/) serves them locally.
  if (pathname === '/hunt/dev/puzzles' || pathname.startsWith('/hunt/dev/puzzles/')) return <PuzzleSandboxPage />
  if (pathname === '/hunt/dev/mic-note-testing') return <MicNoteTestingPage />
  // Old bookmarks → canonical paths under /hunt/dev/
  if (pathname === '/dev/puzzles' || pathname.startsWith('/dev/puzzles/')) {
    return <Navigate to={`/hunt/dev/puzzles${window.location.search}`} replace />
  }
  if (pathname === '/dev/mic-note-testing') {
    return <Navigate to="/hunt/dev/mic-note-testing" replace />
  }

  // The house hunt is its own full-screen phone app with its own palette.
  if (pathname === '/hunt' || pathname.startsWith('/hunt/')) return <HuntApp />

  return (
    <div className="app-shell app-shell-phone">
      <BathroomArtNav />
      <Routes>
        <Route path="/bathroom-art" element={<BathroomArt />} />
        <Route path="/bathroom-art/t/:token" element={<BathroomArt />} />
        <Route path="/bathroom-art/gallery" element={<BathroomArtGallery />} />
        <Route path="/bathroom-art/games" element={<BathroomGames />} />
        <Route path="/bathroom-art/games/picasso" element={<BathroomPicasso />} />
        <Route path="/bathroom-art/games/telephone" element={<BathroomTelephone />} />
        <Route path="/bathroom-art/games/:gameId" element={<BathroomGameReveal />} />
        <Route path="*" element={<Navigate to="/hunt" replace />} />
      </Routes>
    </div>
  )
}
