// Hike page (When and How much): header, which quarter fits you, month by month, on the trail (elevation profile with time), what it costs.
// Lane 4 (docs/work/Old Plans/lane-4-hike-page-about.md) built the fit, month strip, timed profile and About; the design pass gave them the tokens and look.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useData } from '../../data/DataContext'
import { Icon } from '../../components/Icon'
import { costFor, quarterMonths, travelFor } from '../../data/loaders'
import type { Quarter } from '../../data/schema'
import { toLimits, tripOf } from '../../lib/filters'
import { QUARTERS } from '../../lib/quarters'
import { useFilters } from '../../lib/useFilters'
import { tripTotal } from '../../lib/tripBudget'
import { walkUrl } from '../../lib/walks'
import { bestQuarter, computeMatch, quarterValues } from '../../models/match'
import { headline } from '../../models/headline'
import { CITIES } from '../../lib/cities'
import { fmtTemp } from '../../lib/units'
import { flyOffered, tripCost, type TravelMode } from '../../models/cost'
import { SelectionProvider } from './selection'
import { FitSection } from './FitSection'
import { HikeFacts, HikeHeader } from './HikeHeader'
import { HikeNav } from './HikeNav'
import { SelectionBar } from './SelectionBar'
import { heroStats } from '../../models/heroStats'
import { TrailSection } from './TrailSection'
import { saveWalkReturn } from '../../lib/walkReturn'
import { useWalkReturn } from './useWalkReturn'
import { SimilarHikes } from './SimilarHikes'
import { CostSection } from './CostSection'

export default function Hike() {
  const { id } = useParams()
  // a new hike starts with a clean selection (month, checkpoint, start time)
  return <SelectionProvider key={id}><HikePage /></SelectionProvider>
}

function HikePage() {
  const { id } = useParams()
  const { index } = useData()
  const [filters, update] = useFilters()
  const hike = id ? index.hikeById.get(id) : undefined

  // start from the trip chosen on Explore (URL people, nights); set once, so What if changes survive opening a Similar hike
  const [travellers, setTravellers] = useState(filters.people)
  const [nights, setNights] = useState(filters.nights)
  const [modePick, setModePick] = useState<TravelMode | null>(null)
  // a new page: put keyboard and screen-reader focus on its title, so Tab starts at the top of this page and the change is announced
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [id])
  const { returning } = useWalkReturn(id)
  // opening another hike (a Similar hikes card) starts at the top. The page scrolls inside .hikepage, not the window.
  // Coming back from a 3D walk keeps its own saved position instead (useWalkReturn).
  useEffect(() => {
    if (returning) return
    document.querySelector('.hikepage')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const backTo = { pathname: '/', search: `?${new URLSearchParams(window.location.hash.split('?')[1] ?? '').toString()}` }
  const limits = toLimits(filters)
  const travel = hike ? travelFor(index, hike.id, filters.from) : null
  const selectedRow = hike && filters.from ? costFor(index, hike.id, filters.from, filters.q) : null
  // a picked Fly falls back to the default when fly is not offered for this hike, city and quarter
  const mode: TravelMode = (modePick === 'drive' || (modePick === 'fly' && flyOffered(travel, selectedRow)) ? modePick : null) ?? travel?.default_mode ?? 'fly'

  const matches = useMemo(
    () => (hike ? QUARTERS.map(({ q }) => computeMatch(quarterMonths(index, hike.id, q), travel, limits, limits.budget === null ? null : tripTotal(index, hike.id, filters.from, q, tripOf(filters)))) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hike, index, travel, filters.temp, filters.crowd, filters.smoke, filters.rain, filters.travel, filters.budget, filters.from],
  )
  const costs = useMemo(
    () => QUARTERS.map(({ q }) => {
      const row = hike && filters.from ? costFor(index, hike.id, filters.from, q) : null
      return row ? tripCost(row, { travellers, nights, mode }) : null
    }),
    [hike, index, filters.from, travellers, nights, mode],
  )

  const byQuarter = useMemo(() => (hike ? QUARTERS.map(({ q }) => quarterMonths(index, hike.id, q)) : []), [hike, index])

  if (!hike) {
    return (
      <main className="page">
        <Link to={backTo} className="back"><Icon name="arrow-left" />Back to map</Link>
        <h1>We could not find that hike</h1>
      </main>
    )
  }

  const closedQuarters = matches.map((m) => m.closedMonths.length > 0)
  const best = (bestQuarter(matches.map((m) => m.match), costs.map((c) => c?.total ?? null), matches.map((m) => m.closedMonths.length)) + 1) as Quarter
  const sel = QUARTERS[filters.q - 1]
  const bestValues = quarterValues(byQuarter[best - 1])
  const tempUnits = filters.tempUnits ?? filters.units
  const answer = headline({
    matches: matches.map((m) => m.match),
    costs: costs.map((c) => c?.total ?? null),
    best,
    closed: closedQuarters,
    anyLimit: Object.values(limits).some((v) => v !== null),
    high: bestValues.temp == null ? null : fmtTemp(bestValues.temp, tempUnits),
    smoky: bestValues.smoky,
    city: CITIES.find((c) => c.code === filters.from)?.name ?? null,
  })
  const walkHref = walkUrl(hike, sel.season, { back: window.location.hash, backname: hike.name, units: filters.units })

  const stats = heroStats({ matches: matches.map((m) => m.match), costs: costs.map((c) => c?.total ?? null), best, closed: closedQuarters, anyLimit: Object.values(limits).some((v) => v !== null) })
  const startWalk = () => saveWalkReturn(window.sessionStorage, hike.id, document.querySelector('.hikepage')?.scrollTop ?? window.scrollY)

  return (
    <main className="hikepage">
      <div className="hp-wrap hp-navwrap"><HikeNav backTo={backTo} /></div>

      <HikeHeader
        hike={hike}
        headline={answer}
        units={filters.units}
        walkHref={walkHref}
        seasonLabel={sel.season}
        titleRef={title}
        onWalkStart={startWalk}
        best={best}
        {...stats}
      />

      <div className="hp-facts-wrap"><HikeFacts hike={hike} units={filters.units} /></div>

      <div className="hp-wrap">
        <SelectionBar hike={hike} quarterMonths={byQuarter} />

        <div className="hp-sec" id="when">
          <div className="hp-sec-label"><span>1</span><span aria-hidden="true">|</span><span>WHEN TO GO</span></div>
          <FitSection matches={matches} best={best} months={byQuarter[filters.q - 1]} filters={filters} onQuarter={(q) => update({ q })} hike={hike} year={byQuarter.flat()} costs={costs.map((c) => c?.total ?? null)} />
        </div>

        <div className="hp-sec" id="trail">
          <p className="hp-sec-label"><span>2</span><span aria-hidden="true">|</span><span>YOUR ROUTE</span></p>
          <TrailSection hike={hike} quarterMonths={byQuarter} q={filters.q} units={filters.units} />
        </div>

        <div className="hp-sec" id="cost">
          <p className="hp-sec-label"><span>3</span><span aria-hidden="true">|</span><span>TRIP COST</span></p>
          <CostSection hikeId={hike.id} filters={filters} update={update} travel={travel} costs={costs} travellers={travellers} nights={nights} mode={mode} onTravellers={setTravellers} onNights={setNights} onMode={setModePick} />
        </div>

        <div className="hp-sec" id="similar">
          <SimilarHikes hike={hike} />
        </div>
      </div>

    </main>
  )
}
