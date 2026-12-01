# Graph Report - Peak Findr  (2026-11-30)

## Corpus Check
- 196 files · ~121,503 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 23 file(s) not represented in the graph (top: .csv 14, (none) 8, .example 1)

## Summary
- 1439 nodes · 3319 edges · 16 communities
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Shared UI
- Hike page
- Explore screen
- Models
- Shared logic
- Pipeline checks
- Browser tests
- Data pipeline
- Build, CI and checks
- Hike catalogue and photos
- About and states
- Product rules
- Decisions and setup
- Data contract
- Round 2 plans
- 3D walks and clips

## God Nodes (most connected - your core abstractions)
1. `Explore()` - 48 edges
2. `Trail()` - 36 edges
3. `Icon()` - 33 edges
4. `HikePage()` - 24 edges
5. `read_json()` - 19 edges
6. `write_json()` - 19 edges
7. `Units` - 18 edges
8. `createExploreScene()` - 18 edges
9. `ElevationProfile()` - 17 edges
10. `fmtTemp()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Advice card pipeline (advice.py, DOT fares)` --shares_data_with--> `Data contract (section 4 data files, zod schemas)`  [INFERRED]
  docs/DECISIONS.md → CLAUDE.md
- `Design-rule guard (check-design-rules.mjs)` --implements--> `Design tokens (tokens.css)`  [INFERRED]
  docs/SETUP.md → app/src/styles/README.md
- `Hike page hero photo frame loop` --references--> `Hike page`  [INFERRED]
  docs/WALK_CLIPS.md → README.md
- `Pull request template` --references--> `Hard rules for any agent`  [INFERRED]
  .github/pull_request_template.md → CLAUDE.md
- `Phone and tablet layout (wave 2)` --conceptually_related_to--> `Explore screen`  [EXTRACTED]
  docs/DECISIONS.md → CLAUDE.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Data pipeline from sources to app files** — claude_pipeline, claude_src_nps_visits, claude_src_noaa_ghcn, claude_src_epa_aqi, claude_src_ors, claude_src_dot_fares, claude_hike_month_json, claude_travel_json, claude_cost_json [EXTRACTED 0.95]
- **The three pure-function models** — claude_match_model, claude_tobler_model, claude_trip_cost_model, claude_twins_model [INFERRED 0.85]
- **CI guards that keep repo and docs true** — claude_ci_deploy, claude_check_claude_md, claude_design_check, claude_pipeline_checks [INFERRED 0.75]
- **Raw sources to app data files pipeline** — docs_decisions_crowds_pipeline, docs_decisions_weather_pipeline, docs_decisions_aqi_pipeline, docs_decisions_daylight_pipeline, docs_decisions_hikes_pipeline, docs_decisions_meta_pipeline, claude_data_contract [INFERRED 0.85]
- **Walk build to app integration flow** — docs_walks_build_walk, docs_walks_optimize_walk, docs_walks_manifest, docs_walks_profile_export [EXTRACTED 0.95]
- **Hero clip flow: make_clip, clips.json, HeroClip** — docs_work_plan_3_walks_clips_make_clip_script, docs_work_plan_3_walks_clips_clips_json, docs_work_plan_1_hike_page_heroclip, docs_work_ui_design_plan_hero_clip_contract [EXTRACTED 1.00]
- **Clip rendering pipeline** — docs_walk_clips_stretch_picker, docs_walk_clips_camera_rules, docs_walk_clips_seamless_loop, docs_walk_clips_encoding [EXTRACTED 1.00]
- **Public data sources** — readme_noaa_ghcn, readme_nps_visits, readme_epa_airdata, readme_openrouteservice, readme_dot_airfare, readme_gsa_eia_fees, readme_commons_photos [EXTRACTED 1.00]
- **Five parallel round 2 plans** — docs_work_readme_plan_1, docs_work_readme_plan_2, docs_work_readme_plan_3, docs_work_readme_plan_4, docs_work_readme_plan_5 [EXTRACTED 0.95]
- **Real prices flow from data plan to hike page** — docs_work_whats_left_c11_real_prices, docs_work_plan_4_data_cleanup_task_1, docs_work_plan_1_hike_page_cost_facts [INFERRED 0.85]
- **Retire fake data: flip flag, banner, generator** — docs_work_plan_4_data_cleanup_task_3, docs_work_plan_4_data_cleanup_task_4, docs_work_whats_left_verify_24_of_25 [INFERRED 0.85]

## Communities (16 total, 0 thin omitted)

### Community 6 - "Shared UI"
Cohesion: 0.02
Nodes (84): MapBoundary, WheelHike, MapPoint, Props, GearInfo, Props, CloudTransitionProps, Vars (+76 more)

### Community 1 - "Hike page"
Cohesion: 0.02
Nodes (98): Props, Props, Props, Props, Props, Props, Props, Props (+90 more)

