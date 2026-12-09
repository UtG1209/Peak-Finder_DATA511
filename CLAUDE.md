# Peak Finder — project context for Claude Code

DATA 511 (Data Visualization), UW MSDS, Autumn 2026. Team "Peak Finder": Utkarsh Anshu Gupta, Niru A,
Vanshika Nehra, Adnan Kalim. Read this file fully before writing code. The long-form plan is
`docs/implementation-plan.pdf`; where this file and the PDF disagree, **this file wins** (it includes the
paper-prototype decisions made after the PDF).

## 0. Start here (agents: read this block first, then the section for your task)

**State of the repo.** All data files are real (`meta.json` has `"fake": false`, written by `pipeline/meta.py`), with no banner. Lane 1 data (`hikes.json`, `hike_month.json`, `advice.json`; every hike field is sourced, the source per field is in `pipeline/catalogue/hikes_coverage.csv`), travel for all hikes (ORS drive times, plus OSRM miles for the two park roads ORS cannot reach in `pipeline/catalogue/drive_extras.csv`; DOT airports), cost for all hikes and profiles. Every price is sourced and dated, none assumed: DOT fares, GSA FY2027 lodging and meals, EIA gas for both ends of the drive, EPA fuel economy, Avis and Hertz rental-car revenue per day, NPS fees. `pipeline/cost.py` needs no API key; the hand-kept inputs are `pipeline/cost_inputs.json` and `pipeline/nps_fees.json`, and each source and date is in `meta.cost_sources`. Known weak spots and open team decisions: `docs/work/follow-ups.md`.
Built: data contract (zod schemas) and loaders, the three models with tests, Explore (guided start with a blurred map until "Show hikes",
difficulty colours, filters, ranked list, hover card, dark and light themes with design tokens in `app/src/styles/`, opt-in lazy **3D view** with linked dashboard in `app/src/screens/Explore/view3d/`), Explore restyle (ruled rail, photo-first tile, animated list re-sort, designed empty state, home city marker, hover linking between map and list, a link to the standalone random hike selector, Share link and metric toggle in the rail tools, Back returns to the same map view), canvas map and 3D scene that follow the theme live (`MapBoundary` keeps Explore usable without WebGL), Hike page, redesigned to the v2 design (hero with answer sentence and stat tiles, sticky linked selection bar, fixed four section labels, quarter cards over one month chart, timed elevation profile with scrubber, stop card, checkpoint table and daylight band, cost bars with direct labels, keyboard use and a what-if panel), About page (sources, worked match example, costs, times, honest limits), the three 3D walks in `walks/`, CI and
GitHub Pages deploy, setup tooling, the phone and tablet layout (bottom sheet for the ranked list, filters sheet, 3D desktop-only) and the axe, keyboard and layout browser tests. Also built: coming back from a 3D walk keeps the hike page's scroll position (`lib/walkReturn.ts`; all cloud animations, in the app and on the walk pages, were removed on 2026-12-03, see `docs/DECISIONS.md`) and Similar hikes (`models/twins.ts`, `screens/Hike/SimilarHikes.tsx`). Also built: 3D walks for all 23 hikes. The original three, Mount Washburn, Fairy Falls, Grinnell and Highline came first; Plan 3 added Half Dome, Delicate Arch, Mesa Arch, Navajo Loop, Skyline, Cadillac North Ridge, Inspiration Point, Alum Cave, Ryan Mountain, General Sherman, Moro Rock, Clingmans Dome, Emerald Lake and Longs Peak; Anhinga Trail (a flat boardwalk, so mostly the photos carry it) and The Narrows (bottom-up to Big Spring) were added last. Loop walks use `route_via` in the kit config, stair trails `osm_steps`, and configs are made by `pipeline/walks/make_config.py` from `pipeline/walks/specs/`. Also built: the entry flow (landing, choice, random hike selector in `app/public/flow/`, see section 2) and a hike-page hero whose title fits short windows. Also built: Juni, the 2D guide (`app/public/juni/`, section 2) on the landing, choice, random selector, Explore and hike page, with a teleport hand-over to the 3D Juni on Mount Washburn (`docs/JUNI.md`, rollout plan `docs/juni/ROLLOUT.md`). What is left is listed in `docs/work/follow-ups.md`.

**Updated 2026-12-08.** Difficulty is computed in `pipeline/hikes.py`, not hand-picked: score = sqrt(2 x gain_ft x round-trip miles) (a `one-way` length is doubled), Easy under 50, Moderate 50 to under 100, Hard 100 and over; the one override is Zion Narrows (Hard, in `pipeline/catalogue/hike_fields.csv`, `difficulty_basis` is `formula` or `override: reason`); now 6 easy, 6 moderate, 11 hard (About explains it). Match % has a worst-month check and shows `Dealbreaker` and `Closed in` chips (`components/MatchNotes.tsx`, section 5). Mount Washburn (Dunraven Pass route), Fairy Falls, Grinnell and Highline walks were rebuilt from new tiles on 2026-12-08 with approval; they have no manifest offsets and Highline now ends at Granite Park Chalet. Checkpoint photos: `python3 scripts/audit-checkpoint-photos.py` reports 102 of 102 covered (Navajo Loop lacks Canyon floor and Wall Street); photos not in walks live in `app/public/stop-photos/` with `credits.json`.

**Plans.** The lane briefs, the design track and the 23-hike pickup plans (Plans 1 to 6 and 5b, in `final-23/`) are finished or superseded and live in `docs/work/Old Plans/` for reference only. The round 2 plans (what is left, the UI plan, plans 1 to 5) are in `docs/work/`: start at `docs/work/README.md`, which says which plan owns which files. Other open items: `docs/work/follow-ups.md`.

