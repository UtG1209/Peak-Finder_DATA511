# App states · canvas v1

Open `index.html?state=loading&theme=dark` in a browser. Switch `state` to `failed`, `unknown`, `no-match`, `no-city`, or `missing` and `theme` to `light` or `dark`. This is a static design study: controls and links are illustrative, and no app routing or data loading is wired up. It uses the app's token stylesheet and self-hosted fonts.

## States and implementation evidence

- **Loading** — `App.tsx` renders a skeleton and “Loading hikes…” while `useDataset` loads the dataset. The study proposes a larger answer and a second skeleton area.
- **Failed data** — `App.tsx` renders an alert, Retry and About link. `useDataset.ts` reloads on retry. The proposed single plain message hides the raw error; the existing About route is inside the ready-only `HashRouter`, so an About link cannot currently render that page while the data load fails. The implementation needs a data-independent About route or equivalent fallback.
- **Unknown hike** — `Hike.tsx` currently says “We could not find that hike” and links back to the map. The study adds explanatory copy and a prominent return action. This fallback is reached only after the dataset loads.
- **No match** — `Explore.tsx` displays a relaxation, “Allow it,” and ranked nearest misses. The shown scenario is the existing baseline URL `/#/?from=SEA&q=3&temp=0-5&crowd=0&smoke=0&rain=0&go=1`. The seven-hike suggestion is visible in the supplied mobile baseline; the three ranked hikes and scores were checked using the app's `evaluate` function against committed data. Typical Ryan Mountain conditions come from the supplied selected-hike baseline. The mockup shows a focused state, not a literal rendering of the map and filter rail.
- **No home city** — Explore disables max travel time with “Pick a home city to use this”; `HikeHeader.tsx` shows “No home city” for a missing trip cost. The study puts the choice and consequence together. It is a proposed focused view of these existing inline states.
- **Missing factor** — `schema.ts` and `models/match.ts` support missing factors and omit them from the score. The grey “No station within 50 km” cell is a hypothetical missing-data case; it does not assert that a particular current hike lacks a station. The study uses no fabricated measurement or match score.

## Screenshot matrix

`capture.mjs` produces one viewport screenshot per state, theme and size, named `{state}-{theme}-{desktop|phone}.png`: desktop 1440×900 and phone 390×800. The full set comprises 24 PNGs. Captured with the project's installed Playwright Chromium. Visual review caught and fixed a phone CSS issue that had shown the loading state alongside other states; screenshots were recaptured afterward.

The supplied live baselines were inspected at `/private/tmp/plan2-baseline-dark/4-empty-desktop.png` and `4-empty-mobile.png`; light and other screenshots were supplied alongside them. The mockup has not been integrated into the application or tested with keyboard/axe; controls are placeholders for visual review.
