import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { JoinPage } from './Join'
import { PlayPage } from './Play'
import { getDevice } from './storage'
import './hunt.css'

const PAPER = '#F0EBE3'

/** The phone side of the house hunt, under /hunt. */
export function HuntApp() {
  const { pathname } = useLocation()

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = { bg: document.body.style.background, theme: meta?.content, title: document.title }
    document.body.style.background = PAPER
    if (meta) meta.content = PAPER
    document.title = 'House Hunt'
    return () => {
      document.body.style.background = prev.bg
      if (meta && prev.theme) meta.content = prev.theme
      document.title = prev.title
    }
  }, [])

  const tag = pathname.match(/^\/hunt\/tag\/([^/]+)/)?.[1] ?? null
  let page
  if (pathname.startsWith('/hunt/join')) page = <JoinPage />
  else if (pathname.startsWith('/hunt/play') || tag) page = <PlayPage tagId={tag ? decodeURIComponent(tag).toLowerCase() : null} />
  else page = <Navigate to={getDevice() ? '/hunt/play' : '/hunt/join'} replace />

  return <div className="hh">{page}</div>
}
