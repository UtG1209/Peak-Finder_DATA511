// About the data (CLAUDE.md section 2): sources with links and as-of dates, how match % is computed with a worked example,
// how costs and times are made, and the honest limits. The worked example is computed live by the same model the app uses,
// so the page cannot drift from the numbers on screen.
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../../data/DataContext'
import { Icon } from '../../components/Icon'
import { quarterMonths } from '../../data/loaders'
import { STOP_MINUTES, MAX_SLOPE, SMOOTH_WINDOW_M } from '../../models/checkpoints'
import { computeMatch, NO_LIMITS, quarterValues, TOLERANCE } from '../../models/match'

const SECTIONS = [
  ['sources', 'Sources'],
  ['match', 'How match % works'],
  ['cost', 'How costs are made'],
  ['times', 'How hike times are made'],
  ['limits', 'Honest limits'],
] as const

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

export default function About() {
  const { data, index } = useData()
  const { meta } = data

  // Worked example: Angels Landing in Q3 with a 60 to 85 °F limit (falls back to the first hike if it is not in the data).
  const example = useMemo(() => {
    const hike = data.hikes.find((h) => h.id === 'angels-landing') ?? data.hikes[0]
    const months = quarterMonths(index, hike.id, 3)
    const q = quarterValues(months)
    const tempOnly = computeMatch(months, null, { ...NO_LIMITS, temp: [60, 85] })
    const withSmoke = computeMatch(months, null, { ...NO_LIMITS, temp: [60, 85], smoky: [0, 3] })
    return { hike, q, tempOnly, withSmoke, temp: tempOnly.factors.find((f) => f.key === 'temp')!, smoke: withSmoke.factors.find((f) => f.key === 'smoky')! }
  }, [data, index])

  return (
    <main className="page about">
      <Link to="/" className="back"><Icon name="arrow-left" />Back to map</Link>
      <h1>About the data</h1>
      <p className="lede">
        Peak Finder answers three questions in order: <b>where</b> to hike, <b>when</b> (which quarter) and <b>how much</b> it will cost.
        Everything comes from free, public, <em>past</em> data (2015 to 2024, without 2020). We show <b>typical</b> values, never forecasts or price quotes.
      </p>
      <nav aria-label="On this page" className="about-nav">
        {SECTIONS.map(([id, label]) => <button key={id} type="button" className="fit" onClick={() => go(id)}>{label}</button>)}
      </nav>

      <section id="sources" aria-labelledby="sources-h">
        <h2 id="sources-h">Sources</h2>
        <ul className="about-sources">
          {meta.sources.map((s) => (
            <li key={s.name}><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a> <span>· as of {s.as_of}</span></li>
          ))}
        </ul>
        <p className="fine">Data version {meta.pipeline_version}, built {meta.generated}. The app never calls a live service: it reads files built ahead of time.</p>
        <div className="strip-scroll" role="region" tabIndex={0} aria-label="What each number is and where it comes from, scrolls sideways on small screens">
          <table className="cptable about-table">
            <caption className="sr-only">Each factor, where it comes from and how it is made</caption>
            <thead><tr><th scope="col">Number</th><th scope="col">Source</th><th scope="col">How it is made</th></tr></thead>
            <tbody>
              <tr><th scope="row">Crowds</th><td>NPS Visitor Use Statistics (IRMA), monthly recreation visits</td><td>A month's visits ÷ the park's busiest month (median over years). A <b>park</b> number, not a trail number.</td></tr>
              <tr><th scope="row">Typical high, wet days</th><td>NOAA GHCN-Daily, the nearest weather station within 50 km</td><td>Median daily high per month. A wet day is at least 0.1 in. The summit is estimated at 3.5°F cooler per 1,000 ft and labelled "estimate". No station within 50 km: left out.</td></tr>
              <tr><th scope="row">Smoky days</th><td>EPA AirData, daily AQI for the trailhead's county</td><td>A smoky day has AQI above 100 with fine particles (PM2.5) as the cause. Ozone days are counted separately, because AQI above 100 is not always smoke.</td></tr>
              <tr><th scope="row">Travel time</th><td>OpenRouteService driving times and DOT airfare Table 6 airports</td><td>Door to trailhead from each of the 10 home cities, by the shorter of driving or flying.</td></tr>
              <tr><th scope="row">Daylight</th><td>Computed</td><td>Sunrise and sunset from the trailhead's latitude, longitude and the date.</td></tr>
              <tr><th scope="row">Length, gain, summit elevation</th><td>National Park Service pages</td><td>The NPS numbers, not the length measured from the map (maps shorten switchbacks).</td></tr>
              <tr><th scope="row">Photos</th><td>Wikimedia Commons</td><td>Public domain, CC0, CC BY and CC BY-SA only, always credited.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="match" aria-labelledby="match-h">
        <h2 id="match-h">How match % works</h2>
        <p>
          You set limits (the busiest crowd level, and a range with a lowest and a highest end for budget, temperature, smoky days, wet days and travel time). For each limit that is switched on, a hike scores
          <b> 1</b> inside it and the score falls in a straight line to <b>0</b> at a tolerance beyond either end. The match is the average of the scores, times 100:
        </p>
        <p className="formula">match % = 100 × average over the limits you set of max(0, 1 − distance past the limit ÷ tolerance)</p>
        <table className="cptable about-table narrow">
          <caption className="sr-only">Tolerance for each limit</caption>
          <thead><tr><th scope="col">Limit</th><th scope="col">Scores 0 when it is past your limit by</th></tr></thead>
          <tbody>
            <tr><th scope="row">Temperature</th><td>{TOLERANCE.temp}°F outside your range</td></tr>
            <tr><th scope="row">Crowds</th><td>{TOLERANCE.crowd} levels busier (Quiet, Moderate, Busy are one level apart)</td></tr>
            <tr><th scope="row">Smoky days</th><td>{TOLERANCE.smoky} days outside your range in the quarter</td></tr>
            <tr><th scope="row">Wet days</th><td>{TOLERANCE.wet} days outside your range in the quarter</td></tr>
            <tr><th scope="row">Travel time</th><td>{TOLERANCE.travel} hours outside your range</td></tr>
            <tr><th scope="row">Budget</th><td>${TOLERANCE.budget} over your budget (typical trip, 1 person and 1 night, only with a home city)</td></tr>
          </tbody>
        </table>
        <p className="fine">A limit left on "Any" is not counted. A factor with no data is left out of the match and the hike card says so. The tolerances are our starting values and will be tuned after user testing.</p>

        <div className="worked" aria-labelledby="worked-h">
          <h3 id="worked-h">Worked example: {example.hike.name}, Q3 (July to September)</h3>
          <ol>
            <li>
              The typical high for the quarter is the mean of the three monthly medians:{' '}
              <b>{example.q.temp === null ? 'no data' : `${example.q.temp.toFixed(1)}°F`}</b>.
            </li>
            <li>
              Your limit is <b>60 to 85°F</b>. {example.temp.distancePast > 0
                ? <>That is <b>{example.temp.distancePast.toFixed(1)}°F past</b> the top of your range.</>
                : <>That is inside your range.</>}
            </li>
            <li>
              The temperature tolerance is {TOLERANCE.temp}°F, so the score is max(0, 1 − {example.temp.distancePast.toFixed(1)} ÷ {TOLERANCE.temp}) = <b>{example.temp.score.toFixed(2)}</b>.
              With only this limit set, match = 100 × {example.temp.score.toFixed(2)} = <b>{Math.round(example.tempOnly.match)}%</b>.
              {example.tempOnly.greyed && <> A score of 0 turns the map marker into a small <b>hollow grey peak</b> (it stays on the map, with its number).</>}
            </li>
            <li>
              Add a second limit, at most <b>3 smoky days</b>. This hike has about {example.q.smoky === null ? '—' : example.q.smoky.toFixed(1)}, which scores <b>{example.smoke.score.toFixed(2)}</b>.
              The match is the average: 100 × ({example.temp.score.toFixed(2)} + {example.smoke.score.toFixed(2)}) ÷ 2 = <b>{Math.round(example.withSmoke.match)}%</b>.
            </li>
          </ol>
        </div>
        <p className="fine">Temperature, smoky days and wet days also check the worst single month: half of each score is the quarter, half is its worst month (for smoky and wet days the month is judged against your range divided by 3). A factor at 0 shows as a "Dealbreaker" and a closed month as "Closed in".</p>
        <p className="fine">The best quarter is the one with the highest match; a tie goes to the cheaper one.</p>
      </section>

      <section id="difficulty" aria-labelledby="difficulty-h">
        <h2 id="difficulty-h">How difficulty is labelled</h2>
        <p>Difficulty is computed, not hand-picked. We use the score the National Park Service uses at Shenandoah: the square root of (2 x elevation gain in feet x round-trip length in miles). Under 50 is Easy, 50 to under 100 is Moderate, 100 and over is Hard. Where we store a one-way length, we double it first. One hike is overridden: The Narrows is Hard because it is a river-wading hike the NPS rates strenuous. The score ignores altitude, exposure, footing and heat, so treat it as a guide to effort, not to danger. Similar hikes does not use this label: it is made from length and gain, which are already compared.</p>
      </section>

      <section id="cost" aria-labelledby="cost-h">
        <h2 id="cost-h">How costs are made</h2>
        <p>A trip's cost is added up from past, typical prices for the hike, your home city and the quarter. It is <b>typical, from past data, not a price quote</b>.</p>
        <ul className="about-list">
          <li><b>Flying:</b> two one-way fares for each traveller, plus a rental car for the days of the trip. <b>Driving:</b> the round-trip miles divided by miles per gallon, times the gas price, for one vehicle per four people. Flying is offered only when it is faster door to door than driving and a fare exists.</li>
          <li><b>Lodging:</b> nightly rate times nights times rooms (one room per two people), plus 12% tax. <b>Food:</b> daily meals for each traveller, for the nights plus half a day.</li>
          <li><b>Park fees:</b> entrance fee per vehicle (capped at the $80 annual pass) plus permits. <b>Buffer:</b> 15% of the total, shown hatched.</li>
        </ul>
        <ul className="about-sources">
          {Object.entries(meta.cost_sources).map(([key, s]) => (
            <li key={key}>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a> : s.label} <span>· {s.detail}</span></li>
          ))}
        </ul>
      </section>

      <section id="times" aria-labelledby="times-h">
        <h2 id="times-h">How hike times are made</h2>
        <p>
          Times on the elevation profile come from Tobler's hiking function: your speed on each 10 m step depends on its slope, fastest on a gentle downhill (about 6 km/h) and slower
          the steeper it gets, up or down. We scale distances to the official NPS length, add {STOP_MINUTES} minutes at every stop, and run the profile backwards for the return of an out-and-back hike.
        </p>
        <p className="fine">
          Map elevations are noisy, so we smooth them over about {SMOOTH_WINDOW_M} m and cap the slope at ±{MAX_SLOPE} before applying the function. Otherwise one bad step would add days.
          <b> Global time correction: none.</b> We compared five hikes with NPS estimates. The model gives about 8 h 19 min for <a href="https://www.nps.gov/romo/planyourvisit/longs_peak_faq.htm" target="_blank" rel="noreferrer">Longs Peak</a> (NPS: 10–15 h), 2 h 33 min for <a href="https://www.nps.gov/mora/planyourvisit/skyline-trail.htm" target="_blank" rel="noreferrer">Skyline</a> (NPS: 4.5 h), and 1 h 32 min for <a href="https://www.nps.gov/thingstodo/hike-ryan-mountain.htm" target="_blank" rel="noreferrer">Ryan Mountain</a> (NPS: 2–3 h). <a href="https://www.nps.gov/zion/planyourvisit/narrowsbottomup.htm" target="_blank" rel="noreferrer">The Narrows</a> is about 4 h 45 min in the model (NPS: 1–8 h), and <a href="https://www.nps.gov/zion/planyourvisit/angels-landing-hiking-permits.htm" target="_blank" rel="noreferrer">Angels Landing</a> is about 4 h 34 min (NPS: most hikers take around 4 h). One global multiplier cannot bring the first three into NPS guidance without making the Angels Landing estimate too long. The model does not account for technical terrain, crowds or individual pace; use NPS guidance, especially for Longs Peak.
          Sunrise and sunset use the middle month of the quarter. These are typical times for an ordinary walking pace, not a forecast, and your pace will differ.
        </p>
      </section>

      <section id="limits" aria-labelledby="limits-h">
        <h2 id="limits-h">Honest limits</h2>
        <ul className="about-list">
          <li><b>Crowds are for the whole park</b>, not the trail. A quiet-looking month can still be busy at a famous trailhead.</li>
          <li><b>Air quality is for the county</b> of the trailhead, not the trail, and "smoky" means fine-particle AQI above 100, which is not always wildfire smoke.</li>
          <li><b>Weather comes from a station</b> up to 50 km away, so the trail can be hotter, colder or wetter. Summit temperatures are an estimate. With no station in range the factor is left out.</li>
          <li><b>Trail times are walking pace from slope only.</b> The model cannot see rock scrambles. For Old Rag the National Park Service gives 7 hours 30 minutes, so treat our time as a lower bound.</li>
          <li><b>Costs are typical, not quoted.</b> Fares, rooms and gas change daily. We use past averages and add a 15% buffer.</li>
          <li><b>Everything is from past years</b> (2015 to 2024 without 2020). It is not a forecast, and it does not know about this year's closures, fires or permits unless a note says so.</li>
          <li><b>Some fees are left out.</b> Optional boat shuttles and fees charged only when a permit is awarded (Angels Landing, Half Dome) are not counted. In the Smokies the entry cost is the $5 daily parking tag; a longer stay may need the $15 weekly tag.</li>
          <li><b>Two drives end on park roads the router cannot reach.</b> For Navajo Loop (1.2 mi) and Clingmans Dome (7 mi) we add that last stretch, measured on OpenStreetMap.</li>
          <li><b>Moro Rock and General Sherman weather is from a much lower station</b> (Lemon Cove, about 6,000 ft below), so their typical high is a foothills value and reads too warm.</li>
          <li><b>Old Rag and Garfield Peak weather is from a lower station.</b> The Old Rag station (Sperryville) is about 2,500 ft below the summit and the Garfield Peak station (Crater Lake park headquarters) about 1,570 ft below, so their typical highs read a little too warm.</li>
          <li><b>Three hikes borrow a nearby county's air monitor.</b> Alum Cave (Swain County, NC), Delicate Arch (Mesa County, CO) and Grinnell Glacier (Flathead County, MT) use the nearest county with fine-particle data, because their own county has too few days.</li>
          <li><b>Some trail figures are weaker.</b> Glacier closed months are not recorded (Highline, Grinnell) because the park gives no dates. Gain for Fairy Falls, Alum Cave, Mount Washburn, Clingmans Dome and Longs Peak, the Highline high point and the Moro Rock summit are our own estimates or other non-NPS figures.</li>
          <li><b>The 3D walks' season maps are illustrative.</b> Snow, leaves and colours show the idea of each season, not a particular year.</li>
          <li><b>Match % depends on tolerances we chose</b> and will change after user testing. It tells you how close a hike is to your limits, not whether it is safe. Check with the park before you go.</li>
        </ul>
      </section>

    </main>
  )
}