**Final scope (decided 2026-11-24): 23 hikes** (nothing built is cut; list in `docs/work/Old Plans/final-23/final_hikes.csv`). The pickup plans that delivered it are archived at `docs/work/Old Plans/final-23/README.md`.

Where plans live: `docs/work/README.md`. Setup and commands: `docs/SETUP.md`. Open decisions and defaults we chose: `docs/DECISIONS.md`.
API keys (pipeline only, none needed to run the app): `docs/CREDENTIALS.md`.

**Commands (repo root).** `npm run doctor` (check your machine), `npm run setup`, `npm run dev`, `npm run check` (CLAUDE.md check, design-rule guard, lint, tests, build, performance budget: run it
before every PR), `npm run design:check` (only the guard: `scripts/check-design-rules.mjs` fails on a raw hex colour or a glyph icon such as an arrow, cross, check or minus in `app/src` TypeScript; use tokens and `Icon`), `npm run validate:data` (check data against the shapes), `npm run verify:final` (final-goal data checks for the 23 hikes, `scripts/verify-final-23.mjs`), `npm run e2e` (real-browser smoke test of the production build under the Pages base path, plus axe accessibility, keyboard-only, reduced-motion and phone-layout specs: run it after touching the map, CSS or routing).

**Hard rules for any agent.**
1. Do not change the data shapes (section 4), the screen list (section 2) or the UX rules (section 3) without the user's explicit approval. Shapes live in `app/src/data/schema.ts`.
2. Never hand-edit `app/public/data/*.json`: change the pipeline and rebuild.
3. Nothing from `walks/` may load on the first screen (CI enforces it); never re-run the trail kit's tile steps on a finished walk; the 2D guide lives in `app/public/juni/`, never `walks/`.
4. No secrets in git (`.env` is ignored). The browser app never calls an API.
5. Small PRs into `main`, one feature each, `npm run check` green.

**Keep this file true.** If your change alters a data shape, a screen, a rule, a command, the repo layout or the "State of the repo" above, **update CLAUDE.md in the same PR**.
CI runs `scripts/check-claude-md.mjs` (section 4 fields match `schema.ts`, referenced files exist, `npm run` commands exist, required sections present) and fails if this file drifts.

## 1. What we are building

One static web app that helps a hiker answer three questions in order:
**Where** should I hike, **When** (which quarter), and **How much** will it cost.

- **The 23 final hikes/peaks in lower-48 US national parks (the 40 most famous that also have complete data was the first plan; scope is now `docs/work/Old Plans/final-23/final_hikes.csv`)** (famous first, then kept only if
  they pass the data-completeness gate in section 6: weather station within 50 km, county AQI monitor, NPS monthly visits, NPS page,
  OSM trail line, open-licence photo).
- Built only from free, public, _past_ data (2015–2024, 2020 excluded for Covid). We show **typical** values,
  never forecasts or price quotes.
- Three featured hikes already have a finished scroll-driven 3D trail walk (MapLibre terrain) with a
  four-season toggle: **Angels Landing** (Zion), **Bright Angel Trail, rim to Phantom Ranch** (Grand Canyon),
  **Cascade Pass to Sahale Glacier** (North Cascades).
- North star: a first-time user picks a hike and a quarter in under 3 minutes and can say why it fits
  ("cooler than my limit, few smoke days, about $640").

## 2. Screens (final, after the paper prototype — see `docs/paper-prototype/`)

### Entry flow (decided 2026-12-03; static pages in `app/public/flow/`, vanilla HTML, CSS and JS that use the design tokens)

Three steps before the hike page: **Landing** (`flow/landing/`: photo-first hero, "Welcome to Peak Finder", one **Start hiking** button, no trail section and no photo-credits block; each photo carries its own Commons credit line) → **Choice** (`flow/choice/`: a trail signpost with two arms, each with a live preview) → either **Random hike selector** (`flow/random/`: a wall of the hikes' photos and a ring that spins over the user's top matches; when it lands the photo fills the screen and the ring becomes the "turn the year on one hike" dial; **Open this hike** goes to the real hike page) or **Find your own hike** (the real Explore screen below, opened at `#/` with nothing chosen, so the step-by-step guided start runs). The selector has a Find your own hike button; Explore's "Not sure? Spin the wheel" link opens the selector, and its "Peak Finder" wordmark returns to the landing. The numbers in `flow/random/data.js` are a snapshot of `app/public/data` (cost, travel and monthly values for all 23 hikes); regenerate them when the data changes. The app's bare root URL (no hash) now redirects to the landing page (an inline script in `app/index.html`); any route such as `#/`, `#/hike/<id>` or `#/?go=1`, and `?app=1`, still opens the app directly, so shared links and the flow's own links work.

**Juni in the flow** (2D guide, decided 2026-12-09, `docs/JUNI.md`): an original manga-style character (`app/public/juni/`, one script `juni2d.js`, her words in `lines.json`) is on the landing (falls in, points at **Start hiking**), the choice page (hands up between the arms; hovering or focusing an arm shows its line) and the random selector (thinks while the ring spins, cheers and points at **Open this hike**). She never covers or blocks a control, has a **Mute Juni** button (`localStorage` `pf-juni`), and is not on About.

### Explore (one screen; it is the "Find your own hike" step of the entry flow)

Juni follows the guided steps (`app/src/lib/useJuni.ts`, anchors `data-juni`): she points at the home city, then the quarter, then the limits and **Show hikes**; after Show hikes she nudges once or twice (25 to 60 s apart, none once a hike is picked). The steps and `STEP_CUES` text do not change; she only echoes them.

