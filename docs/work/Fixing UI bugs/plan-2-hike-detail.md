# Fix 2: Hike detail chart, trail controls and monthly cost view

**Estimate: 7 hours for Hike-page UI plus monthly source research.** Area: Plan 1 (Hike page). Target branch: `plan2-explore`.
**Owns:** `app/src/screens/Hike/**`, Hike-page CSS and browser specs for the items below. The entry-transition removal also owns the Hike-only use of `app/src/components/CloudTransition.tsx` and its CSS.
**Monthly cost gate:** use 2015–2024, excluding 2020. Do not publish the monthly chart until exact monthly prices are available for every variable input; do not derive monthly values from quarterly prices or price indexes. No browser-side API calls; source APIs run through the pipeline only.
**Do not touch:** Explore ranking/map behavior, `walks/**` layout, or other people’s Spin the Wheel work.

## Decisions

- On the When section, keep the selected-quarter bounding box around the temperature data visible above the chart content.
- Keep Back and Forward at a reserved, anchored position inside the stop card as checkpoint photos and text change; do not fix them to the viewport.
- Remove the extra text the user identified around the quarter comparison: “The same start time in every quarter” and the standard-model methodology paragraph below the chart. The user later requested removing the On-the-trail quarter table and its toggle altogether. Keep the elevation profile, scrubber, daylight band, and current-quarter verdict. Do not remove other tables.
- Remove the final “Walk it in 3D” match-cut section only. Preserve the Hike hero and facts-band links that open the walk.
- Remove clouds both ways: no cloud overlay before opening a walk, no cloud intro on arrival, and no reverse cloud effect when returning. Preserve direct navigation, walk Back behavior, and Hike scroll restoration.
- Exclude the Fahrenheit/Celsius control; the user asked to ignore that point.
- Add a line chart below the quarterly cost bars. When a cost segment is selected, plot that selected category across the three months of that quarter. Recompute for the current hike, city, travellers, nights, and travel mode. Do not use a donut or a monthly bar chart.
- Keep existing quarter-level costs and charts. Add a separate month-keyed `cost_month.json` dataset only after exact monthly sources are available for every variable cost input through official/public data or APIs. Apply official fixed fees in each applicable month and calculate the existing 15% buffer from that month’s subtotal. Do not invent values or silently reuse quarterly values for a missing variable input. The user chose to keep the monthly chart blocked until the exact monthly prices are found.

## Tasks

### Source research result (2026-12-03)

- BTS reports airfare quarterly for the selected period; its monthly DB1C collection begins in July 2025. Exact monthly airfare values for 2015–2024 remain unavailable from this source. [BTS O&D data](https://www.bts.gov/topics/airlines-and-airports/origin-and-destination-survey-data)
- BLS publishes a monthly rental-car price index, but not an average daily rental price. It cannot directly supply `car_per_day`. [BLS CPI average prices](https://www.bls.gov/cpi/factsheets/average-prices.htm)
- Per the user's decision, keep the monthly chart blocked until exact month-level price values are available for every variable input. The rest of the Hike UI work can proceed.

### 1. Prepare and verify monthly cost data (Plan 4 dependency)

- [x] Research source-native monthly data for fares and rental costs against the chosen period. BTS airfare records are quarterly before July 2025; BLS publishes a rental-car index, not an average daily rental price. Exact monthly price sources remain an open gate.
- [ ] Through the pipeline, add `cost_month.json` with one row per hike, city, and calendar month (1–12), retaining the current quarter-level `cost.json` for existing consumers. Add the corresponding schema, loader, generated source metadata, and validation tests. Never hand-edit generated `app/public/data/*.json`.
- [ ] Keep each month row’s numeric inputs aligned with the current cost row (`fare_one_way`, `car_per_day`, `drive_mi`, `gas_per_gal`, `mpg`, `lodging_per_night`, `meals_per_day`, `entry_fee_vehicle`, `permit_fee`), replacing `quarter` with `month`; store source labels, details, URLs, and as-of dates in the existing metadata contract.
- [ ] Keep fixed official park fees constant for months when the fee applies; calculate the buffer as 15% of the monthly subtotal. If research/API calls still cannot provide a monthly value for a variable input, pause the chart release and report the source gap instead of interpolating.
- [ ] Verify: pipeline tests, `npm run validate:data`, and a coverage check for all hikes/cities/months and each variable input; source labels and as-of dates are present.

### 2. Fix the When and On the trail UI

- [x] Raise the selected-quarter temperature bounding box above the chart layers and preserve its position when Q1–Q4 changes.
- [x] Reserve a stable footer position for Back/Forward within the stop card.
- [x] Remove the quoted extra text and the On-the-trail quarter table plus its toggle; keep the elevation profile, scrubber, daylight band, current-quarter verdict, and remove the final MatchCut section. Preserve the Hike hero/facts walk entry points.
- [x] Remove entry and return cloud overlays from the Hike app and every walk; direct navigation and Hike scroll restoration remain.
- [x] Update `CLAUDE.md` for the shorter Hike page and direct, cloud-free walk entry/return.
- [x] Verify: Hike browser tests at desktop and phone; exercise Q4, multiple checkpoints with different text lengths, opening a walk, and returning from it.

### 3. Add the month-cost line chart

- [ ] On cost-segment selection, draw one line for that selected category over the three calendar months in the selected quarter. **Blocked until exact monthly transport prices are available for 2015–2024, excluding 2020.** Update the series when the hike, quarter, city, party size, nights, or mode changes.
- [ ] Keep the quarterly stacked bars, existing line-item/source details, and current cost controls. Add an accessible text/table equivalent for the three plotted month values and identify the source/cadence for each series.
- [ ] Verify: unit tests for month-to-quarter mapping and monthly recalculation; browser tests select lodging and another multi-month-varying category, switch quarters, and change trip controls; no chart appears with fabricated/fallback monthly inputs.

## Acceptance

The selected quarter’s temperature box is unobscured; stop controls do not shift; the specified extra copy is removed; the On-the-trail quarter table and toggle are absent while the elevation profile, scrubber, daylight band, and current-quarter verdict remain; the Hike page ends without the match-cut walk section but keeps its earlier walk links; entering and returning from a walk has no cloud overlays and preserves navigation. The monthly cost chart remains out until every displayed variable price has an exact monthly source for the chosen period; quarterly costs remain intact meanwhile.
