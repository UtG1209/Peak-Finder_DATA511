# Peak Finder

**Where should I hike, when, and how much will it cost?**
Peak Finder helps a hiker choose one of 23 famous trails in 17 US national parks, using free public data from past years. Pick a home city, a quarter and your limits (heat, crowds, smoke, rain, travel time), see which hikes fit, then open a hike to see the best quarter, the typical trip cost, a timed elevation profile and, for 21 of them, a 3D walk of the trail.

**Live site:** https://utg1209.github.io/Peak-Finder_DATA511/

A DATA 511 (Data Visualization) project, UW MSDS, Autumn 2026. Team: Utkarsh Anshu Gupta, Niru A, Vanshika Nehra, Adnan Kalim.

- It shows **typical** values from 2015 to 2024 (2020 excluded), never a forecast or a price quote.
- Every number has a source one click away, and the About page says where the data is weak.
- The browser app never calls an API. All data is built ahead of time by the pipeline and shipped as small JSON files.

## What is in it

| Screen | What you do there |
|---|---|
| **Explore** | A short guide (home city, quarter, limits), then a map of the 23 hikes and a ranked list. Marker size is the match %, colour is the difficulty. Hover for a card, click for a photo tile, "Open this hike" for the full page. Optional 3D map view, a "spin the wheel" picker, share links, metric units, dark and light themes. Everything is in the URL, so Back and shared links work. |
| **Hike page** | One answer sentence ("Q4 fits you 91%..."), four quarter cards over one month chart (temperature, crowds, smoke, rain, daylight), "Advice vs data" cards that test common travel advice against official numbers, an elevation profile with arrival times and a scrubber, a stacked trip-cost chart with a what-if panel, and three similar hikes. |
| **3D walk** | A scroll-driven flight along the real trail over real terrain, with four seasons. Available for 21 hikes. Anhinga Trail and The Narrows have none, on purpose (a flat boardwalk and a river). |
| **About** | Sources with dates, how the match % is computed with a worked example, how costs and times are computed, and the honest limits. |

The 23 hikes: Angels Landing and The Narrows (Zion), Bright Angel Trail (Grand Canyon), Cascade Pass to Sahale Glacier (North Cascades), Mount Washburn and Fairy Falls (Yellowstone), Grinnell Glacier and Highline Trail (Glacier), Half Dome (Yosemite), Moro Rock and General Sherman Tree (Sequoia and Kings Canyon), Delicate Arch (Arches), Mesa Arch (Canyonlands), Navajo Loop and Queen's Garden (Bryce Canyon), Skyline Trail (Mount Rainier), Ryan Mountain (Joshua Tree), Emerald Lake and Longs Peak (Rocky Mountain), Hidden Falls and Inspiration Point (Grand Teton), Cadillac North Ridge (Acadia), Alum Cave to Mount LeConte and Clingmans Dome (Great Smoky Mountains), Anhinga Trail (Everglades).

## How the repo fits together

Each cluster is an area of the repo (a folder or a topic). One dot is a function, component or concept; a line is a link between two of them (a call, an import, a reference in the docs). Dense lines between two clusters mean they depend on each other.

![Peak Finder repo map: 16 clusters. Data pipeline, pipeline checks and the hike catalogue on the left; data contract, models and shared logic in the middle; the Explore screen, Hike page, About page and shared UI on the right; docs, plans, tests and build tooling around them.](docs/img/repo-graph.svg)

| Area | What it is | Where |
|---|---|---|
| Explore screen | Map, filters, ranked list, hike tile, 3D view | `app/src/screens/Explore/` |
| Hike page | One hike: answer, when, advice, trail profile, cost, similar hikes | `app/src/screens/Hike/`, `app/src/components/charts/` |
| About and states | Sources, honest limits, loading and error pages | `app/src/screens/About/` |
| Models | Match %, trip cost, trail times (Tobler), similar hikes, the answer sentence | `app/src/models/` (pure functions with tests) |
| Data contract | Zod shapes and loaders for the data files | `app/src/data/` |
| Shared logic and UI | URL state, units, themes, design tokens, components | `app/src/lib/`, `app/src/components/`, `app/src/styles/` |
| Data pipeline | Weather, crowds, air quality, travel, cost, advice, merge into the app files | `pipeline/` |
| Pipeline checks | Tests that keep the data honest (known answers, no 2020, licences) | `pipeline/checks/` |
| Hike catalogue and photos | Hike list, NPS facts, open-licence Commons photos | `pipeline/catalogue/` |
| 3D walks and clips | Finished trail walks and the tools that build them | `walks/`, `pipeline/walks/`, `docs/WALKS.md` |
| Browser tests | Playwright: smoke, accessibility (axe), keyboard, layout | `app/e2e/` |
| Build, CI and checks | Scripts, workflows, performance budget | `scripts/`, `.github/` |
| Plans, decisions, setup | What is left, why things are the way they are, how to run | `docs/` |

The full interactive graph is `graphify-out/graph.html` (download it and open it in a browser; click a dot to see what it is, search by name). The written summary is [`graphify-out/GRAPH_REPORT.md`](graphify-out/GRAPH_REPORT.md). To rebuild both after big changes run `/graphify . --update` in Claude Code, then `python3 scripts/graph_areas.py`; `.graphifyignore` keeps map tiles, photos and generated data out of the graph.

