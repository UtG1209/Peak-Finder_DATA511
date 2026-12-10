// "Similar hikes": three twin cards (models/twins.ts), photo first, one line on why each is similar, each linking to that hike's page.
import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useData } from '../../data/DataContext'
import type { Hike } from '../../data/schema'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'
import { fmtElev, fmtLength } from '../../lib/units'
import { useFilters } from '../../lib/useFilters'
import { findTwins, roundTripMi, type Twin, type TwinFactor } from '../../models/twins'

// "Similar" only when the two values are within 1.5x of each other; otherwise it is honestly "closest on" (the twins are the nearest hikes, not always close).
const word = (x: number, y: number) => (Math.max(x, y) / Math.max(Math.min(x, y), 1e-9) <= 1.5 ? 'similar' : 'closest on')
const PHRASE: Record<TwinFactor, (a: Hike, b: Hike, u: 'us' | 'metric') => string> = {
  length: (a, b, u) => {
    const x = roundTripMi(a), y = roundTripMi(b)
    const note = a.length_type === 'one-way' || b.length_type === 'one-way' ? ' round trip' : '' // the page shows the one-way figure, so say which this is
    return `${word(x, y)} length (${fmtLength(y, u)} and ${fmtLength(x, u)}${note})`
  },
  gain: (a, b, u) => `${word(a.gain_ft, b.gain_ft)} climb (${fmtElev(b.gain_ft, u)} and ${fmtElev(a.gain_ft, u)})`,
  top: (a, b, u) => `${word(a.max_elev_ft, b.max_elev_ft)} high point (${fmtElev(b.max_elev_ft, u)} and ${fmtElev(a.max_elev_ft, u)})`,
  climate: () => 'a similar pattern of typical temperatures through the year',
}
const whyLine = (a: Hike, b: Hike, t: Twin, u: 'us' | 'metric') => `${PHRASE[t.why[0]](a, b, u)} and ${PHRASE[t.why[1]](a, b, u)}.`.replace(/^./, (c) => c.toUpperCase())

export function SimilarHikes({ hike }: { hike: Hike }) {
  const { data, index } = useData()
  const [filters] = useFilters()
  const { search } = useLocation()
  const twins = useMemo(() => findTwins(hike.id, data.hikes, index.months), [hike.id, data.hikes, index.months])

  return (
    <section aria-labelledby="similar-h" className="similarsec">
      <h2 id="similar-h" className="hp-sec-label"><span>4</span><span aria-hidden="true">|</span><span>SIMILAR HIKES</span></h2>
      {twins.length === 0 ? (
        <p className="fine">No similar hikes to show yet.</p>
      ) : (
        <ul className="twins">
          {twins.map((t) => {
            const other = index.hikeById.get(t.id)!
            return (
              <li key={t.id}>
                <Link to={{ pathname: `/hike/${t.id}`, search }} className="twin" onClick={() => window.scrollTo(0, 0)}>
                  <img src={`${import.meta.env.BASE_URL}${other.photo.file}`} alt="" loading="lazy" />
                  <span className="twin-body">
                    <b className="twin-name">{other.name}</b>
                    <span className="twin-sub">{other.park_name} · {DIFFICULTY_LABEL[other.difficulty]}{other.park_code !== hike.park_code ? '' : ' · same park'}</span>
                    <span className="twin-why">{whyLine(hike, other, t, filters.units)}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