- **Guided start (the "web navigator")**: on arrival the **map is blurred** and the rail walks through three steps
  (1 home city or skip, 2 quarter, 3 limits) with a **Show hikes** button under them (there is no guide card on the map, removed 2026-12-07; on a phone the filters sheet starts open instead). Pressing it (`go=1` in the URL) unblurs the map and shows
  the peaks, the filtered-out markers, the legend, the hike card and a short "What next?" tip. Every limit starts wide open, and any step can be skipped. Until "Show hikes" the rail opens one step at a time (decided 2026-12-07): Quarter and Limits are greyed and inert until the step before is done, the current step shows a "Step N of 3" prompt (city has "Skip this step"; any quarter chip, even the default, completes step 2), and the units, Share and random selector stay usable.
- **Left rail** (a ruled form; the steps are numbered only in the guide, there is no Beta badge)
  - "Peak Finder" wordmark and the theme toggle.
  - Home city: a **dropdown of 10 cities** (not free text; we only have travel/cost data for these):
    Seattle (SEA), San Francisco (SFO), Los Angeles (LAX), Phoenix (PHX), Denver (DEN), Dallas/Fort Worth (DFW),
    Chicago (ORD), Atlanta (ATL), New York (NYC), Washington DC (DCA). Plus "Skip".
  - Quarter chips Q1–Q4 with months under them (Q1 Jan–Mar …). Default = next quarter.
  - Filters, all starting wide open so the map is never empty on arrival, labelled in real units:
    - Every slider has two handles, a lowest and a highest end (decided 2026-12-07); both handles at the ends is "Any". Trip budget comes first (see below), then temperature: typical daytime high, °F.
    - Crowds: max level (Quiet / Moderate / Busy / Any).
    - Air quality: smoky days in the quarter.
    - Rain: wet days in the quarter.
    - Travel time: hours door to trailhead (greyed with "Pick a home city to use this" when no city).
    - Trip budget: dollars, typical trip for the chosen travellers (1 to 8) and nights (1 to 14), default 1 person and 1 night, by the hike's default way of getting there (`lib/tripBudget.ts`; two selects above the slider, URL `people` and `nights`, written only when not 1 and 1); also greyed without a home city. The slider's ends grow with the trip. A match factor like the others (tolerance $500 outside the range).
    - Difficulty chips (Easy / Moderate / Hard).
    - Each slider shows a tiny histogram of how many hikes sit at each value.
  - **Ranked list** of matching peaks with match % (`listedRows` in `lib/explore.ts`, decided 2026-12-07): every fitting hike at 100%, topped up with the next best to at least 7, and a "Show all 23 hikes" button under it (replaces the paper's "Filtered parks" chips; it is also
    the screen-reader version of the map).
  - "Reset filters" link.
- **Map** ("Click on a peak"; one map, no repeated worlds when zooming out, lowest zoom 2; states in four close tones with a soft shadow and grey US terrain shading from one pre-rendered image, `app/public/map/us-relief.webp`, built by `pipeline/map_relief.py` from Mapzen/AWS Terrain Tiles, so the browser still calls no tile service)
  - One flat peak (triangle) marker per hike at its trailhead (trailheads that sit within a few pixels are nudged apart at each zoom for display only; data coordinates never change; the hover/selected highlight is an outline ring). Marker **size** (area) = match %, **colour** = difficulty (Easy light teal,
    Moderate gold, Hard violet; always also in words). A hike that fails a limit becomes a small
    hollow grey dot (never disappears). Featured 3D hikes get a thin outer ring. Home city is a marker.
  - Legend: the three difficulty colours only (decided 2026-12-07; the map still draws filtered-out and 3D-walk markers).
  - Controls: + / −, "Zoom to results", "Whole US".
  - Hover a peak or list row → card: photo, name, park, match %, three reasons in words
    ("Typical high 68°F · 1 smoky day · 4.5 h away"), typical cost. Hover one highlights the other.
  - Click a peak (or a list row) → zoom to the hike and keep its photo tile open (`pick=<id>` in the URL, so Back returns to it). The hike page opens only from the tile's **Open this hike** button.
  - Changing quarter: peaks resize (~400 ms) and the list re-sorts with a slide.
- **3D view: removed from Explore (2026-12-07).** The "2D map | 3D view" toggle is gone and `view=3d` links open the 2D map. The three.js code in `app/src/screens/Explore/view3d/` is kept but unreachable.
- **"Not sure? Spin the wheel"** link opens the standalone random hike selector in the same tab with its default settings; it does not carry Explore filters, and remains available even when no Explore hikes fit. The selector owns its wheel and ranking.
- **Empty state**: never blank. "No hike fits all your limits. Allowing Busy crowds adds 6." with a one-click fix.
- All state lives in the URL (`?from=SEA&q=3&temp=55-80&crowd=2&smoke=0-3&rain=2-10&travel=1-8&budget=1000-2500&people=2&nights=3&diff=easy,moderate&units=metric&tempunit=c&go=1&pick=angels-landing`; an older single number such as `smoke=3` still reads as "up to 3"),
  plus a Share link button (it copies the link with `go=1`, so it opens unblurred). `units=metric` switches °F/mi/ft to °C/km/m on the card, list and sliders. On Hike, `tempunit=f|c` can override temperature display alone; without it, temperature follows `units`. Back always works.

### Hike page (one scrolling page)

