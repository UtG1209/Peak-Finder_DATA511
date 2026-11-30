# Graph Report - Peak Findr  (2026-11-30)

## Corpus Check
- 202 files · ~118,359 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 23 file(s) not represented in the graph (top: .csv 14, (none) 8, .example 1)

## Summary
- 1324 nodes · 3143 edges · 16 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.82)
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
- About and states
- Hike catalogue and photos
- Product rules
- Decisions and setup
- 3D walks and clips
- Data contract
- Round 2 plans

## God Nodes (most connected - your core abstractions)
1. `Explore()` - 48 edges
2. `Trail()` - 36 edges
3. `Icon()` - 33 edges
4. `HikePage()` - 24 edges
5. `read_json()` - 19 edges
6. `write_json()` - 19 edges
7. `createExploreScene()` - 18 edges
8. `Hike page` - 18 edges
9. `Units` - 17 edges
10. `fmtTemp()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Advice card pipeline (advice.py, DOT fares)` --shares_data_with--> `Data contract (section 4 data files, zod schemas)`  [INFERRED]
  docs/DECISIONS.md → CLAUDE.md
- `Design-rule guard (check-design-rules.mjs)` --implements--> `Design tokens (tokens.css)`  [INFERRED]
  docs/SETUP.md → app/src/styles/README.md
- `Plan 4: real prices, data decisions, cleanup` --conceptually_related_to--> `Pipeline Python requirements`  [INFERRED]
  docs/work/plan-4-data-cleanup.md → pipeline/requirements.txt
- `Phone and tablet layout (wave 2)` --conceptually_related_to--> `Explore screen`  [EXTRACTED]
  docs/DECISIONS.md → CLAUDE.md
- `Month strip day limits` --conceptually_related_to--> `Hike page`  [EXTRACTED]
  docs/DECISIONS.md → CLAUDE.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Walk build to app integration flow** — docs_walks_build_walk, docs_walks_optimize_walk, docs_walks_manifest, docs_walks_profile_export [EXTRACTED 0.95]
- **Raw sources to app data files pipeline** — docs_decisions_crowds_pipeline, docs_decisions_weather_pipeline, docs_decisions_aqi_pipeline, docs_decisions_daylight_pipeline, docs_decisions_hikes_pipeline, docs_decisions_meta_pipeline, claude_data_contract [INFERRED 0.85]
- **Walk to hero clip recording flow** — docs_walk_clips_make_clip, docs_walk_clips_swiftshader, docs_walk_clips_stretch_picker, docs_walk_clips_seamless_loop, docs_walk_clips_hero_clip [EXTRACTED 0.95]
- **Five round-2 plans that run in parallel** — docs_work_plan_1_hike_page, docs_work_plan_2_explore_about, docs_work_plan_3_walks_clips, docs_work_plan_4_data_cleanup, docs_work_plan_5_optimization [EXTRACTED 1.00]
- **Hero clip flow: make_clip, clips.json, HeroClip** — docs_work_plan_3_walks_clips_make_clip_script, docs_work_plan_3_walks_clips_clips_json, docs_work_plan_1_hike_page_heroclip, docs_work_ui_design_plan_hero_clip_contract [EXTRACTED 1.00]
- **Real prices, flip meta.fake, retire generator** — docs_work_plan_4_data_cleanup_real_prices, docs_work_plan_4_data_cleanup_flip_meta_fake, docs_work_plan_4_data_cleanup_retire_fake_generator [EXTRACTED 1.00]
- **Data pipeline from sources to app files** — claude_pipeline, claude_src_nps_visits, claude_src_noaa_ghcn, claude_src_epa_aqi, claude_src_ors, claude_src_dot_fares, claude_hike_month_json, claude_travel_json, claude_cost_json [EXTRACTED 0.95]
- **The three pure-function models** — claude_match_model, claude_tobler_model, claude_trip_cost_model, claude_twins_model [INFERRED 0.85]
- **CI guards that keep repo and docs true** — claude_ci_deploy, claude_check_claude_md, claude_design_check, claude_pipeline_checks [INFERRED 0.75]

## Communities (16 total, 0 thin omitted)

### Community 6 - "Shared UI"
Cohesion: 0.02
Nodes (83): MapBoundary, MapPoint, WheelHike, Props, GearInfo, Props, CloudTransitionProps, WalkSeason (+75 more)

### Community 1 - "Hike page"
Cohesion: 0.03
Nodes (94): Props, Props, Props, Props, Props, Props, Props, Props (+86 more)

### Community 0 - "Explore screen"
Cohesion: 0.04
Nodes (55): SceneHandle, PeakPoint, Projector, SceneCallbacks, Props, lower48(), makeProjector(), peakSize() (+47 more)

