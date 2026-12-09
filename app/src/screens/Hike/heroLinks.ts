import type { MouseEvent } from 'react'
import type { Hike } from '../../data/schema'

/** A plain left click runs onWalkStart, then the link opens as usual; a modified or middle click opens a new tab, which never comes back here.
 *  With the guide loaded and allowed to teleport this hike, Juni teleports first and then goes to the same href (any failure: the plain link). */
export const walkClick = (onWalkStart?: () => void, hikeId?: string) => onWalkStart
  ? (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      onWalkStart()
      try {
        const g = window.JuniGuide
        if (!g || !hikeId || g.isMuted() || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !g.canTeleport(hikeId)) return
        const href = event.currentTarget.href
        event.preventDefault()
        g.teleport(href, { lineId: 'hike.teleport' })
      } catch { /* the link opens as usual */ }
    }
  : undefined

export const photoUrl = (hike: Hike) => `${import.meta.env.BASE_URL}${hike.photo.file}`
