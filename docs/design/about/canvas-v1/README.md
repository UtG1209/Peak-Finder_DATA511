# About — canvas v1

A review mockup, not app implementation. The design uses the app's tokens and self-hosted fonts, with a real Angels Landing photograph, a large plain headline, numbered ruled sections, a compact contents strip, and a highlighted worked example. Phone stacks the same content into one column. The work-in-progress notice remains visible because `meta.fake` is still true. The cost section explicitly labels current assumptions and unfinished data; it does not suggest all prices are sourced.

## Run and capture

From the repository root, start `python3 -m http.server 8765`, then open `http://127.0.0.1:8765/docs/design/about/canvas-v1/`. HTTP is required because the page fetches the committed JSON. In another terminal run `node docs/design/about/canvas-v1/capture.mjs`. The capture waits for all three dynamic lists before saving screenshots. It produces `desktop-{dark,light}-overview.png` (1440×900), `phone-{dark,light}-overview.png` (390×800), corresponding `-full.png` images, and section views named `-{sources,match,cost,times,limits,advice}.png`. The full images provide continuous coverage where a section exceeds one viewport.

## Evidence and content

- Source names, links, dates, version, and cost-source details are fetched from `app/public/data/meta.json`; all advice claims, findings and links are fetched from `app/public/data/advice.json`.
- The worked example uses `app/public/data/hike_month.json` and the existing match model: July–September median highs 101, 98 and 91°F average to 96.7°F; that is 11.7°F above the 85°F limit, yielding 0 with a 10°F tolerance. The quarter has 0.2 smoky days, yielding 1 against a 3-day limit and 50% overall.
- The photo is `app/public/photos/angels-landing.jpg`, credited in `hikes.json` to Diliff, Wikimedia Commons, CC BY-SA. Formulas, hike time comparison and general definitions come from `About.tsx`. Current data caveats and the $68 meal fallback come from `docs/work/whats-left.md` section C; $60 rental and 25 mpg are in `meta.cost_sources`.
- The mockup summarizes the existing long-form explanations rather than claiming to be the complete final About copy. Plan 4 must resolve or retain the outstanding caveats before implementation.

## Baseline observations

The live baseline screenshots show a narrow text column, a second prominent work-in-progress notice below the global banner, a set of button-like section links, and a long single-column list of source links. On phone, the intro, notice and wrapping navigation fill the first viewport. This proposal introduces hierarchy and scannable ruled rows while keeping the current notice and definitions visible.

## Capture status

The mockup HTML and capture script are ready. Screenshots were generated in the host browser environment after starting the documented local HTTP server. Both themes and viewport sizes were checked; the JSON source, cost, and advice lists populated before capture.
