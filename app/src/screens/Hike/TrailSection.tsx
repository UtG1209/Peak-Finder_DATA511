// "On the trail" (CLAUDE.md section 2, v2 design in docs/design/hike-page/canvas-v2/Main.dc.html). The answer first ("Back at
// 12:44 pm, long before dark", or an amber chip with the latest start that ends in daylight), then the start time, the elevation
// profile with checkpoint clock times up and back, a time scrubber and the daylight band; beside it the stop card with Back /
// Forward. The checkpoint in focus is shared with the other blocks via useSelection().
// All timing comes from models/checkpoints.ts (Tobler's hiking function); this file is state and layout.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { loadProfile } from '../../data/loaders'
import type { Hike, HikeMonth, Profile, Quarter } from '../../data/schema'
import { DaylightBand } from '../../components/charts/DaylightBand'
import { ElevationProfile } from '../../components/charts/ElevationProfile'
import { Icon } from '../../components/Icon'
import { StatusIcon } from '../../components/StatusIcon'
import { MONTH_NAMES, QUARTERS } from '../../lib/quarters'
import { checkpointLabel, daylightVerdict, durationLabel, latestStart, trailCurve, trailHeadline, turnaroundEvent } from '../../lib/trail'
import { fmtDist, fmtElev, fmtSpeed, speedFromKmh, speedToKmh, speedUnit, type Units } from '../../lib/units'
import { defaultStartMin, eventIndexAt, FLAT_KMH, finishTime, formatClock, parseClock, positionAt, SPEED_RANGE_KMH, speedFactorFor, stepTime, timeAtWalked, timeline } from '../../models/checkpoints'
import { useSelection } from './selectionContext'
import './trail.css'

type StopCredit = { author: string; license: string; license_url: string; page: string }

