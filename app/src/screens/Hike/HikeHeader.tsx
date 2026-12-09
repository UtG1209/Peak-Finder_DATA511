// Hike page top (design v6, docs/design/hike-page/canvas-v6): the hero is one scene. A large photo on the right is the doorway to the 3D walk (it plays
// the loop clip when the hike has one), the name, answer sentence and three ruled numbers sit on the quiet side. The hero holds for a short scroll (see
// useScrollProgress), then the page carries on with HikeFacts (four specs, gear, the permit). A hike without a walk is a plain still photo: no link,
// no badge, no tag. Look: hero.css.
import { useMemo, useRef, type KeyboardEvent, type Ref } from 'react'
import { line, scaleLinear } from 'd3'
import type { Hike, Quarter } from '../../data/schema'
import { GearList } from '../../components/GearList'
import { Icon } from '../../components/Icon'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'
import { usd } from '../../lib/money'
import { QUARTERS } from '../../lib/quarters'
import { durationLabel, trailCurve } from '../../lib/trail'
import { fmtElev, fmtLength, type Units } from '../../lib/units'
import { finishTime, timeline } from '../../models/checkpoints'
import { HeroClip } from './HeroClip'
import { photoUrl, walkClick } from './heroLinks'
import { useJuni } from '../../lib/useJuni'
import { Viewfinder } from './Viewfinder'
import { useProfile } from './useProfile'
import { useScrollProgress } from './useScrollProgress'
import './hero.css'

/** How far the hero holds, in px of scroll. Matches --hero-hold in tokens.css. */
const HOLD_PX = 40

interface Props {
  hike: Hike
  /** The answer sentence (models/headline.ts): the first thing under the name. */
  headline: string
  units: Units
  /** The 3D walk link for the chosen quarter's season, or null when the hike has no walk. */
  walkHref: string | null
  seasonLabel: string
  onWalkStart?: () => void
  /** The h1: Hike.tsx moves focus here when the page opens. */
  titleRef?: Ref<HTMLHeadingElement>
  /** Best quarter (tie-broken by cost). The stat tiles show only when it is given. */
  best?: Quarter
  /** Its rounded match, or null when no limit is set: the tile then reads "No limits set". */
  bestMatch?: number | null
  /** The line under the match, e.g. "Q1 and Q2 also 100%". */
  tieNote?: string | null
  /** Typical trip for the best quarter, or null with no home city. */
  trip?: { total: number; note: string } | null
}

const GLYPH_W = 160
const GLYPH_H = 48