### Community 3 - "Models"
Cohesion: 0.03
Nodes (75): TimelineEvent, Limits, Position, FactorResult, TripParams, CostLine, TravelMode, TripCost (+67 more)

### Community 5 - "Shared logic"
Cohesion: 0.01
Nodes (179): Column, FilterState, HikeRow, CloudSchedule, Cell, CalloutIn, Part, QuarterTag (+171 more)

### Community 9 - "Pipeline checks"
Cohesion: 0.02
Nodes (73): CostTests, ProfileTests, TravelTests, base(), built(), noaa_fixtures(), cards(), table() (+65 more)

### Community 11 - "Browser tests"
Cohesion: 0.03
Nodes (13): Bubble, ids, WALK_HTML, DISABLED, SCREENS, SIZES, THEMES, SIZES (+5 more)

### Community 10 - "Data pipeline"
Cohesion: 0.02
Nodes (107): fetch_gsa(), read_json(), _first(), build_cost(), build_partial(), fetch_eia(), _flatten_gsa(), gsa_rates_for_hike() (+99 more)

### Community 12 - "Build, CI and checks"
Cohesion: 0.02
Nodes (87): rng_for(), band(), build_cost(), build_hikes(), build_meta(), build_months(), build_profile(), build_travel() (+79 more)

### Community 2 - "About and states"
Cohesion: 0.40
Nodes (4): About(), go(), SECTIONS, About page

### Community 8 - "Hike catalogue and photos"
Cohesion: 0.09
Nodes (28): closed_months(), read_csv(), clean_html(), cmd_candidates(), cmd_fetch(), cmd_sheets(), commons_query(), download() (+20 more)

### Community 15 - "Product rules"
Cohesion: 0.08
Nodes (13): URL state, Fake data and Work in progress banner, CLAUDE.md drift check (check-claude-md.mjs), Tech stack, Rules every screen follows, CLAUDE.md project context, Hard rules for any agent, Wikimedia Commons photos (+5 more)

### Community 14 - "Decisions and setup"
Cohesion: 0.04
Nodes (8): Phone and tablet layout (wave 2), Month strip day limits, AGENTS.md pointer to CLAUDE.md, Setup guide, README, Design-rule guard (check-design-rules.mjs), cut_to_final.py trims pipeline files to 23 hikes, Errors log

### Community 7 - "3D walks and clips"
Cohesion: 0.13
Nodes (16): make_clip.py, build_walk.py one-command walk build, optimize_walk.py (step D1b), Lossless walk optimization (optimize_walk.py), Walks size and hosting decision, Batching clips 4 at a time via subagents, Hero clip (looping silent recording of a walk), Seamless loop cross-fade (+8 more)

### Community 4 - "Data contract"
Cohesion: 0.27
Nodes (6): Data contract (section 4 data files, zod schemas), hike_month.json, meta.json, travel.json, meta.json publishing (meta.py), hikes.json

### Community 13 - "Round 2 plans"
Cohesion: 0.05
Nodes (59): Data gaps (fares, drive distance, stations, fees, profiles), Placeholder stop photos on trail chart, Remaining data decisions (section G), Dead code and dependency cleanup, Flaky bubbles e2e fix, File ownership map (no overlap between plans), Overflow queue (O1-O6), Cleanup audit (section D) (+51 more)

## Knowledge Gaps
- **57 isolated node(s):** `AGENTS.md pointer to CLAUDE.md`, `3D view (three.js, opt-in)`, `Similar hikes (twins)`, `Stylesheet architecture and fixed import order`, `Adding a theme procedure` (+52 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 413 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Icon()` connect `Shared UI` to `Explore screen`, `Hike page`, `About and states`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **What connects `AGENTS.md pointer to CLAUDE.md`, `3D view (three.js, opt-in)`, `Similar hikes (twins)` to the rest of the system?**
  _57 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Shared UI` be split into smaller, more focused modules?**
  _Cohesion score 0.02335279399499583 - nodes in this community are weakly interconnected._
- **Why does `Difficulty` connect `Shared logic` to `Explore screen`, `Shared UI`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `Hike page` be split into smaller, more focused modules?**
  _Cohesion score 0.02524684414448194 - nodes in this community are weakly interconnected._
- **Should `Explore screen` be split into smaller, more focused modules?**
  _Cohesion score 0.044209702660406885 - nodes in this community are weakly interconnected._
- **Should `Models` be split into smaller, more focused modules?**
  _Cohesion score 0.03295932678821879 - nodes in this community are weakly interconnected._