interface Props {
  hike: Hike
  /** The three months of each quarter, index 0 = Q1. The middle month gives sunrise and sunset. */
  quarterMonths: HikeMonth[][]
  q: Quarter
  units: Units
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const toInput = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.round(min) % 60).padStart(2, '0')}`
const FULL_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** A full play of the hike, start to finish, takes this long; a shorter stretch takes its share. */
const PLAY_MS = 6000

type Loaded = { id: string; attempt: number; profile: Profile | null; error: string | null }

export function TrailSection({ hike, quarterMonths, q, units }: Props) {
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  useEffect(() => {
    let live = true
    loadProfile(hike.id).then(
      (profile) => live && setLoaded({ id: hike.id, attempt, profile, error: null }),
      (e: unknown) => live && setLoaded({ id: hike.id, attempt, profile: null, error: e instanceof Error ? e.message : 'Unknown error' }),
    )
    return () => { live = false }
  }, [hike.id, attempt])
  const ready = loaded && loaded.id === hike.id && loaded.attempt === attempt ? loaded : null

  return (
    <section aria-labelledby="trail-h" className="trailsec">
      {!ready && (
        <>
          <div className="tr-sh"><h2 id="trail-h">On the trail</h2></div>
          <div className="skeleton-block" aria-busy="true" role="status"><span className="sr-only">Loading the elevation profile…</span></div>
        </>
      )}
      {ready?.error && (
        <>
          <div className="tr-sh"><h2 id="trail-h">On the trail</h2></div>
          <p className="empty-cost" role="alert">
            We could not load the elevation profile. {ready.error} <button type="button" className="linkbtn" onClick={() => setAttempt((a) => a + 1)}>Retry</button>
          </p>
        </>
      )}
      {ready?.profile && <Trail key={hike.id} hike={hike} profile={ready.profile} quarterMonths={quarterMonths} q={q} units={units} />}
    </section>
  )
}

function Trail({ hike, profile, quarterMonths, q, units }: Props & { profile: Profile }) {
  const roundTrip = hike.route_type === 'out-and-back'
  const mid = quarterMonths[q - 1][1] // the quarter's middle month: its sunrise and sunset stand for the quarter
  const drag = useRef<{ x: number; t: number; moved: boolean } | null>(null)
  const defaultStart = defaultStartMin(mid.sunrise)
  const selection = useSelection()

  const { startOverride, setStartOverride, speedKmh, setSpeedKmh } = selection
  const speedFactor = speedFactorFor(speedKmh)
  // the box holds what the person is typing; the model only gets a value inside the allowed range
  const [speedText, setSpeedText] = useState('')
  const [typing, setTyping] = useState(false)
  const shownSpeed = typing ? speedText : (speedFromKmh(speedKmh ?? FLAT_KMH, units)).toFixed(1)
  const speedLo = speedFromKmh(SPEED_RANGE_KMH[0], units)
  const speedHi = speedFromKmh(SPEED_RANGE_KMH[1], units)
  const start = startOverride ?? defaultStart
  const [elapsed, setElapsed] = useState(0) // minutes since the start: stays put when the start time or quarter changes
  const [syncedCp, setSyncedCp] = useState<string>('')
  const [photoFailed, setPhotoFailed] = useState<string | null>(null)
  const [stopCredits, setStopCredits] = useState<Record<string, StopCredit>>({}) // credits of the stop photos kept outside the walks
  useEffect(() => {
    if (!profile.checkpoints.some((c) => c.photo?.startsWith('stop-photos/'))) return
    fetch(`${import.meta.env.BASE_URL}stop-photos/credits.json`).then((r) => r.json()).then(setStopCredits).catch(() => setStopCredits({}))
  }, [profile])
  const anim = useRef<number | null>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => () => { if (anim.current !== null) cancelAnimationFrame(anim.current) }, [])

  const hasCheckpoints = profile.checkpoints.length >= 2 && profile.points.length >= 2
  const tl = useMemo(() => (hasCheckpoints ? timeline(profile, start, roundTrip, speedFactor) : null), [profile, start, roundTrip, hasCheckpoints, speedFactor])
  const typicalMinutes = useMemo(() => {
    if (!hasCheckpoints) return null
    const base = timeline(profile, start, roundTrip)
    return finishTime(base) - start
  }, [profile, start, roundTrip, hasCheckpoints])
  const curve = useMemo(() => trailCurve(profile, roundTrip), [profile, roundTrip])
  if (!tl) {
    return (
      <>
        <div className="tr-sh"><h2 id="trail-h">On the trail</h2></div>
        <p className="empty-cost">This hike has no checkpoints yet, so there is no timed profile.</p>
      </>
    )
  }

  const duration = finishTime(tl) - start
  const eventAtElapsed = (el: number) => tl[Math.max(0, eventIndexAt(tl, start + clamp(el, 0, duration)))]
  const cpIndexAtElapsed = (el: number) => {
    const id = eventAtElapsed(el).checkpoint.id
    return profile.checkpoints.findIndex((c) => c.id === id)
  }
  const selKey = (i: number | null, dir: string) => `${i}-${dir}`
  // another block picked a checkpoint: jump there (its time going up), unless we are already at it
  if (selKey(selection.checkpoint, selection.checkpointDir) !== syncedCp) {
    setSyncedCp(selKey(selection.checkpoint, selection.checkpointDir))
    const cp = selection.checkpoint === null ? null : profile.checkpoints[selection.checkpoint]
    const e = cp && (tl.find((ev) => ev.checkpoint.id === cp.id && ev.dir === selection.checkpointDir) ?? tl.find((ev) => ev.checkpoint.id === cp.id))
    const cur = eventAtElapsed(elapsed)
    if (e && !(cur.checkpoint.id === e.checkpoint.id && cur.dir === e.dir)) setElapsed(e.time - start)
  }
  const moveTo = (el: number) => {
    setElapsed(el)
    const i = cpIndexAtElapsed(el)
    const dir = eventAtElapsed(el).dir
    setSyncedCp(selKey(i, dir))
    // always set (React skips an unchanged value): the play animation calls this from an older render, whose selection.checkpoint is stale
    selection.setCheckpoint(i, dir)
  }
  const stopPlay = () => {
    if (anim.current !== null) cancelAnimationFrame(anim.current)
    anim.current = null
    setPlaying(false)
  }
  // any move by the person stops the play animation
  const go = (el: number) => {
    stopPlay()
    moveTo(el)
  }
  const playTo = (target: number) => {
    stopPlay()
    const from = clamp(elapsed, 0, duration)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      moveTo(target)
      return
    }
    const ms = Math.max(600, (PLAY_MS * Math.abs(target - from)) / duration)
    const t0 = performance.now()
    const frame = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      moveTo(from + (target - from) * k)
      if (k < 1) {
        anim.current = requestAnimationFrame(frame)
      } else {
        anim.current = null
        setPlaying(false)
      }
    }
    setPlaying(true)
    anim.current = requestAnimationFrame(frame)
  }

  const el = clamp(elapsed, 0, duration)
  const t = start + el
  const pos = positionAt(tl, t)
  const verdict = daylightVerdict(tl, mid.sunrise, mid.sunset)
  const turn = turnaroundEvent(tl)
  const idx = eventIndexAt(tl, t)
  const here = idx >= 0 ? tl[idx] : tl[0]
  const hereIdx = profile.checkpoints.findIndex((c) => c.id === here.checkpoint.id)
  const atStop = t <= here.time + here.stopMin + 1e-6
  const sel = QUARTERS[q - 1]
  const monthWord = FULL_MONTH[mid.month - 1]
  const step = (dir: 1 | -1) => go(stepTime(tl, t, dir) - start)
  const finished = t >= finishTime(tl) - 1e-6
  const where = finished ? 'Finished' : pos.dir === 'down' ? 'Coming back' : t <= tl[0].time ? 'At the start' : 'Going up'
  const scale = profile.nps_length_m / profile.osm_length_m
  const fromTrailheadM = pos.dist * scale
  // "summit" only when the far end really is the top: canyon floors and chalets are turnarounds
  const farIsTop = profile.points[profile.points.length - 1][1] >= Math.max(...profile.points.map((p) => p[1])) - 15
  const summitWord = !roundTrip ? 'the end of the route' : farIsTop ? 'the summit' : 'the turnaround'
  const lastCp = profile.checkpoints.length - 1

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1) }
    else if (e.key === 'Home') { e.preventDefault(); go(0) }
    else if (e.key === 'End') { e.preventDefault(); go(duration) }
  }
  const onSliderKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); go(clamp(el + (e.key === 'PageUp' ? 10 : -10), 0, duration)) }
  }

  // Only show a stop-specific Commons photo; a missing stop photo is stated explicitly below.
  const stopPhoto = here.checkpoint.photo && photoFailed !== here.checkpoint.photo ? here.checkpoint.photo : null
  const stopCredit = stopPhoto?.startsWith('stop-photos/') ? stopCredits[stopPhoto.split('/').pop()!.replace('.jpg', '')] : undefined

  return (
    <>
      <div className="tr-sh trail-verdict" aria-live="polite">
        <h2 id="trail-h">{trailHeadline(verdict, roundTrip, formatClock)}</h2>
        <p className="tr-ans">
          Start {formatClock(start)}{startOverride === null ? ', an hour after sunrise' : ''} in {monthWord} ({sel.label}'s middle month). Reach {summitWord} at about {formatClock(turn.time)}
          {verdict.finishesAfterSunset
            ? <> and finish {durationLabel(-verdict.marginMin)} after the {formatClock(verdict.sunsetMin)} sunset.</>
            : <> and finish {durationLabel(verdict.marginMin)} before sunset ({formatClock(verdict.sunsetMin)}, typical for past years).</>}
          {' '}{durationLabel(duration)} including stops{speedKmh === null ? '' : `, at your ${fmtSpeed(speedKmh, units)} pace`}.
        </p>
        {verdict.finishesAfterSunset
          ? <p className="tr-hz"><StatusIcon status="warn" size={20} /><span><b>After dark:</b> you would finish at {formatClock(verdict.finishMin)}, {durationLabel(-verdict.marginMin)} after sunset. Start by {formatClock(latestStart(verdict))} to be back in daylight, or carry a headlamp.</span></p>
          : <p className="sr-only">Before dark: about {durationLabel(verdict.marginMin)} to spare.</p>}
        {verdict.startsBeforeSunrise && <p className="tr-hz"><StatusIcon status="warn" size={20} /><span><b>Starts before sunrise</b> ({formatClock(verdict.sunriseMin)}): you would be walking in the dark at first.</span></p>}
      </div>

      <div className="tr-grid">
        <div className="tr-card">
          <div className="tr-controls">
            <label className="starttime"><span>Start time</span>
              <input
                type="time" step={300} value={toInput(start)} className="dragtime" title="Drag left or right, or scroll, to move the start time"
                onChange={(e) => e.target.value && setStartOverride(parseClock(e.target.value))}
                onPointerDown={(e) => { drag.current = { x: e.clientX, t: start, moved: false } }}
                onPointerMove={(e) => {
                  const d = drag.current
                  if (!d || !(e.buttons & 1)) return
                  const dm = Math.round((e.clientX - d.x) / 6) * 5 // 5 min per 6 px
                  if (dm === 0 && !d.moved) return
                  if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.blur() }
                  setStartOverride(Math.min(1380, Math.max(0, d.t + dm)))
                }}
                onPointerUp={() => { drag.current = null }}
                onWheel={(e) => setStartOverride(Math.min(1380, Math.max(0, Math.round(start / 5) * 5 + (e.deltaY < 0 ? 5 : -5))))}
              />
            </label>
            {startOverride !== null && <button type="button" className="linkbtn" onClick={() => setStartOverride(null)}>Use sunrise + 1 h ({formatClock(defaultStart)})</button>}
            <label className="speedbox"><span>Your walking speed</span>
              <input
                type="number" inputMode="decimal" min={Number(speedLo.toFixed(1))} max={Number(speedHi.toFixed(1))} step={0.1} value={shownSpeed}
                aria-describedby="speed-help"
                onFocus={() => { setTyping(true); setSpeedText(shownSpeed) }}
                onChange={(e) => {
                  setSpeedText(e.target.value)
                  const v = parseFloat(e.target.value)
                  if (Number.isFinite(v) && v >= speedLo && v <= speedHi) setSpeedKmh(speedToKmh(v, units))
                }}
                onBlur={() => setTyping(false)}
              />
              <span aria-hidden="true">{speedUnit(units)}</span>
            </label>
            <span className="fine" id="speed-help">
              {roundTrip ? 'Out and back on the same trail. ' : ''}
              {speedKmh === null
                ? `Typical pace (Tobler, ${fmtSpeed(FLAT_KMH, units)} on flat ground), 10 min at each stop. Enter your own speed on flat ground, ${speedLo.toFixed(1)} to ${speedHi.toFixed(1)} ${speedUnit(units)}.`
                : `Your pace: ${fmtSpeed(speedKmh, units)} on flat ground, scaled up and down hills like the typical pace. 10 min at each stop.${typicalMinutes !== null ? ` The typical hiker takes ${durationLabel(typicalMinutes)}; you take ${durationLabel(duration)}.` : ''}`}
            </span>
          </div>

          <div
            className="chartbox" role="group" tabIndex={0} onKeyDown={onKey}
            aria-label="Elevation profile. Use the left and right arrow keys to step between checkpoints, Home for the start and End for the finish."
          >
            <ElevationProfile
              curve={curve} events={tl} pos={pos} nowMin={t} units={units} hikeName={hike.name} currentEvent={atStop ? idx : -1}
              onScrub={(w) => go(timeAtWalked(tl, w) - start)} timeAt={(w) => timeAtWalked(tl, w)}
            />
          </div>

          <label className="scrub-range">
            <span className="fine">Time on the trail: {formatClock(t)}, {durationLabel(el)} after the start</span>
            <input
              type="range" min={0} max={Math.ceil(duration)} step={1} value={Math.round(el)}
              onChange={(e) => go(Number(e.target.value))} onKeyDown={onSliderKey}
              aria-valuetext={`${formatClock(t)}, ${where.toLowerCase()}, ${fmtDist(pos.walkedM, units)} walked, elevation ${fmtElev(pos.elev / 0.3048, units)}`}
            />
          </label>

          <DaylightBand verdict={verdict} nowMin={t} onStartChange={setStartOverride} monthLabel={MONTH_NAMES[mid.month - 1]} />
        </div>

        <aside className="readout tr-panel" aria-label="Where you are at this time">
          <figure className="tr-photo">
            {stopPhoto
              ? <img src={`${import.meta.env.BASE_URL}${stopPhoto}`} alt={`${here.checkpoint.name}, on ${hike.name}`} loading="lazy" onError={() => setPhotoFailed(stopPhoto)} />
              : <div className="tr-no-photo">No photo for this stop.</div>}
            {stopPhoto && stopCredit && <figcaption className="fine">Photo: <a href={stopCredit.page} target="_blank" rel="noopener noreferrer">{stopCredit.author}</a>, {stopCredit.license_url ? <a href={stopCredit.license_url} target="_blank" rel="noopener noreferrer">{stopCredit.license}</a> : stopCredit.license}, via Wikimedia Commons.</figcaption>}
          </figure>
          <div className="ro-stop" aria-live="polite">
            <span className="eyebrow">Checkpoint {hereIdx} of {lastCp}, {atStop ? (here.dir === 'up' ? 'going up' : 'coming back') : 'last passed'}</span>
            <h3>{checkpointLabel(here.checkpoint.id)} {here.checkpoint.name}</h3>
          </div>
          <dl className="ro-facts">
            <div className="ro-time"><dt className="sr-only">Time</dt><dd><b>{formatClock(t)}</b><span>{where}</span></dd></div>
            <div><dt>Elapsed</dt><dd>{durationLabel(el)}</dd></div>
            <div><dt>From the trailhead</dt><dd>{fmtDist(fromTrailheadM, units)}</dd></div>
            <div><dt>Elevation, terrain</dt><dd>{fmtElev(pos.elev / 0.3048, units)}</dd></div>
          </dl>
          <div className="scrub">
            <button type="button" className="tr-btn" onClick={() => step(-1)} disabled={el <= 0}><Icon name="arrow-left" size={20} />Back</button>
            <button type="button" className="tr-btn pri" onClick={() => step(1)} disabled={el >= duration}>Forward<Icon name="arrow-right" size={20} /></button>
          </div>
          <p className="ro-next fine">
            {pos.nextCheckpoint ? <>Next: <b>{checkpointLabel(pos.nextCheckpoint.checkpoint.id)} {pos.nextCheckpoint.checkpoint.name}</b>, {formatClock(pos.nextCheckpoint.time)}. Arrow keys on the profile step checkpoints.</> : 'You have finished the route.'}
          </p>
          <div className="tr-play">
            {playing
              ? <button type="button" className="tr-btn" onClick={stopPlay}><Icon name="stop" size={18} />Stop</button>
              : el >= duration
                ? <button type="button" className="tr-btn" onClick={() => playTo(0)}><Icon name="arrow-left" size={18} />Back to the start</button>
                : <button type="button" className="tr-btn" onClick={() => playTo(duration)}><Icon name="play" size={18} />Play the hike</button>}
          </div>
        </aside>
      </div>

    </>
  )
}
