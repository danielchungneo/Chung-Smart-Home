import { useEffect, useState, type ReactNode } from 'react'

/** Scrolling body plus a sticky footer: the layout of every step screen. */
export function StepFrame({ head, foot, children }: { head: ReactNode; foot?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="p-body">
        {head}
        {children}
      </div>
      {foot ? <div className="p-foot">{foot}</div> : null}
    </>
  )
}

/** Cell size for a board `cols` wide that fits the screen (minus `chrome` px), capped at `max`. */
export function useFit(max: number, cols: number, chrome: number) {
  const calc = () => Math.max(36, Math.min(max, Math.floor((Math.min(window.innerWidth, 520) - chrome) / cols)))
  const [size, setSize] = useState(calc)
  useEffect(() => {
    const onResize = () => setSize(calc())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })
  return size
}
