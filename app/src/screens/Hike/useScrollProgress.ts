// One scroll value for the hero hold (design v6): 0 at the top of the Hike page, 1 after `distance` px. It is written as the CSS variable --hold on the
// element, so the hero only ever changes transform and opacity and React never re-renders. The page scrolls inside .hikepage, not the window.
// Off (stays 0) with reduced motion and below 860 px; hero.css also drops the transforms there.
import { useEffect, type RefObject } from 'react'

export const HOLD_QUERY = '(min-width: 861px) and (prefers-reduced-motion: no-preference)'

export function useScrollProgress(target: RefObject<HTMLElement | null>, distance: number) {
  useEffect(() => {
    const el = target.current
    const box = el?.closest<HTMLElement>('.hikepage')
    if (!el || !box) return
    const on = window.matchMedia(HOLD_QUERY)
    let raf = 0
    const write = () => {
      raf = 0
      el.style.setProperty('--hold', on.matches ? String(Math.min(1, Math.max(0, box.scrollTop / distance))) : '0')
    }
    const queue = () => { if (!raf) raf = requestAnimationFrame(write) }
    write()
    box.addEventListener('scroll', queue, { passive: true })
    on.addEventListener('change', queue)
    return () => { cancelAnimationFrame(raf); box.removeEventListener('scroll', queue); on.removeEventListener('change', queue) }
  }, [target, distance])
}