- **Nav** (`HikeNav.tsx`): the "Peak Finder" wordmark on the left (it opens the landing page), "← Back to map" next to it, then on the right links that scroll to the numbered sections (buttons, not `#` anchors: the app uses hash routing), Share link and the theme toggle.
- **Hero** (design v6, from a local mockup `canvas-v6` that is not in the repo, `HikeHeader.tsx`, `hero.css`): one scene. The photo on the right dissolves into the page and is the doorway to the 3D walk: a link to `walk_path?season=<season of the chosen quarter>` with the viewfinder tag "Walk this trail in 3D". When the hero clip list names the hike (the clip contract in `docs/work/ui-design-plan.md`; `HeroClip.tsx`), an 8 s muted loop plays over the photo: created only after the window `load` event, WebM then MP4, invisible until it is really playing, paused off screen, never on reduced motion or after an error (the photo stays). The park name is the big display line (`--fs-hero`, up to three lines) and the trail name sits above it in the small capitals label with the state and difficulty (swapped 2026-12-08; the trail name stays the h1 for focus and screen readers), then the description, **one answer sentence** (`models/headline.ts`: one winner "Q4 fits 91%: …", a tie "Q1, Q2 and Q4 fit your limits. Q4 is the cheapest…", or "No limits set…"; never "100%" as a headline) and three ruled tiles (Best quarter, Fits your limits, Typical trip) sit on the quiet side. The hero holds for about 40 px of scroll while the photo zooms 7% (one value, `--hold`, from `useScrollProgress`; off with reduced motion and below 860 px). A hike with no walk (none today; the variant stays for any hike that loses its walk) is a plain still photo: no link, badge, tag or button. Credits: the photo's Commons credit, and for a clip the terrain sources (USGS The National Map, Mapzen/AWS Terrain Tiles, OpenStreetMap).
- **Facts band** under the hero: four specs (NPS length, NPS gain, NPS summit, typical pace from the Tobler timeline) with the route shape, gear icons with words, permit and closure notes. It has no buttons: the hero photo is the one doorway to the 3D walk (the NPS page link and the "Walk it in 3D" button were removed 2026-12-07).
- **Sticky "Your selection" bar** (`SelectionBar.tsx`): the quarter (URL `q`), month, checkpoint (a dropdown of every stop of the day in order, the way back included for an out-and-back, each with its clock time for the start time chosen on the trail chart), and a temperature-only unit toggle at the right end. One selection drives every block (`screens/Hike/selectionContext.ts`; it resets when another hike opens). On a phone it shows only quarter and month and never scrolls sideways; the temperature toggle is hidden.
- **Sections 1 to 4** on one ruled line with fixed labels on every hike: `1 | WHEN TO GO`, `2 | YOUR ROUTE`, `3 | TRIP COST`, `4 | SIMILAR HIKES`. Dynamic headings remain below the first three labels; the fourth label is the Similar hikes heading. The 3D walk remains available from the hero and facts band.
- **When**: four quarter cards (match %, one "why" line in words, best marked, a quarter past a limit drawn muted) aligned over **one month chart drawn to scale**: typical high with its middle half against the user's limit band, crowds, smoky days, wet days, daylight; the chosen quarter framed, the picked month highlighted across all rows; hazards (heat, snow) as amber chips with words; "Show as table" for the same numbers. Arrow keys step months.
- **On the trail — elevation profile with time** (the two-hump chart on the paper):
  - X = distance, Y = elevation, with axes and units. Out-and-back hikes show the climb and the return.
  - User sets a **start time** (default: 1 hour after sunrise in the chosen quarter's middle month) and can enter **their own walking speed** (flat ground, mph or km/h to match the units; default is the typical Tobler pace, about 3.1 mph). The speed scales every Tobler step (`speedFactorFor` in `models/checkpoints.ts`), so the clock times, the finish, the daylight check, the scrubber and the selection bar's checkpoint time all change; the 10 minute stops do not. The chart's x axis stays distance.
  - Checkpoints C0…Cn (trailhead, named landmarks, summit/turnaround) are marked on the profile with the
    **clock time you reach each one going up and again coming back**.
  - A **time scrubber**: drag along the profile or a time slider; a hiker marker shows _where you are at that
    time_, with elapsed time, distance, elevation and the current stop photo.
  - **◀ Back / Forward ▶** buttons step checkpoint to checkpoint, in both directions of the hike
    (C0 → summit → C0 for out-and-back). Arrow keys do the same.
  - A daylight band (sunrise–sunset for the quarter) shows whether you finish before dark; if not, a warning
    in words.
- **What it costs** (the selected quarter's trip estimate, with a four-quarter comparison; no pie):
  - Built with the dataviz skill, colours `--viz-1..4` (validated for both themes; labels inside fills are near-black for 4.5:1). The headline, hero figure and stacked horizontal Fly/Drive bars use the selected quarter's values; the chosen travel mode is the hero figure and the other mode's relative cost is shown below it. The bars use one dollar axis (24 px bars, 2 px gaps, no text inside a segment (legend and hover give the parts), one total at the bar end, hover and keyboard tooltips). The comparison below shows how each part moves between quarters, four dots per row on that row's own zoomed scale, the average tick named and all four quarterly figures listed under it; the selected quarter's dot is highlighted. Parts that never move say "Same in every quarter". "Show as table" swaps this comparison for a table of the four-quarter average, variance ($²), standard deviation, spread % and the lowest and highest quarter. All maths in `lib/costSpread.ts`.
  - Controls: home city, party size, nights (both start from the travellers and nights chosen on Explore, URL `people` and `nights`, default 1 and 1; set once when the page opens, so changes here survive opening a Similar hike), drive or fly (default = shorter door to trailhead), with live "what if" lines (one more night, drive instead, more travellers) from `lib/costWhatIf.ts`. With Drive chosen, facts appear under the controls (`lib/driveFacts.ts`): distance in mi and km, hours, the average speed those two imply (`drive_mi / drive_hr`, no data field), fuel price and economy, and each fuel line with its source.
  - A **receipt** (`components/CostReceipt.tsx`) sits under the What if panel: a short till slip with one row per line item (its arithmetic and source on hover or focus), subtotal, 15% buffer, total and per traveller, as tall as the card beside it, for the chosen quarter, mode, party and nights; it uses the same `tripCost` lines as the chart. **Nights are whole numbers, 1 to 14**; the rental car is charged by the started day.
  - Rows are plain text (the "Pick a row" detail panel was removed); sources are in the receipt, the drive facts and "Show as table".
  - Label: "Typical, from past data. Not a price quote."
- **Similar hikes** (`models/twins.ts`, `SimilarHikes.tsx`): three photo-first twin cards, each linking to that hike's page, with one line on why (the word is "similar" only when the two values are within 1.5x, otherwise "closest on"; always three cards; z-scores of length and gain, difficulty, route type and high point lead; the 12 monthly highs are one light feature, so temperature cannot decide it; at least one from another park).

Juni on the hike page: on a desktop window she walks the empty side of the hero and now and then (20 to 40 s, 3 times at most) points at the "Walk this trail in 3D" tag, whose pulse pauses while she points. For hikes listed in `teleportHikes` in `app/public/juni/lines.json` (today `mount-washburn`) the click first plays a short teleport lead-in (her line, a flash, `sessionStorage['juni-teleport']`), then opens the walk; for every other hike, when muted, or with reduced motion, the link opens at once.

### 3D trail walk (featured hikes only)

- "Walk it in 3D" opens the walk page at once at `walks/<id>/index.html?season=<season>` (no cloud animation in the app or on the walk page; `pipeline/walks/patch_walk_clouds.py` turns off the walk pages' own clouds).
- The 3D Juni's sky-fall arrival plays on every fresh load of a patched walk page (all 23 walks today); the hike page's teleport lead-in is only for hikes in `teleportHikes`. A walk without the patch loads as before.
- Season follows the quarter: Q1 winter, Q2 spring, Q3 summer, Q4 autumn. User can still switch.
- Checkpoint times from the hike page appear on the walk's bottom elevation strip.
- Each walk also has an 8 s silent **hero loop clip** (`app/public/clips/<hike-id>.webm`, `.mp4`, poster `.jpg`, listed in `clips.json`), recorded from the real walk by `pipeline/walks/make_clip.py`. The Hike page hero is to play it as the doorway to the walk (built by Plan 1, `docs/work/plan-1-hike-page.md`; until then the still photo shows); it is its own small file, loaded after first paint, and never from `walks/`.
- Back returns to where the user came from, scrolled where they left it (the hike page saves its scroll in sessionStorage before leaving; the walk files are not touched, so the browser Back button is the way back).

### About the data

Sources with links and as-of dates, how match % is computed (with a worked example), and the honest limits:
park-level crowds, county-level AQI, station-based weather, typical not quoted costs, illustrative season maps.

## 3. Rules every screen follows

1. Answer first, detail on demand (verdict before chart).
2. Show the work: every number has a source and definition one hover away.
3. Typical, not exact: the words "typical" / "past years" appear wherever a number does.
4. Never a dead end: no empty map or list; always the nearest misses and the one change that brings them back.
5. One control, one effect: quarter changes time; sliders change limits; city changes distance and cost.
6. Motion explains change; with `prefers-reduced-motion`, everything is instant or a fade.
7. Same words everywhere: Q1 = Jan–Mar = Winter on every screen, including the 3D walk.
8. The guide (Juni) is optional, can be muted, never blocks a click, is never the only source of an instruction, and is a still pose with reduced motion.

Visual (decided 2026-11-19, `docs/DECISIONS.md`): Claude's design language as the base (warm cream canvas, warm dark surfaces, editorial serif display), the photo-first tile idea from Airbnb,
and the dense editorial data rules from Wired. **Two themes, dark and light**: the system setting by default, a manual toggle (`app/src/components/ThemeToggle.tsx`) stored in localStorage; `data-theme` on `<html>`
(`app/src/lib/theme.ts`, set by an inline script in `app/index.html` before first paint). **All colours, type sizes, spacing, radii and motion are tokens in `app/src/styles/tokens.css`**
(structure and rules: `app/src/styles/README.md`); no raw hex outside it and `app/src/lib/difficulty.ts`. ONE accent, forest green (`--accent`, `#2f6f4a` on light and `#6fb394` on dark; changed from terracotta on 2026-12-09 so the app does not look like a Claude template, a darker variant on light so text and buttons keep 4.5:1).
Marker colour = difficulty (Easy light teal, Moderate gold, Hard violet, desaturated and retuned per theme in `DIFFICULTY_BY_THEME`, equal to the `--diff-*` tokens; a test enforces it), size = match %.
Amber/red only for hazards and always with an icon and words; never red/green pairs. °F, miles, feet by default, with a metric toggle. Fonts, self-hosted (`app/src/styles/fonts/`, latin, no Google request):
Fraunces (display headings), Inter (text), Archivo condensed with tabular figures (big numbers); metric-matched fallbacks avoid layout shift. Icons: `app/src/components/Icon.tsx` (inline SVG, no glyph characters).
Accessibility: contrast >= 4.5:1 (tested for both themes in `app/src/lib/contrast.test.ts`), full keyboard use, native inputs with spoken values, alt text + Commons credit on photos.

States to handle on every screen: loading (skeletons), no home city, no match, missing data for a factor
(grey cell "No station within 50 km"; factor left out of match and the card says so), hike without 3D walk
(no button, no promise), data failed to load (one line + Retry + link to About).

## 4. Data files the app reads (`app/public/data/`, produced by `pipeline/`, committed)

Total except profiles < 1 MB. The app never calls a live API.

```jsonc
// Example values are illustrative, not pipeline output.
// hikes.json — 23
{ "id": "angels-landing", "name": "Angels Landing", "park_code": "ZION", "park_name": "Zion National Park",
  "state": "UT", "trailhead": {"name": "The Grotto", "lat": 37.25897, "lon": -112.95097},
  "end": {"name": "Summit", "lat": 37.26931, "lon": -112.94792},
  "length_mi": 5.4, "length_type": "round-trip", "gain_ft": 1500, "max_elev_ft": 5790,
  "route_type": "out-and-back", "difficulty": "hard", "nps_url": "https://www.nps.gov/...",
  "description": "…", "permit_note": "Permit lottery", "closure_note": null,
  "gear": ["chains", "exposure", "no-shade"],
  "photo": {"file": "…jpg", "author": "…", "license": "CC BY-SA 2.0", "license_url": "…", "page": "…"},
  "featured": true, "walk_path": "walks/angels_landing/",
  "station": {"id": "USC00429717", "name": "Zion National Park", "dist_km": 5.0, "elev_ft": 4050},
  "aqi_county": {"fips": "49053", "name": "Washington County, UT"} }

// hike_month.json — 276 (hike × 12)
{ "hike_id": "angels-landing", "month": 8, "crowd_level": 0.92, "crowd_band": "busy",
  "tmax_p25": 95.1, "tmax_p50": 97.9, "tmax_p75": 100.4, "tmax_summit_est": 92.6,
  "wet_days": 3.1, "snow_days": 0, "smoky_days": 0.4, "ozone_days": 1.2, "heat_days": 13.0,
  "daylight_hr": 13.4, "sunrise": "06:38", "sunset": "20:05", "closed": false, "missing": [] }

// travel.json — hike × 10 cities
{ "hike_id": "angels-landing", "city": "SEA", "drive_hr": 15.6, "drive_mi": 1060,
  "airport": "LAS", "fly_drive_hr": 6.4, "default_mode": "fly" }

// cost.json — hike × city × quarter: unit inputs, so the browser can apply party size / nights live
{ "hike_id": "angels-landing", "city": "SEA", "quarter": 3,
  "fare_one_way": 169.78, "car_per_day": 68.76, "drive_mi": 1060, "gas_per_gal": 4.10, "mpg": 25.6,
  "lodging_per_night": 110, "meals_per_day": 68, "entry_fee_vehicle": 35, "permit_fee": 6 }
// (sources are NOT repeated on every row: they live once in meta.json "cost_sources", see below)

// profiles/<id>.json — one per hike (not in the 1 MB budget)
{ "hike_id": "angels-landing", "step_m": 10, "points": [[0, 1304], [10, 1305]],   // [dist_m, elev_m]
  "osm_length_m": 3307, "nps_length_m": 4345, "scale": 1.314,
  "checkpoints": [{"id": "c0", "name": "The Grotto", "dist_m": 0, "photo": "…"}] }

// advice.json — 5 to 10 "Advice vs data" cards
{ "hike_id": "glacier-highline", "claim": "Go in September for quiet", "finding": "…",
  "numbers": {"2010": 0.446, "2023": 0.766}, "source": "NPS IRMA", "url": "…" }

// meta.json — source names, links, as-of dates, pipeline version, and where each cost input comes from
{ "fake": false, "pipeline_version": "1.0.0", "generated": "2026-11-20",
  "sources": [{"name": "NOAA GHCN-Daily", "url": "…", "as_of": "2026-11-12"}],
  "cost_sources": {                       // keys: fare, lodging, gas, mpg, car, fees (one per cost input)
    "fare": {"label": "DOT Consumer Airfare Report, Table 6", "detail": "Average one-way fare, Q3 2025", "url": "…"},
    "lodging": {"label": "GSA per diem, FY2027", "detail": "…", "url": "…"},
    "gas": {"label": "EIA weekly retail gasoline prices", "detail": "…", "url": "…"},
    "mpg": {"label": "EPA Automotive Trends Report 2025", "detail": "…", "url": "…"},
    "car": {"label": "Avis Budget Group and Hertz quarterly results", "detail": "…", "url": "…"},
    "fees": {"label": "NPS entrance and permit fees", "detail": "…", "url": "…"} } }   // each detail names its period or check date
```

Agree these shapes with the team before changing them; the app and pipeline are built against them in parallel.

## 5. Models (pure functions in `app/src/models/`, each with Vitest tests)

**Match %** (per hike, quarter, user limits). A factor's quarter value = mean of its three monthly medians
(sum for day counts). Each active factor scores 1 inside the limit and falls linearly to 0 at its tolerance:
`match = 100 × mean_f max(0, 1 − distance_past_limit_f / tolerance_f)`, where every limit except crowds is a band and the distance counts below the lowest end as well as above the highest. Sliders on "Any" are not counted;
factors with missing data are left out and listed.
Tolerances: temperature 10°F outside the band; crowds 2 levels (1 level = 0.5); smoky days 5; wet days 10;
travel 2 h; budget $500 over (typical trip, default 1 person and 1 night, only with a home city). Temperature, smoky and wet days score half on the quarter value and half on the worst single month (temperature: that month against the band, tolerance 10°F; smoky and wet: that month against the band divided by 3, tolerance divided by 3). The result lists `dealbreakers` (factors at 0) and `closedMonths`. Any factor at 0 → hollow grey dot but keeps its number. Best quarter = highest match, tie → cheaper.
Test case: Angels Landing, Q3, limit 60–85°F → temperature scores ≈ 0 → grey.

**Checkpoint times** (Tobler): speed on each 10 m step `v = 6·exp(−3.5·|S + 0.05|)` km/h, S = rise/run.
Scale distances by `nps_length_m / osm_length_m` (OSM shortens switchbacks: 3.3 km vs ~4.3 km at Angels
Landing). +10 min stop at each checkpoint. Out-and-back: run the profile backwards for the return.
Functions needed: `timeline(profile, startTime) → [{checkpoint, dir: "up"|"down", time}]`,
`positionAt(timeline, t) → {dist, elev, dir, nextCheckpoint}`, `finishTime`, `beforeDark(sunset)`.
Real profiles are noisy, so elevations are smoothed over ~50 m and slope is capped at ±0.6 before Tobler (a single 4:1 spike would add days).
Validate the totals against NPS time estimates for 5 hikes; if far off, apply one global correction factor
and note it on the About page.

**Trip cost** (per hike, city, quarter, party size, nights, mode):

- Fly: fare × 2 × travellers + car_per_day × (nights + 1).
- Drive: drive_mi × 2 ÷ mpg × gas × vehicles (vehicles = ceil(travellers / 4)).
- Lodging: lodging_per_night × nights × rooms (rooms = ceil(travellers / 2)) × 1.12 tax.
- Food: meals_per_day × (nights + 0.5) × travellers.
- Activity: entry fee per vehicle (cap at the $80 annual pass) + permits.
- Buffer: 15% of the sum.

**Hike twins** (`models/twins.ts`): weighted distance on z-scored length (1) and gain (1), difficulty step (0.75), route type (0.5), high point (0.5) and ONE temperature-pattern distance (0.5); 3 nearest, ≥1 from another park.

## 6. Data sources and known traps

| Factor                 | Source                                                                        | Join                                            | Notes                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Crowds                 | NPS Visitor Use Statistics (IRMA), monthly recreation visits                  | park                                            | crowd_level = month ÷ park's busiest month (median over years). Park level, not trail level — say so.                                              |
| Temp, rain, snow, heat | NOAA GHCN-Daily TMAX/PRCP/SNOW (NCEI access API, no key)                      | nearest station ≤ 50 km with ≥ 80% days present | **Do not use Open-Meteo for heat** (1.5 vs 13.0 days ≥100°F at Zion). Summit estimate: −3.5°F per 1,000 ft, labelled "estimate". Wet day ≥ 0.1 in. |
| Air quality            | EPA AirData daily AQI by county                                               | trailhead county                                | Smoky day = AQI > 100 with PM2.5 as defining parameter; ozone day separate. AQI>100 ≠ smoke.                                                       |
| Travel                 | OpenRouteService matrix (key in `.env`, pipeline only) + DOT Table 6 airports | hike × city                                     | Two park roads ORS cannot reach (Navajo Loop, Clingmans Dome) get OSRM miles from `pipeline/catalogue/drive_extras.csv`; `travel.py --extras-only` re-applies them without a key. |
| Cost                   | DOT Table 6, GSA per diem master file, EIA weekly gas, EPA Trends, Avis/Hertz results, NPS fees (no key) | hike × city × quarter | Gas = mean of the home city's and the park state's EIA area (state series, else PADD). Lodging = GSA nightly rate averaged over the quarter's days; unlisted counties get the standard CONUS rate. Rental car = mean of Avis and Hertz Americas revenue per day for the quarter (national). |
| Daylight               | computed from lat/lon + date                                                  | hike × month                                    |                                                                                                                                                    |
| Profile                | trail kit s1–s3 (OSM + AWS Terrarium tiles)                                   | hike                                            | Data hosts may be blocked in sandboxes; run on a laptop or use the kit's browser fallback.                                                         |
| Photos                 | Wikimedia Commons only                                                        | hike                                            | Public domain, CC0, CC BY, CC BY-SA only. Never Google Images or travel sites. Always credit.                                                      |

Checks that must pass before data reaches the app (`pipeline/checks/`, run in CI):

- The known answers in `docs/ai-vs-data-check.md` reproduce exactly (e.g. Zion June 2023 = 564,036 visits;
  Glacier Jul/Aug/Sep 2023 = 722,535 / 652,866 / 553,565; Springdale 13.0 August days ≥100°F 2015–24).
- Monthly visits add up to the NPS annual totals for 3 random parks.
- No typical value uses 2020.
- Every hike has a station within 50 km or a `missing` flag.
- Profile length within 15% of NPS, else scale.
- Every photo licence is allowed.

## 7. Tech stack and repo layout

- Pipeline: Python 3.13, pandas, requests; raw downloads cached in `data/raw/` (gitignored).
- App: React + Vite + TypeScript. Map: MapLibre GL JS (US states outline as a vector layer; no API keys,
  no tile services that need keys). Charts: D3 scales/shapes rendered as React SVG. Motion: Framer Motion.
- Tests: Vitest for models; Playwright smoke test for pages.
- Hosting: GitHub Pages via GitHub Actions on push to `main`; walks served from the same site.
- Performance: first screen < 2 s; app code + data < 1.5 MB; photos lazy-loaded at 900 px; walks only on request.

```
pipeline/            one script per source: hikes.py, nps_visits.py, ghcn.py, epa_aqi.py, travel.py, cost.py (with gas.py, gsa.py,
                     cost_inputs.json, nps_fees.json), daylight.py, profiles.py, map_relief.py, build.py, meta.py ; checks/ ; requirements.txt ;
                     trail_kit/ (s1–s6 from the kit, present)
data/raw/            download cache (gitignored)
data/processed/      outputs before copy to the app
app/                 Vite app: src/screens/ (Explore, Hike, About), src/components/, src/models/, src/data/ (schema = the contract),
                     src/lib/ (URL filters, difficulty colours, theme, themeColors, flip, walks link), src/styles/ (tokens.css, base.css, explore.css, hike.css, about.css, map.css, view3d.css, index.css, fonts/),
                     public/data/*.json, public/data/profiles/, public/juni/ (the 2D guide: juni2d.js, guide-core.js, lines.json; loaded after load and idle, never from walks/; budget 60 KB gzip in check-budget.mjs), src/lib/useJuni.ts (loads it for React screens)
walks/<id>/          finished trail-walk sites (angels_landing, grand_canyon, north_cascades); served at /walks/<id>/, copied into the build,
                     loaded only when a walk is opened (~35 MB each as built, ~27 MB after lossless optimization; new walks must be <= 30 MB, see docs/DECISIONS.md)
scripts/             check-budget.mjs, check-claude-md.mjs, check-design-rules.mjs, clips-check.mjs, juni-core.test.mjs, verify-final-23.mjs, doctor.sh
docs/                SETUP.md, DECISIONS.md, CREDENTIALS.md, work/ (the open plans; finished ones in Old Plans/), plan PDF, paper prototype, reference/
.github/             workflows/ci.yml (lint, tests, build, budgets, CLAUDE.md check), deploy.yml (Pages), pull_request_template.md, CODEOWNERS
```

## 8. Trail kit notes (when touching walks or profiles)
- **Every walk is built the same way, with one command** (`docs/WALKS.md`): `python3 pipeline/walks/build_walk.py <trail> --hike-id <id>` prints the step plan, asks, runs the kit,
  verifies (structure, credits, four seasons, route vs the hike's NPS numbers, size <= 30 MB after lossless optimization), copies into `walks/`, updates `walks/manifest.json` (the single source of truth: `featured` and
  `walk_path` in app data come from it), writes the hike-page profile from the walk's own route and a `BUILD_REPORT.md` with a checklist to tick by hand. Re-check any time:
  `python3 pipeline/walks/build_walk.py --verify-all`. A walk not in the manifest does not exist for the app. Every walk needs a Back button to the hike page (`docs/work/Old Plans/design-track.md`).
- **Hero clips** (`docs/WALK_CLIPS.md`): `python3 pipeline/walks/make_clip.py <hike-id>` makes the 8 s loop (WebM, MP4, poster, each video file at most 1.5 MB, no audio) and refreshes `app/public/clips/clips.json`. `npm run check` fails (`scripts/clips-check.mjs`) if a walk has no clip, a clip has no walk, a file is too big or `clips.json` is out of step. All 23 walks have one.
- **Text patches on finished walks** (no tile step): `pipeline/walks/patch_walk_text.py` (Back label gap, strip labels, phone Back button), `pipeline/walks/patch_walk_clouds.py` (hides the arrival and Back clouds; Back leaves at once) `pipeline/walks/share_clouds.py` (one shared `walks/_shared/clouds/`) `pipeline/walks/patch_walk_credits.py` (hides the credits on screen) and `pipeline/walks/patch_walk_end.py` (the walk ends with its last photo card centred); `build_walk.py --verify-all` fails a page missing the text, clouds, credits or end block. All walks, the original three included, are within 30 MB (`optimize_walk.py`; North Cascades uses the gated `--season-lossy`, see `walks/north_cascades/BUILD_REPORT.md`). `BUILD_REPORT.md` and `.optimized.json` stay in git and are not copied into `dist/walks`.
- **Juni, the 3D explorer** (`docs/JUNI.md`; an original character, not a TV character): one shared script `walks/_shared/juni/juni.js` (with a local three.js) walks the route as you scroll, takes a photo with a comic bubble at each checkpoint and holds the scroll there, with a third-person camera. `python3 pipeline/walks/patch_walk_juni.py <walk_id>` adds four one-line hooks to a walk page (`--check`, `--all --dry-run`, `--remove`), `node scripts/verify-juni-walk.mjs <walk_id>` checks it in a browser. The 2D guide in the app (`app/public/juni/`) hands over to it by a teleport and the walk's arrival plays on every fresh load. All 23 walks have it (rolled out 2026-12-09; remove it from a walk with `--remove` if the team drops it); a first-person view exists as a demo on `mount_washburn` only. A new walk gets it with `build_walk.py --juni` (steps in `docs/juni/ROLLOUT.md` and `juni-kit/`). **Juni kit**: `juni-kit/` holds the `juni-walk` skill, runbook, batch protocol (five subagents), pitfalls and status table; `npm run juni:kit` zips it with the working files for another machine, `npm run juni:preflight` and `npm run juni:verify` wrap the two scripts, `scripts/juni-teleport.mjs` adds a hike to `teleportHikes` (one line, only for a patched walk), and `build_walk.py ... --juni` patches a new walk (step F1, never fails the build).
- Kit docs (in `pipeline/trail_kit/docs/` once copied): `START_HERE_NEW_TRAIL.md`, `NEW_TRAIL_RUNBOOK.md`,
  `LESSONS_LEARNED.md`, `BUILD_LOG.md`. Read them before running the kit.
- Never re-run s2/s3 on a finished trail; rebuild from its cache (a fresh download can change the route).
- Walk pages support `?season=winter|spring|summer|autumn`. Camera settings are per trail; don't copy them.
- The 511-file limit only applied to Claude artifacts; on GitHub Pages it no longer matters.
- Walk pages keep their credits in the HTML (USGS imagery, Mapzen/AWS terrain, © OpenStreetMap, each photo's Commons credit), but the sources strip and the photo credit line in each stop's photo box are hidden on screen (decided 2026-12-08: the sources are listed in the team's paper; `patch_walk_credits.py`).

## 9. How to work in this repo

- Data changes only through the pipeline (`pipeline/`), never by hand. After a data change run `npm run validate:data` and
  `npm run verify:final`; every new source or price input gets a dated line in `meta.sources` or `meta.cost_sources` (through `pipeline/meta.py`).
- Every number the app shows is real and sourced: no placeholder, mock or assumed value goes into `app/public/data/`.
- Small PRs, one feature each, into `main`; CI must pass (`npm run check`). Never commit API keys (`.env` is gitignored).
- Update this file in the same PR as any change it describes (see "Keep this file true" in section 0).
- Ask before changing the data shapes, the screen list, or anything in section 3.
- Not in scope: crowds by hour, review scraping, login, Amtrak, pie charts.
