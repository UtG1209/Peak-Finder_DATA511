import type { MouseEvent } from 'react'
import type { Hike } from '../../data/schema'

/** A plain left click runs onWalkStart, then the link opens as usual; a modified or middle click opens a new tab, which never comes back here. */
export const walkClick = (onWalkStart?: () => void) => onWalkStart
  ? (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      onWalkStart()
    }
  : undefined

export const photoUrl = (hike: Hike) => `${import.meta.env.BASE_URL}${hike.photo.file}`