/** Sources sit in `title` (mouse) and show as a card on keyboard focus; Esc leaves it (a source is one hover or one focus away). */
const escBlur = (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Escape') e.currentTarget.blur() }

export function HikeHeader({ hike, headline, walkHref, seasonLabel, titleRef, onWalkStart, best, bestMatch = null, tieNote = null, trip = null }: Props) {
  const root = useRef<HTMLElement>(null)
  useScrollProgress(root, HOLD_PX)
  const profile = useProfile(hike.id)
  const bq = best ? QUARTERS[best - 1] : null
  const stops = profile?.checkpoints.length ?? 0
  const label = `${hike.name}, ${hike.park_name}`
  const hasWalk = walkHref != null

  // Juni (desktop only) stands on the ground at the foot of the hero, on the quiet side right of the stat tiles, and points up at the tag. She walks in from
  // the right, says hike.intro, points again every 20 to 40 s (3 times at most; the tag's pulse pauses meanwhile), and introduces each section once as it
  // scrolls into view. One line per 8 s at most; nothing after Mute.
  useJuni((g) => {
    if (!hasWalk || window.matchMedia('(max-width: 859px)').matches) return // on a phone the hero text fills the width: no room for her
    const stage = root.current?.querySelector('.stage')
    if (!stage) return
    const spot = (fromRight = false) => ({
      get isConnected() { return stage.isConnected },
      getBoundingClientRect() {
        const r = stage.getBoundingClientRect(), t = stage.querySelector('.hero-stats')?.getBoundingClientRect()
        const x = fromRight ? window.innerWidth - 110 : Math.min((t?.right ?? r.left + 600) + 8, window.innerWidth - 200)
        return new DOMRect(x, r.bottom - 40, 1, 32) // her feet on the foot of the hero (just above its bottom edge)
      },
    }) as unknown as Element
    const tag = () => document.querySelector('.tag')
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)) }
    let last = 0, n = 0, away = false
    const stillMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const sayPointing = (id: string) => {
      if (g.isMuted()) return
      last = Date.now()
      const el = tag()
      el?.classList.add('juni-pointing')
      g.pose('point-up')
      g.say(id)
      later(() => el?.classList.remove('juni-pointing'), 4500)
    }
    g.stand({ anchor: spot(true), side: 'near-right', pose: 'idle', enter: 'pop', once: true })
    g.moveTo(spot(), { side: 'near-right', pose: 'point-up', bubble: 'right' }) // the bubble goes beside her head, over the photo, not over the text
    later(() => sayPointing('hike.intro'), stillMotion ? 300 : 1800)
    const nextPoint = () => later(() => {
      if (!document.hidden && !away && Date.now() - last > 8000) sayPointing('hike.point')
      if (++n < 3) nextPoint()
    }, 20000 + Math.random() * 20000)
    nextPoint()

    // section teasers: each section once, in view order, one line per 8 s
    const seen = new Set<string>(), visible = new Set<string>()
    const sections = [['when', 'hike.when'], ['trail', 'hike.route'], ['cost', 'hike.cost'], ['similar', 'hike.similar']] as const
    const labelOf = (id: string) => document.querySelector(`#${id} .hp-sec-label`)
    let retry = 0
    const teach = () => {
      clearTimeout(retry)
      if (g.isMuted() || document.hidden) return
      const next = sections.find(([id]) => visible.has(id) && !seen.has(id))
      if (!next) return
      const wait = 8000 - (Date.now() - last)
      if (wait > 0) { retry = window.setTimeout(teach, wait); return }
      const label = labelOf(next[0])
      if (!label) return
      // she stands on the section's ruled line, 60% along it (clear of the selection bar's chips and the section's own text)
      const onRule = { get isConnected() { return label.isConnected }, getBoundingClientRect() { const r = label.getBoundingClientRect(); return new DOMRect(r.left + r.width * 0.6, r.bottom - 4, 1, 32) } } as unknown as Element
      seen.add(next[0]); last = Date.now(); away = true
      g.stand({ anchor: onRule, side: 'near-right', pose: 'point-l', enter: 'walk', say: next[1], once: true })
      later(() => { if (away) g.hide() }, 7000) // she does not follow the reader down the page
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target.closest('.hp-sec') as HTMLElement | null)?.id
        if (id) if (e.isIntersecting) visible.add(id); else visible.delete(id)
      }
      teach()
    }, { rootMargin: '-130px 0px -45% 0px' }) // clear of the sticky selection bar
    sections.forEach(([id]) => { const l = labelOf(id); if (l) io.observe(l) })
    // back at the top of the page she is back on the hero's ground
    const heroIo = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && away) { away = false; g.moveTo(spot(), { side: 'near-right', pose: 'point-up', bubble: 'right' }) }
    }, { threshold: 0.6 })
    heroIo.observe(stage)
    return () => { timers.forEach(clearTimeout); clearTimeout(retry); io.disconnect(); heroIo.disconnect(); tag()?.classList.remove('juni-pointing'); g.hide() }
  }, [hike.id, hasWalk])

  return (
    <header ref={root} className="hp-head hero hero-pin">
      <div className="stage">
        {walkHref ? (
          <HeroClip hikeId={hike.id} poster={photoUrl(hike)} label={label} href={walkHref} className="shot" onClick={walkClick(onWalkStart, hike.id)}>
            <Viewfinder>
              <span className="tag" data-juni="walk-tag">
                <b>Walk this trail in 3D</b>
                Real terrain{stops > 1 ? `, C0 to C${stops - 1}` : ''}, {seasonLabel} view
                <span className="go">Open the walk <Icon name="arrow-right" size={16} /></span>
              </span>
            </Viewfinder>
          </HeroClip>
        ) : (
          <div className="shot"><img src={photoUrl(hike)} alt={label} /></div>
        )}
        <div className="copy">
          {/* the trail name stays the h1 (focus on arrival, screen readers) in the small label style; the park name is the big display line */}
          <div className="eyebrow">
            <div className="hero-where"><h1 ref={titleRef} tabIndex={-1}>{hike.name}</h1><span>, {hike.state}</span></div>
            <span className="hero-diff"><Icon name="peak" size={14} className={`peak-${hike.difficulty}`} />{DIFFICULTY_LABEL[hike.difficulty]}</span>
          </div>
          <p className="hero-park">{hike.park_name}</p>
          <p className="desc">{hike.description}</p>
          <p className="headline" aria-live="polite">{headline}</p>
          {bq && (
            <dl className="hero-stats">
              <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="The quarter with the highest match to your limits; a tie goes to the cheaper quarter">
                <dt>Best quarter</dt>
                <dd className={bestMatch == null && !trip ? 'num num-word' : 'num'}>{bestMatch == null && !trip ? 'Any quarter' : bq.label}</dd>
                <dd className="cap">{bestMatch == null && !trip ? 'No limits set, no home city' : `${bq.months}, ${bq.season}`}</dd>
              </div>
              <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Match % of the best quarter: typical values from past years against your limits">
                <dt>Fits your limits</dt>
                <dd className={bestMatch == null || bestMatch >= 100 ? 'num num-word' : 'num'}>{bestMatch == null ? 'No limits set' : bestMatch >= 100 ? 'All met' : `${bestMatch}%`}</dd>
                {tieNote && <dd className="cap">{tieNote}</dd>}
              </div>
              <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Typical trip cost for the best quarter, from past data (DOT fares, GSA lodging and meals, EIA gas, NPS fees). Not a price quote.">
                <dt>Typical trip</dt>
                <dd className={trip ? 'num' : 'num num-word'}>{trip ? usd(trip.total) : 'No home city'}</dd>
                <dd className="cap">{trip ? trip.note : 'Pick one on the map to see costs'}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>
    </header>
  )
}

/** Under the hero: the four NPS specs with the route shape, gear, permit and closure notes, and the one primary button. */
export function HikeFacts({ hike, units }: Pick<Props, 'hike' | 'units'>) {
  const profile = useProfile(hike.id)
  const roundTrip = hike.route_type === 'out-and-back'
  const route = useMemo(() => {
    if (!profile || profile.points.length < 2) return null
    const pts = trailCurve(profile, roundTrip)
    const x = scaleLinear().domain([0, pts[pts.length - 1].walkedM]).range([2, GLYPH_W - 2])
    const ys = pts.map((d) => d.elevM)
    const y = scaleLinear().domain([Math.min(...ys), Math.max(...ys)]).range([GLYPH_H - 4, 4])
    const d = line<(typeof pts)[number]>().x((d) => x(d.walkedM)).y((d) => y(d.elevM))(pts)
    const minutes = profile.checkpoints.length >= 2 ? finishTime(timeline(profile, 0, roundTrip)) : null
    return { d, minutes }
  }, [profile, roundTrip])
  const lengthWord = hike.length_type === 'one-way' ? 'One way' : hike.length_type === 'loop' ? 'Loop' : 'Round trip'

  return (
    <div className="facts-band">
      <div className="facts-main">
      <dl className="facts">
        <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Length from the National Park Service page, not the length measured from the map">
          <dt>{lengthWord}</dt><dd className="num">{fmtLength(hike.length_mi, units)}</dd>
        </div>
        <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Total climbing, from the National Park Service"><dt>Gain</dt><dd className="num">{fmtElev(hike.gain_ft, units)}</dd></div>
        <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Highest point of the route, from the National Park Service"><dt>Summit elevation</dt><dd className="num">{fmtElev(hike.max_elev_ft, units)}</dd></div>
        {route?.minutes != null && (
          <div className="srcfocus" tabIndex={0} onKeyDown={escBlur} title="Typical moving time at an average pace (Tobler's hiking function), scaled to the NPS length, with 10 minutes at each stop">
            <dt>Typical pace</dt><dd className="num">{durationLabel(route.minutes)}</dd>
          </div>
        )}
      </dl>
        {route?.d && (
          <svg className="hero-route" viewBox={`0 0 ${GLYPH_W} ${GLYPH_H}`} width={GLYPH_W} height={GLYPH_H} role="img"
            aria-label={`Route shape: elevation along the trail${roundTrip ? ', there and back the same way' : ''}`}>
            <path d={route.d} />
          </svg>
        )}
      </div>
      <div className="band2">
        <GearList gear={hike.gear} />
        {(hike.permit_note || hike.closure_note) && (
          <div className="hero-notes">
            {hike.permit_note && <p className="hz"><Icon name="alert" size={18} /><span><b>Permit.</b> {hike.permit_note}</span></p>}
            {hike.closure_note && <p className="hz"><Icon name="alert" size={18} /><span><b>Closure.</b> {hike.closure_note}</span></p>}
          </div>
        )}
      </div>
    </div>
  )
}
