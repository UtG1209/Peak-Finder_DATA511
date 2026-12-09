// "Similar hikes": up to three twin cards (models/twins.ts), photo first, one line on why each is similar (or 'closest overall'), each linking to that hike's page.
import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useData } from '../../data/DataContext'
import type { Hike } from '../../data/schema'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'
import { fmtElev, fmtLength, fmtTemp, type Units } from '../../lib/units'
import { useFilters } from '../../lib/useFilters'
import { findTwins, meanHigh, type Twin, type TwinFactor } from '../../models/twins'

const PHRASE: Record<TwinFactor, (a: Hike, b: Hike, u: Units, high: [number, number]) => string> = {
  length: (a, b, u) => `similar length (${fmtLength(a.length_mi, u)} and ${fmtLength(b.length_mi, u)})`,
  gain: (a, b, u) => `similar climb (${fmtElev(a.gain_ft, u)} and ${fmtElev(b.gain_ft, u)})`,
  top: (a, b, u) => `similar high point (${fmtElev(a.max_elev_ft, u)} and ${fmtElev(b.max_elev_ft, u)})`,
  climate: (_a, _b, u, h) => `similar yearly average high (${fmtTemp(h[0], u)} and ${fmtTemp(h[1], u)})`,
}
/** Names a factor only when the model found the gap under half a standard deviation; otherwise says "closest overall". */
const whyLine = (a: Hike, b: Hike, t: Twin, u: Units, high: [number, number]) =>
  t.why.length === 0 ? 'Closest overall, no single factor stands out.' : `${t.why.map((f) => PHRASE[f](a, b, u, high)).join(' and ')}.`.replace(/^./, (c) => c.toUpperCase())

export function SimilarHikes({ hike }: { hike: Hike }) {
  const { data, index } = useData()
  const [filters] = useFilters()
  const { search } = useLocation()
  const twins = useMemo(() => findTwins(hike.id, data.hikes, index.months), [hike.id, data.hikes, index.months])
  const noMonths = !index.months.get(hike.id)?.some((m) => m.tmax_p50 != null)

  return (
    <section aria-labelledby="similar-h" className="similarsec">
      <h2 id="similar-h">Similar hikes</h2>
      {twins.length === 0 ? (
        <p className="fine">No close match: no other hike is near this one in length, climb, difficulty and climate.</p>
      ) : (
        <>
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
                      <span className="twin-why">{whyLine(hike, other, t, filters.units, [meanHigh(index.months.get(hike.id)) ?? 0, meanHigh(index.months.get(t.id)) ?? 0])}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className="fine">Matched on length, climb, high point and typical highs in each month (about a third of the weight), among hikes of the same or next difficulty and within twice the length and climb. Hikes with no close match are left out, so you may see fewer than three{noMonths ? '. This hike has no monthly temperatures, so temperature was left out for it' : ''}. Typical, from past years.</p>
        </>
      )}
    </section>
  )
}
