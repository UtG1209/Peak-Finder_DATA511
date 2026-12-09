// Provider for the linked month + checkpoint selection (see selectionContext.ts).
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useFilters } from '../../lib/useFilters'
import { SelectionCtx } from './selectionContext'

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [filters] = useFilters()
  const [picked, setPicked] = useState<{ q: number; month: number | null }>({ q: filters.q, month: null })
  const [cp, setCp] = useState<{ i: number | null; dir: 'up' | 'down' }>({ i: null, dir: 'up' })
  const checkpoint = cp.i
  const checkpointDir = cp.dir
  const setCheckpoint = useCallback((i: number | null, dir: 'up' | 'down' = 'up') => setCp({ i, dir }), [])
  const [startOverride, setStartOverride] = useState<number | null>(null)
  const [speedKmh, setSpeedKmh] = useState<number | null>(null)
  // a month picked in another quarter means nothing in this one: it simply reads as "none"
  const month = picked.q === filters.q ? picked.month : null
  const value = useMemo(
    () => ({ month, setMonth: (m: number | null) => setPicked({ q: filters.q, month: m }), checkpoint, checkpointDir, setCheckpoint, startOverride, setStartOverride, speedKmh, setSpeedKmh }),
    [month, checkpoint, checkpointDir, setCheckpoint, startOverride, speedKmh, filters.q],
  )
  return <SelectionCtx.Provider value={value}>{children}</SelectionCtx.Provider>
}
