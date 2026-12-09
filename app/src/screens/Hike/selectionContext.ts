// The one linked selection of the Hike page (Plan 5b): month and checkpoint, shared by every block.
// The quarter is NOT here: it stays in the URL (`q`, via useFilters). Choosing a new quarter clears the month.
import { createContext, useContext } from 'react'

export interface Selection {
  /** 1..12, or null = no single month picked (the whole quarter is in focus). */
  month: number | null
  setMonth: (m: number | null) => void
  /** Index into the hike's checkpoints (0 = trailhead), or null = none picked. */
  checkpoint: number | null
  /** Which pass of an out-and-back the checkpoint is: on the way up or on the way back. */
  checkpointDir: 'up' | 'down'
  setCheckpoint: (i: number | null, dir?: 'up' | 'down') => void
  /** The start time the user typed on the trail chart, in minutes after midnight, or null = the default (1 hour after sunrise). */
  startOverride: number | null
  setStartOverride: (m: number | null) => void
  /** The user's own walking speed on flat ground, km/h, or null = the typical hiker (Tobler). Shared so the selection bar's clock times agree with the chart. */
  speedKmh: number | null
  setSpeedKmh: (v: number | null) => void
}

export const SelectionCtx = createContext<Selection | null>(null)

export function useSelection(): Selection {
  const v = useContext(SelectionCtx)
  if (!v) throw new Error('useSelection needs <SelectionProvider>')
  return v
}
