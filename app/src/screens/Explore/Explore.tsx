// Explore: filter rail | map. Starter built to the 29 Oct prototype look so lane 3 can extend it.
// Lane 3 (docs/work/Old Plans/lane-3-explore.md): hover linking, random selector link, share link, metric toggle, states. Design wave 1: tokens, phone layout, 3D view.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/DataContext'
import { ThemeToggle } from '../../components/ThemeToggle'
import { quarterMonths, travelFor } from '../../data/loaders'
import { CITIES, cityByCode } from '../../lib/cities'
import { bestRelaxation, countFitting, evaluate, listedRows } from '../../lib/explore'
import { bandOrAny, bandText, DIFFICULTIES, RANGES, serializeFilters, toLimits, tripOf, type Difficulty } from '../../lib/filters'
import { rangeForValues } from '../../lib/rangeDomain'
import { reasonRows } from '../../lib/reasons'
import { useFilters } from '../../lib/useFilters'
import { defaultQuarter, QUARTERS } from '../../lib/quarters'
import { fmtLength, fmtTempRange, spokenTemp } from '../../lib/units'
import { fmtNights, usd } from '../../lib/money'
import { tripTotal } from '../../lib/tripBudget'
import { computeMatch, quarterValues, travelHours } from '../../models/match'
import { HikeCard } from '../../components/HikeCard'
import { MatchNotes } from '../../components/MatchNotes'
import { NextTip, type NavStep } from '../../components/Navigator'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'
import { Icon } from '../../components/Icon'
import { FLIP_EASE, FLIP_MS, flipDeltas } from '../../lib/flip'
import { RangeSlider } from '../../components/RangeSlider'
import { ShareButton, UnitsToggle } from '../../components/RailTools'
import { useJuni } from '../../lib/useJuni'
import type { MapApi, MapPoint, MapView } from '../../components/UsMap'
import type { Quarter } from '../../data/schema'
import { useMinWidth } from './view3d/webgl'
import { MapControls } from '../../components/MapControls'
import { MapBoundary } from '../../components/MapBoundary'

// MapLibre is ~1 MB: load it as its own chunk so the page shell and filters appear first.
const UsMap = lazy(() => import('../../components/UsMap').then((m) => ({ default: m.UsMap })))

// The opt-in 3D view (three.js) and its dashboard are their own chunks, fetched only after the user switches to 3D.
const View3D = lazy(() => import('./view3d/View3D').then((m) => ({ default: m.View3D })))
const Dashboard = lazy(() => import('../../components/charts/dash/Dashboard').then((m) => ({ default: m.Dashboard })))

const CROWD_CHIPS: { label: string; value: 0 | 1 | 2 | null }[] = [
  { label: 'Quiet', value: 0 },
  { label: 'Moderate', value: 1 },
  { label: 'Busy', value: 2 },
  { label: 'Any', value: null },
]
/** Legend marker: the same flat peak the map draws, coloured with the theme's CSS variables. */
const Peak = ({ kind }: { kind: 'easy' | 'moderate' | 'hard' }) => (
  <svg className={`peakicon pk-${kind}`} width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">
    <path d="M8 1.5 L14.5 12.5 H1.5 Z" strokeLinejoin="round" />
  </svg>
)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const STEP_CUES = [
  'Step 1 of 3: pick your home city, for travel time and cost.',
  'Step 2 of 3: pick the quarter you can travel.',
  'Step 3 of 3: set what you can live with, then press Show hikes.',
]

// Where the map was looking when the user opened a hike, so Back returns to the same view (not the whole US).
const VIEW_KEY = 'pf-map-view'
const readView = (): MapView | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? 'null')
    return v && Array.isArray(v.center) && Number.isFinite(v.zoom) ? (v as MapView) : null
  } catch {
    return null
  }
}
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Placeholder bubbles while the map chunk loads (the page shell and filters are already usable). */
const MapSkeleton = () => (
  <div className="us-map map-skeleton" aria-busy="true" role="status">
    <span className="sr-only">Loading the map…</span>
    {[[22, 38, 26], [34, 55, 18], [48, 30, 30], [58, 62, 20], [70, 40, 24], [80, 58, 16], [42, 48, 14]].map(([x, y, d], i) => (
      <i key={i} className="sk-bubble" style={{ left: `${x}%`, top: `${y}%`, width: d, height: d }} />
    ))}
  </div>
)

