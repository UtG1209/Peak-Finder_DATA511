// Coming back from a 3D walk: put the hike page back where it was (the walk reloads the app, so the position is kept in sessionStorage).
import { useEffect, useState } from 'react'
import { clearWalkReturn, takeWalkReturn } from '../../lib/walkReturn'

export function useWalkReturn(id: string | undefined) {
  const [returnY, setReturnY] = useState<number | null>(() => (id ? takeWalkReturn(window.sessionStorage, id) : null))
  const returning = returnY != null

  useEffect(() => {
    if (returnY == null) return
    // charts and photos load after mount, so the page may be too short at first: keep trying for about a second
    const t0 = performance.now()
    const restore = () => {
      // the page scrolls inside .hikepage, not the window
      const box = document.querySelector('.hikepage')
      if (box) box.scrollTo(0, returnY)
      else window.scrollTo(0, returnY)
      const off = Math.abs((box ? box.scrollTop : window.scrollY) - returnY) > 2
      if (off && performance.now() - t0 < 1200) raf = requestAnimationFrame(restore)
      else setReturnY(null)
    }
    let raf = requestAnimationFrame(restore)
    return () => cancelAnimationFrame(raf)
  }, [returnY])

  useEffect(() => {
    // a page restored from the back/forward cache keeps its own scroll and never mounts again, so the saved entry would linger and replay later
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) clearWalkReturn(window.sessionStorage)
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  return { returning }
}