### Community 0 - "Explore screen"
Cohesion: 0.04
Nodes (56): SceneHandle, PeakPoint, Projector, SceneCallbacks, Props, cap(), Explore(), change() (+48 more)

### Community 3 - "Models"
Cohesion: 0.03
Nodes (77): TimelineEvent, Limits, Position, FactorResult, TripParams, CostLine, TravelMode, TripCost (+69 more)

### Community 5 - "Shared logic"
Cohesion: 0.01
Nodes (181): Column, FilterState, HikeRow, CloudSchedule, Cell, CalloutIn, Part, QuarterTag (+173 more)

### Community 9 - "Pipeline checks"
Cohesion: 0.02
Nodes (74): ProfileTests, TravelTests, CostTests, FeeSourceTests, base(), built(), noaa_fixtures(), hikes() (+66 more)

### Community 11 - "Browser tests"
Cohesion: 0.03
Nodes (14): Bubble, ids, WALK_HTML, DISABLED, SCREENS, SIZES, THEMES, SIZES (+6 more)

### Community 10 - "Data pipeline"
Cohesion: 0.02
Nodes (122): fetch_gsa(), read_json(), _first(), _request_eia(), band(), build(), fetch_park_xml(), main() (+114 more)

### Community 12 - "Build, CI and checks"
Cohesion: 0.02
Nodes (101): rng_for(), check(), json(), want(), area_of(), main(), rel(), band() (+93 more)

### Community 8 - "Hike catalogue and photos"
Cohesion: 0.09
Nodes (28): build_hike(), closed_months(), length_fields(), main(), number(), read_csv(), read_json(), walk_paths() (+20 more)

### Community 2 - "About and states"
Cohesion: 0.27
Nodes (5): About(), go(), SECTIONS, About page, About page

### Community 15 - "Product rules"
Cohesion: 0.08
Nodes (13): URL state, Fake data and Work in progress banner, Wikimedia Commons photos, Final scope: 23 hikes, Peak Finder app, Work plans (docs/work), CLAUDE.md drift check (check-claude-md.mjs), Hard rules for any agent (+5 more)

### Community 14 - "Decisions and setup"
Cohesion: 0.03
Nodes (14): Phone and tablet layout (wave 2), Design-rule guard (check-design-rules.mjs), Setup guide, Month strip day limits, AGENTS.md pointer to CLAUDE.md, 23 final hikes, Wikimedia Commons photos, Repo graph (graphify) (+6 more)

### Community 4 - "Data contract"
Cohesion: 0.19
Nodes (7): Data contract (section 4 data files, zod schemas), hike_month.json, travel.json, meta.json publishing (meta.py), hikes.json, meta.json, Data contract (zod)

### Community 13 - "Round 2 plans"
Cohesion: 0.04
Nodes (80): API keys (ORS, EIA, GSA, NPS) in .env, Understated drive distance (Navajo Loop, Hurricane Hill, Clingmans Dome), Lemon Cove station for Moro Rock and General Sherman, Map pins hidden behind guide card, Five UNVERIFIED permit fees in nps_fees.json, Decision: walks stay in repo and on GitHub Pages, Cost facts under Drive (distance, hours, km/h, sources), EIA gas priced at home region and park state (+72 more)

### Community 7 - "3D walks and clips"
Cohesion: 0.08
Nodes (24): build_walk.py one-command walk build, optimize_walk.py (step D1b), Cloud transition for Walk it in 3D, Lossless walk optimization (optimize_walk.py), Walks size and hosting decision, walks/manifest.json (source of truth), Walk verification steps C1 to C5, Walk build runbook (+16 more)

## Knowledge Gaps
- **79 isolated node(s):** `Pull request template`, `AGENTS.md pointer to CLAUDE.md`, `3D view (three.js, opt-in)`, `Similar hikes (twins)`, `Guided start (web navigator)` (+74 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 463 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Explore()` connect `Explore screen` to `Models`, `Shared logic`, `Shared UI`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `Pull request template`, `AGENTS.md pointer to CLAUDE.md`, `3D view (three.js, opt-in)` to the rest of the system?**
  _79 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Shared UI` be split into smaller, more focused modules?**
  _Cohesion score 0.02293202293202293 - nodes in this community are weakly interconnected._
- **Why does `Icon()` connect `Shared UI` to `Explore screen`, `Hike page`, `About and states`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `Hike page` be split into smaller, more focused modules?**
  _Cohesion score 0.024075161479741633 - nodes in this community are weakly interconnected._
- **Should `Explore screen` be split into smaller, more focused modules?**
  _Cohesion score 0.04299847792998478 - nodes in this community are weakly interconnected._
- **Should `Models` be split into smaller, more focused modules?**
  _Cohesion score 0.031802911534154536 - nodes in this community are weakly interconnected._