export default function Explore() {
  const { data, index } = useData()
  const navigate = useNavigate()
  const [filters, update, reset] = useFilters()
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [tileDismissed, setTileDismissed] = useState(false)
  // Who is hovering decides what moves: a hover on the map scrolls the matching list row into view; a hover on the list must not.
  const hoverFrom = useRef<'map' | 'list'>('list')
  const hover = (id: string | null, from: 'map' | 'list') => {
    hoverFrom.current = from
    setHoverId(id)
  }
  const rowRefs = useRef(new Map<string, HTMLLIElement>())
  // phone: the ranked list is a bottom sheet (bar only / a few rows / nearly full height); the filters open as a full-height sheet
  const [sheet, setSheet] = useState<'collapsed' | 'peek' | 'expanded'>(() => (filters.pick ? 'collapsed' : 'peek'))
  // on a phone the steps live in the filters sheet, so it starts open until "Show hikes" (there is no guide card on the map)
  const [filtersOpen, setFiltersOpen] = useState(() => !filters.go)
  const filtersBtn = useRef<HTMLButtonElement | null>(null)
  const filtersDone = useRef<HTMLButtonElement | null>(null)
  const dragY = useRef<number | null>(null)
  const apiRef = useRef<MapApi | null>(null)
  const [initialView] = useState(readView)
  useEffect(() => { sessionStorage.removeItem(VIEW_KEY) }, []) // used once: a later visit starts from the whole US again
  // which guide steps the user has touched (the URL only remembers go=1)
  const [touched, setTouched] = useState({ city: false, quarter: false, limits: false })
  const started = filters.go
  const touch = (k: 'city' | 'quarter' | 'limits') => setTouched((t) => (t[k] ? t : { ...t, [k]: true }))
  const change = (k: 'city' | 'quarter' | 'limits', patch: Parameters<typeof update>[0]) => {
    touch(k)
    update(patch)
  }
  const quarter = QUARTERS[filters.q - 1]
  const wide = useMinWidth(861) // phone and tablet layout (bottom sheet, 2D only) at 860 px and below, same as the CSS
  const is3d = false // the 3D view toggle was removed from Explore (2026-12-07); the 2D map is the only view

  const units = filters.units
  const rows = useMemo(() => evaluate(data, index, filters), [data, index, filters])
  const shareUrl = `${window.location.origin}${window.location.pathname}#/?${serializeFilters({ ...filters, go: true })}`
  useEffect(() => {
    if (hoverFrom.current !== 'map' || !hoverId) return
    rowRefs.current.get(hoverId)?.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [hoverId])
  const fitting = countFitting(rows)
  // the list is also the screen-reader and no-WebGL version of the map, so every hike stays one click away
  const [showAll, setShowAll] = useState(false)
  const short = listedRows(rows)
  const listed = showAll ? rows : short
  // FLIP re-sort: remember where each row was, and slide it from there when quarter or filters change the order.
  const listRef = useRef<HTMLOListElement | null>(null)
  const prevTops = useRef<Map<string, number> | null>(null)
  const orderKey = rows.map((r) => r.hike.id).join(',')
  useLayoutEffect(() => {
    const ol = listRef.current
    if (!ol || ol.offsetParent === null) { prevTops.current = null; return }
    const tops = new Map<string, number>()
    const els = new Map<string, HTMLElement>()
    ol.querySelectorAll<HTMLElement>('li[data-id]').forEach((li) => { tops.set(li.dataset.id!, li.offsetTop); els.set(li.dataset.id!, li) })
    const before = prevTops.current
    prevTops.current = tops
    if (!before || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const [id, d] of flipDeltas(before, tops)) {
      els.get(id)?.animate?.([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], { duration: FLIP_MS, easing: FLIP_EASE })
    }
  }, [orderKey, started])
  const relax = useMemo(() => (fitting === 0 ? bestRelaxation(data, index, filters) : null), [fitting, data, index, filters])

  // values behind the tiny histograms (all hikes, chosen quarter)
  const dist = useMemo(() => {
    const temp: number[] = [], smoke: number[] = [], wet: number[] = [], travel: number[] = [], budget: number[] = []
    for (const r of rows) {
      const q = quarterValues(r.months)
      if (q.temp !== null) temp.push(q.temp)
      if (q.smoky !== null) smoke.push(q.smoky)
      if (q.wet !== null) wet.push(q.wet)
      const t = travelFor(index, r.hike.id, filters.from)
      if (t) travel.push(travelHours(t))
      const cost = tripTotal(index, r.hike.id, filters.from, filters.q, { travellers: filters.people, nights: filters.nights })
      if (cost !== null) budget.push(cost)
    }
    return { temp, smoke, wet, travel, budget }
  }, [rows, index, filters.from, filters.q, filters.people, filters.nights])

  // Fit every scale to current observations, while expanding to preserve any user-set limits.
  const budgetRange = rangeForValues(dist.budget, 100, RANGES.budget, filters.budget ?? [], 0)
  const tempRange = rangeForValues(dist.temp, 1, RANGES.temp, filters.temp ?? [])
  const smokeRange = rangeForValues(dist.smoke, 1, RANGES.smoke, filters.smoke ?? [], 0)
  const wetRange = rangeForValues(dist.wet, 1, RANGES.rain, filters.rain ?? [], 0)
  const travelRange = rangeForValues(dist.travel, 1, RANGES.travel, filters.travel ?? [], 0)
  const budgetValue: [number, number] = filters.budget ?? budgetRange

  const points: MapPoint[] = useMemo(
    () => rows.map(({ hike, result, out }) => ({ id: hike.id, name: hike.name, lat: hike.trailhead.lat, lon: hike.trailhead.lon, match: result.match, greyed: out, featured: hike.featured, difficulty: hike.difficulty })),
    [rows],
  )

  // Clicking a peak or a list row only SELECTS it (the tile stays open); the hike page opens from the tile's button.
  const picked = filters.pick ? rows.find((r) => r.hike.id === filters.pick) : undefined
  const shown = rows.find((r) => r.hike.id === hoverId) ?? picked ?? rows[0]
  const dashMatches = useMemo(() => {
    if (!is3d || !shown) return []
    const limits = toLimits(filters)
    const travel = travelFor(index, shown.hike.id, filters.from)
    return ([1, 2, 3, 4] as Quarter[]).map((q) => computeMatch(quarterMonths(index, shown.hike.id, q), travel, limits, limits.budget === null ? null : tripTotal(index, shown.hike.id, filters.from, q, tripOf(filters))).match)
  }, [is3d, shown, filters, index])

  const pick = (id: string) => {
    const hike = index.hikeById.get(id)
    setTileDismissed(false)
    update({ pick: id })
    setSheet('collapsed') // phone: tuck the list away so the tile and the map are visible
    if (hike) apiRef.current?.flyTo(hike.trailhead.lat, hike.trailhead.lon, undefined, 5.5)
  }
  const closeTile = useCallback(() => {
    setTileDismissed(true)
    setHoverId(null)
    update({ pick: null })
  }, [update])
  useEffect(() => {
    if (!picked) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeTile() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picked, closeTile])

  const filtersSheet = !wide && filtersOpen
  const wasOpen = useRef(false)
  // focus moves into the filters sheet when it opens and back to the Filters button when it closes (after the page behind it is no longer inert)
  useEffect(() => {
    if (filtersSheet) filtersDone.current?.focus()
    else if (wasOpen.current) filtersBtn.current?.focus()
    wasOpen.current = filtersSheet
  }, [filtersSheet])
  useEffect(() => {
    if (!filtersSheet) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFiltersOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filtersSheet])
  // Juni's Mute button lives outside the modal sheet: keep it out of the Tab order while the sheet is open, like the page behind it
  useEffect(() => {
    if (!filtersSheet) return
    const mute = () => document.querySelector('#juni-layer .juni-mute')
    const off = () => mute()?.setAttribute('tabindex', '-1')
    off()
    window.addEventListener('juni:ready', off) // she may finish loading while the sheet is already open
    return () => { window.removeEventListener('juni:ready', off); mute()?.removeAttribute('tabindex') }
  }, [filtersSheet])
  const closeFilters = () => setFiltersOpen(false)
  const sheetNext = { collapsed: 'peek', peek: 'expanded', expanded: 'collapsed' } as const
  const sheetLabel = { collapsed: 'Show the ranked list', peek: 'Expand the ranked list', expanded: 'Collapse the ranked list' }[sheet]
  const onSheetPointer = (e: React.PointerEvent, phase: 'down' | 'up') => {
    if (phase === 'down') { dragY.current = e.clientY; return }
    if (dragY.current === null) return
    const d = e.clientY - dragY.current
    dragY.current = null
    if (Math.abs(d) < 40) return
    const order = ['collapsed', 'peek', 'expanded'] as const
    const i = order.indexOf(sheet)
    setSheet(order[Math.max(0, Math.min(2, i + (d < 0 ? 1 : -1)))])
  }
  const activeLimits = [filters.temp, filters.crowd, filters.smoke, filters.rain, filters.travel, filters.budget].filter((v) => v !== null).length + (filters.diff.length > 0 && filters.diff.length < DIFFICULTIES.length ? 1 : 0)

  const open = (id: string) => {
    const hike = index.hikeById.get(id)
    // go=1 always: whoever opens a hike has seen the map, and Back must return to an unblurred one
    const go = () => navigate({ pathname: `/hike/${id}`, search: `?${serializeFilters({ ...filters, go: true })}` })
    const view = apiRef.current?.getView()
    if (view) sessionStorage.setItem(VIEW_KEY, JSON.stringify(view)) // remember the view the user is leaving
    if (hike && apiRef.current) apiRef.current.flyTo(hike.trailhead.lat, hike.trailhead.lon, go) // zoom first so the jump has a direction
    else go()
  }

  const steps: NavStep[] = [
    { id: 'city', label: 'Pick your home city (or skip)', done: filters.from !== null || touched.city },
    { id: 'quarter', label: 'Choose the quarter you can travel', done: touched.quarter || filters.q !== defaultQuarter() },
    { id: 'limits', label: 'Set what you can live with: heat, crowds, smoke, rain', done: touched.limits || filters.temp !== null || filters.crowd !== null || filters.smoke !== null || filters.rain !== null || filters.travel !== null || filters.budget !== null },
  ]
  // Before "Show hikes" the rail opens one step at a time: city, then quarter, then limits. A shared link with go=1 opens it all.
  const firstOpen = steps.findIndex((s) => !s.done)
  const stage = started || firstOpen === -1 ? steps.length : firstOpen
  const locked = (i: number) => i > stage
  const cue = (i: number) => (i === stage ? <p className="stepcue" role="status">{STEP_CUES[i]}{(i === 0 || i === 2) && <button type="button" className="linkbtn" onClick={() => touch(i === 0 ? 'city' : 'limits')}>Skip this step</button>}</p> : null)
  const tempText = filters.temp ? fmtTempRange(filters.temp[0], filters.temp[1], units) : 'Any'
  const noCity = filters.from === null
  // Juni, the guide. Before Show hikes she follows `stage`: beside the control on desktop, docked in the free gap of the filters sheet's
  // title row on a phone (hidden while that sheet is closed). After Show hikes she waits beside the legend (map side), nudging now and then;
  // hidden while a hike tile is open or the list sheet is fully expanded.
  const stood = useRef(false)
  // She stays beside the limits while the user works on them: she walks to Show hikes only after 4 s without a change, or when the pointer or focus reaches that button.
  const limitsKey = JSON.stringify([filters.temp, filters.crowd, filters.smoke, filters.rain, filters.travel, filters.budget, filters.diff, filters.people, filters.nights])
  const lastLimits = useRef(limitsKey)
  const [limitsBusy, setLimitsBusy] = useState(false)
  const [nearGo, setNearGo] = useState(false)
  useEffect(() => {
    if (lastLimits.current === limitsKey) return
    lastLimits.current = limitsKey
    setLimitsBusy(true); setNearGo(false)
    const t = window.setTimeout(() => setLimitsBusy(false), 4000)
    return () => clearTimeout(t)
  }, [limitsKey])
  const juniStage = !started && stage === 3 && limitsBusy && !nearGo ? 2 : stage
  useJuni((g) => {
    const stand = (anchor: string | Element, say?: string, pose = 'auto', side?: 'near-left' | 'near-right' | 'near-below', face?: string) => {
      const o = { anchor, say, side: side ?? (anchor === 'legend' ? (wide ? 'near-right' : 'near-below') : wide ? 'auto' : 'near-right'), pose, face } as const
      if (!stood.current) { stood.current = true; g.stand({ ...o, enter: started ? 'pop' : 'fall' }) } else g.moveTo(anchor, o)
    }
    if (!started) {
      const anchor = wide ? ['city', 'quarter', 'limits', 'go'][juniStage] : filtersOpen ? 'sheet-head' : null
      if (anchor) {
        // step 0: she opens her trail map and points at the city, then stands as usual; at Show hikes she looks determined
        stand(anchor, juniStage === 3 ? 'explore.ready' : `explore.step${juniStage}`, juniStage === 0 ? (wide ? 'map-point' : 'map') : wide ? 'auto' : 'idle', undefined, juniStage === 3 ? 'determined' : undefined)
        if (juniStage !== 0) return
        const t = window.setTimeout(() => g.pose(wide ? 'auto' : 'idle'), 3500)
        return () => clearTimeout(t)
      }
    } else if (filters.pick && !(!wide && sheet === 'expanded')) {
      // She stands beside the tile's Open this hike button, never over the photo or text. On a phone the tile fills the width: she stands on its top edge, at the right.
      const tile = () => document.getElementById('detail')
      const phoneSpot = { get isConnected() { return !!tile()?.isConnected }, getBoundingClientRect() { const r = tile()?.getBoundingClientRect() ?? new DOMRect(); return new DOMRect(r.right - 6, r.top - 30, 1, 32) } }
      if (wide) stand('open-hike', 'explore.picked', 'cheer', 'near-left')
      else stand(phoneSpot as unknown as Element, 'explore.picked', 'cheer', 'near-left')
      return g.idleNudge('explore.picked.nudge', { afterMs: [20000, 22000], max: 1, pose: 'wave' })
    } else if (!filters.pick && !(!wide && sheet === 'expanded')) {
      stand('legend', undefined, 'idle')
      return g.idleNudge('explore.waiting', { afterMs: [25000, 60000], max: 2 })
    }
    g.hide(); stood.current = false
  }, [started, juniStage, wide, filtersOpen, sheet, filters.pick])

  return (
    <div className={`explore sheet-${sheet}${filtersSheet ? ' filters-open' : ''}`}>
      <aside className="rail" aria-label="Filters and ranked hikes">
        <button type="button" className="skip" inert={filtersSheet} onClick={() => document.getElementById('mapPane')?.focus()}>Skip to the map</button>
        <div className="brand" inert={filtersSheet}>
          <h1 className="wordmark"><a href={`${import.meta.env.BASE_URL}flow/landing/index.html`}>Peak Finder</a></h1>
          <button ref={filtersBtn} type="button" className="back m-only" aria-haspopup="dialog" aria-expanded={filtersSheet} onClick={() => setFiltersOpen(true)}>
            <Icon name="sliders" size={18} /> Filters{activeLimits > 0 && <span className="badge">{activeLimits}</span>}
          </button>
          <ThemeToggle />
        </div>

        <div className="rail-filters" role={wide ? undefined : 'dialog'} aria-modal={wide ? undefined : true} aria-label={wide ? undefined : 'Filters'} inert={!wide && !filtersOpen}>
        <div className="fs-head m-only">
          <h2 data-juni="sheet-head">Filters</h2>
          <button ref={filtersDone} type="button" className="icon-btn" aria-label="Close filters" onClick={closeFilters}><Icon name="close" /></button>
        </div>
        <div className="tools">
          <UnitsToggle units={units} onChange={(u) => update({ units: u })} />
          <ShareButton url={shareUrl} />
        </div>
        <section className="group">
          <h2>Home city</h2>
          {cue(0)}
          <select className="select" data-juni="city" aria-label="Home city" value={filters.from ?? ''} onChange={(e) => change('city', { from: e.target.value || null })}>
            <option value="">Skip</option>
            {CITIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
          </select>
        </section>

        <section className={`group${locked(1) ? ' locked' : ''}`} inert={locked(1)}>
          <h2>Quarter</h2>
          {cue(1)}
          <div className="qrow" data-juni="quarter">
            {QUARTERS.map(({ q, label, months }) => (
              <button key={q} type="button" className="q" aria-pressed={filters.q === q} onClick={() => change('quarter', { q })}>
                <b>{label}</b><span>{months}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={`group${locked(2) ? ' locked' : ''}`} inert={locked(2)}>
          <h2 data-juni="limits">Limits</h2>
          {cue(2)}
          <div className="trip-pick">
            <label><span>Travellers</span>
              <select className="select" disabled={noCity} value={filters.people} onChange={(e) => change('limits', { people: Number(e.target.value) })}>
                {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label><span>Nights</span>
              <select className="select" disabled={noCity} value={filters.nights} onChange={(e) => change('limits', { nights: Number(e.target.value) })}>
                {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <RangeSlider
            label={`Trip budget (${filters.people} ${filters.people === 1 ? 'person' : 'people'}, ${fmtNights(filters.nights)})`} unitLabel="dollars" valueText={noCity ? 'Pick a city' : bandText(filters.budget, budgetRange, usd)} anyActive={noCity || filters.budget === null}
            min={budgetRange[0]} max={budgetRange[1]} step={100} value={budgetValue} histogram={dist.budget} disabled={noCity} note={noCity ? 'Pick a home city to use this' : undefined}
            spoken={(v) => `${v} dollars`}
            onChange={(v) => { const [lo, hi] = v as [number, number]; change('limits', { budget: bandOrAny(lo, hi, budgetRange) }) }}
          />
          <RangeSlider
            label="Typical daytime high" unitLabel={units === 'metric' ? 'degrees Celsius' : 'degrees Fahrenheit'} spoken={(v) => spokenTemp(v, units)} valueText={tempText} anyActive={!filters.temp}
            min={tempRange[0]} max={tempRange[1]} value={filters.temp ?? tempRange} histogram={dist.temp}
            onChange={(v) => { const [lo, hi] = v as [number, number]; change('limits', { temp: bandOrAny(lo, hi, tempRange) }) }}
          />
          <div className="ctl">
            <div className="ctl-h"><span>Busiest crowds you accept</span><span className={`val${filters.crowd === null ? ' off' : ''}`}>{filters.crowd === null ? 'Any' : cap(CROWD_CHIPS[filters.crowd].label)}</span></div>
            <div className="fits" role="group" aria-label="Busiest crowd level you will accept">
              {CROWD_CHIPS.map((c) => <button key={c.label} type="button" className="fit" aria-pressed={filters.crowd === c.value} onClick={() => change('limits', { crowd: c.value })}>{c.label}</button>)}
            </div>
          </div>
          <RangeSlider
            label="Smoky days in the quarter" unitLabel="smoky days" valueText={bandText(filters.smoke, smokeRange)} anyActive={filters.smoke === null}
            min={smokeRange[0]} max={smokeRange[1]} value={filters.smoke ?? smokeRange} histogram={dist.smoke} spoken={(v) => `${v} smoky days`}
            onChange={(v) => { const [lo, hi] = v as [number, number]; change('limits', { smoke: bandOrAny(lo, hi, smokeRange) }) }}
          />
          <RangeSlider
            label="Wet days in the quarter" unitLabel="wet days" valueText={bandText(filters.rain, wetRange)} anyActive={filters.rain === null}
            min={wetRange[0]} max={wetRange[1]} value={filters.rain ?? wetRange} histogram={dist.wet} spoken={(v) => `${v} wet days`}
            onChange={(v) => { const [lo, hi] = v as [number, number]; change('limits', { rain: bandOrAny(lo, hi, wetRange) }) }}
          />
          <RangeSlider
            label="Travel time, door to trailhead" unitLabel="hours" valueText={noCity ? 'Pick a city' : bandText(filters.travel, travelRange, (h) => `${h} h`)} anyActive={noCity || filters.travel === null}
            min={travelRange[0]} max={travelRange[1]} value={filters.travel ?? travelRange} histogram={dist.travel} disabled={noCity} note={noCity ? 'Pick a home city to use this' : undefined}
            spoken={(v) => `${v} hours`}
            onChange={(v) => { const [lo, hi] = v as [number, number]; change('limits', { travel: bandOrAny(lo, hi, travelRange) }) }}
          />
          <div className="ctl-h"><span>Difficulty</span></div>
          <div className="fits" role="group" aria-label="Difficulty">
            {DIFFICULTIES.map((d: Difficulty) => (
              <button key={d} type="button" className="fit" aria-pressed={filters.diff.includes(d)} onClick={() => change('limits', { diff: filters.diff.includes(d) ? filters.diff.filter((x) => x !== d) : [...filters.diff, d] })}><i className={`dd d-${d}`} />{DIFFICULTY_LABEL[d]}</button>
            ))}
          </div>
        </section>

        {!started && (
          <button type="button" data-juni="go" className="go rail-go" onMouseEnter={() => setNearGo(true)} onFocus={() => setNearGo(true)} onClick={() => { update({ go: true }); closeFilters() }}>Show hikes <Icon name="arrow-right" /></button>
        )}
        {!started && (
          <div className="ghost" aria-hidden="true">
            <div className="ghost-cap">Ranked hikes appear here</div>
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="ghost-row"><i /><i /></div>)}
          </div>
        )}

        <div className="fs-foot m-only">
          <button type="button" className="go" onClick={() => { if (!started) update({ go: true }); closeFilters() }}>{started ? `Show ${fitting} hike${fitting === 1 ? '' : 's'}` : 'Show hikes'}</button>
        </div>
        </div>

        <section className="group rail-list" hidden={!started} aria-labelledby="sheet-title" inert={filtersSheet}>
          <div className="sheet-head" onPointerDown={(e) => onSheetPointer(e, 'down')} onPointerUp={(e) => onSheetPointer(e, 'up')} onPointerCancel={() => { dragY.current = null }}>
            <span className="sheet-grip m-only" aria-hidden="true" />
            <h2 id="sheet-title">Hikes that fit <span className="h2-n">{fitting} of {rows.length}</span></h2>
            <button type="button" className="icon-btn sheet-btn m-only" aria-expanded={sheet !== 'collapsed'} aria-controls="sheet-body" aria-label={sheetLabel} onClick={() => setSheet(sheetNext[sheet])}>
              <Icon name={sheet === 'expanded' ? 'chevron-down' : 'chevron-up'} />
            </button>
          </div>
          <div className="sheet-body" id="sheet-body">
          {fitting === 0 && (
            <div className="empty">
              <p><b>No hike fits all your limits.</b> {relax ? <>Allowing {relax.label} adds {relax.gain}.</> : 'The nearest misses are listed below.'}</p>
              {relax && <button type="button" className="allow" onClick={() => update(relax.patch)}>Allow it</button>}
            </div>
          )}
          {fitting === 0 && <h3 className="misses">Nearest misses</h3>}
          <a className="fit wide" href={`${import.meta.env.BASE_URL}flow/random/index.html`}><Icon name="shuffle" size={18} /> Not sure? Spin the wheel</a>
          <ol className="ranked" ref={listRef}>
            {listed.map(({ hike, result, out }) => (
              <li
                key={hike.id} data-id={hike.id} className={`${hoverId === hike.id ? 'hot' : ''}${filters.pick === hike.id ? ' sel' : ''}`}
                ref={(el) => { if (el) rowRefs.current.set(hike.id, el); else rowRefs.current.delete(hike.id) }}
                onMouseEnter={() => hover(hike.id, 'list')} onMouseLeave={() => hover(null, 'list')}
                onFocus={() => hover(hike.id, 'list')} onBlur={() => hover(null, 'list')}
              >
                <button type="button" aria-pressed={filters.pick === hike.id} onClick={() => pick(hike.id)}>
                  <span className="row-top">{hike.park_name}</span>
                  <span className="row-sub"><i className={`dd d-${hike.difficulty}`} /><span><span className="name">{hike.name}</span> · {DIFFICULTY_LABEL[hike.difficulty]} · {fmtLength(hike.length_mi, units)}</span></span>
                  <span className={`pct${out ? ' out' : ''}`}>{Math.round(result.match)}%{out && <small aria-hidden="true">past a limit</small>}<span className="sr-only"> match{out ? ', past a limit' : ''}</span></span>
                  <MatchNotes dealbreakers={result.dealbreakers} closedMonths={result.closedMonths} />
                </button>
              </li>
            ))}
          </ol>
          {short.length < rows.length && (
            <button type="button" className="linkbtn" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show only the best hikes' : `Show all ${rows.length} hikes`}
            </button>
          )}
          <button type="button" className="linkbtn" onClick={reset}>Reset filters</button>
          </div>
        </section>
      </aside>

      <main id="mapPane" tabIndex={-1} className={`${started ? '' : 'blurred'}${is3d ? ' v3d' : ''}`.trim()} inert={filtersSheet} aria-label="Map of hikes">
        {is3d ? (
          <Suspense fallback={<div className="v3d-scene" aria-busy="true" />}>
            <View3D points={points} hoverId={hoverId} pickedId={picked?.hike.id ?? null} onHover={(id) => hover(id, 'map')} onSelect={pick} />
            {shown && <Dashboard hikeName={shown.hike.name} matches={dashMatches} months={index.months.get(shown.hike.id) ?? []} quarter={filters.q} />}
          </Suspense>
        ) : (
          <Suspense fallback={<MapSkeleton />}>
            <MapBoundary>
              <UsMap points={points} home={cityByCode(filters.from)} initialView={initialView} highlightId={hoverId ?? picked?.hike.id ?? null} onSelect={pick} onHover={(id) => hover(id, 'map')} apiRef={apiRef} />
            </MapBoundary>
          </Suspense>
        )}
        {started && (
          <div className="map-top">
            <div id="count" className="pill"><b>{fitting}</b> <span>of {rows.length} hikes fit in {quarter.label}</span></div>
            <NextTip visible={filters.q > 0 && !hoverId} />
          </div>
        )}
        {started && shown && (!tileDismissed || Boolean(hoverId)) && (
          <HikeCard
            hike={shown.hike} quarterLabel={quarter.label} match={shown.result.match} result={shown.result} fits={!shown.out}
            rows={reasonRows(shown.result, shown.months, units)} onOpen={() => open(shown.hike.id)} units={units}
            selected={picked?.hike.id === shown.hike.id} onClose={closeTile}
          />
        )}
        {started && (
          <div id="legend" data-juni="legend" className="pill">
            <div className="lg-title">How to read the map</div>
            {(['easy', 'moderate', 'hard'] as const).map((d) => <div key={d}><Peak kind={d} /> {DIFFICULTY_LABEL[d]}</div>)}
          </div>
        )}
        <MapControls apiRef={apiRef} hidden={!started || is3d} resultPoints={() => rows.filter((r) => !r.out).map((r) => ({ lat: r.hike.trailhead.lat, lon: r.hike.trailhead.lon }))} />
      </main>
    </div>
  )
}
