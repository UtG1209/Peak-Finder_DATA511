import type { MouseEvent } from 'react'
import type { Hike } from '../../data/schema'

/** A plain left click starts the cloud transition; a modified click or middle click opens the link the normal way. */
export const walkClick = (onWalkStart?: () => void) => onWalkStart
  ? (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      onWalkStart()
    }
  : undefined

export const photoUrl = (hike: Hike) => `${import.meta.env.BASE_URL}${hike.photo.file}`