## Where the numbers come from

| What | Source | Level |
|---|---|---|
| Crowds | NPS Visitor Use Statistics (monthly recreation visits) | park, not trail |
| Temperature, rain, snow, heat | NOAA GHCN-Daily, nearest station within 50 km | station |
| Smoke and ozone days | EPA AirData daily AQI | county |
| Drive time and distance | OpenRouteService routing | hike by home city |
| Airfares | U.S. DOT Consumer Airfare Report, Table 6 | city pair, quarter |
| Lodging and meals | GSA per diem rates | locality |
| Gas | EIA weekly retail gasoline price | region |
| Park fees and permits | National Park Service | park |
| Trail length, elevation | NPS pages and OpenStreetMap, terrain from AWS Terrain Tiles | trail |
| Photos | Wikimedia Commons (public domain, CC0, CC BY, CC BY-SA), always credited | hike |

**A note on cost.** The trip cost is lodging, food, transport (fly or drive) and park fees plus a 15% buffer, built from the sources above. Two inputs are still team assumptions that are being replaced with sourced values: the rental car daily rate and the fuel economy. Until then About says so. The plan is in [`docs/work/plan-4-data-cleanup.md`](docs/work/plan-4-data-cleanup.md).

**State of the data.** The weather, crowds, air quality, travel, cost rows and profiles for all 23 hikes are real. A "Work in progress" banner stays until the last open decisions are settled (a few placeholder fares, three unverified park fees, the weather station for Moro Rock and General Sherman). The list is in [`docs/work/whats-left.md`](docs/work/whats-left.md).

## Run it

You need Node 22 or newer (`nvm use` reads `.nvmrc`). No API key is needed to run the app.

```bash
git clone https://github.com/UtG1209/Peak-Finder_DATA511.git
cd Peak-Finder_DATA511
npm run doctor      # checks your machine, changes nothing
npm run setup       # installs the app's packages
npm run dev         # http://localhost:5173/
```

| Command | What it does |
|---|---|
| `npm run check` | What CI runs: CLAUDE.md consistency, design-rule guard, lint, unit tests, production build, performance budget. Run it before every PR |
| `npm run e2e` | Real-browser tests of the production build: smoke, axe accessibility, keyboard-only, reduced motion, phone layout. Needs `npx playwright install chromium` once, in `app/` |
| `npm run validate:data` | Check the data files against their shapes |
| `npm run verify:final` | The 23-hike data checks (`scripts/verify-final-23.mjs`) |
| `npm run walk:verify` | Re-check every 3D walk (structure, credits, size) |

Setup details, the Python pipeline and troubleshooting: [`docs/SETUP.md`](docs/SETUP.md). Keys for the pipeline only (never for the app) live in `.env`, which is git-ignored: [`docs/CREDENTIALS.md`](docs/CREDENTIALS.md).

## Work in progress and how to help

The finished plans are archived in `docs/work/Old Plans/`. The current round is five plans that can run in parallel, listed in [`docs/work/README.md`](docs/work/README.md), with the list of everything still open in [`docs/work/whats-left.md`](docs/work/whats-left.md) and the design direction in [`docs/work/ui-design-plan.md`](docs/work/ui-design-plan.md).

1. Hike page v6 with a looping walk clip in the hero.
2. Redesign of Explore, About and the error states.
3. Hero clips for all 21 walks, walk fixes.
4. Real prices, remaining data decisions, cleanup.
5. Optimization and the release check.

To contribute:
- Read [`CLAUDE.md`](CLAUDE.md) first. It is the source of truth for the screens, the rules every screen follows, the data shapes and the models; where it disagrees with `docs/implementation-plan.pdf`, `CLAUDE.md` wins. [`AGENTS.md`](AGENTS.md) points AI coding agents to it.
- Small pull requests into `main`, one feature each, with `npm run check` green. CI also runs the pipeline tests, the walk checks and the browser tests.
- Never edit `app/public/data/*.json` by hand; change the pipeline. Never commit `.env` or any key.
- If you change a data shape, a screen, a rule or a command, update `CLAUDE.md` in the same PR (CI checks that it stays true).
- Colours, sizes and spacing are tokens in `app/src/styles/tokens.css`; icons are `app/src/components/Icon.tsx`. No raw hex colours or glyph icons in TypeScript (`npm run design:check`).

More documents: [`docs/DECISIONS.md`](docs/DECISIONS.md) (decisions and why), [`docs/WALKS.md`](docs/WALKS.md) (how a 3D walk is built), [`docs/WALK_CLIPS.md`](docs/WALK_CLIPS.md) (how a hero clip is made), [`docs/ai-vs-data-check.md`](docs/ai-vs-data-check.md) (the advice-versus-data answers the pipeline must reproduce), [`docs/paper-prototype/`](docs/paper-prototype/) (the paper prototype).

## Licence and credits

Code and documentation: [MIT](LICENSE). Photos, imagery, terrain and data keep their own terms and are credited on the page that shows them; the full list is in [`NOTICE.md`](NOTICE.md). The 3D walks use USGS The National Map imagery, Mapzen and AWS terrain tiles and OpenStreetMap contributors (ODbL).
