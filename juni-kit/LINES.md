# Changing what Juni says (no code needed)

All of the 2D Juni's words are in one file: `app/public/juni/lines.json`. The 3D Juni on the walk pages cannot read it
(walks never load from `app/`), so her two walk sentences are constants in `walks/_shared/juni/juni.js` (see the end).

## How to edit safely
1. Open `app/public/juni/lines.json` in a plain text editor.
2. Change only the words **between the quotes** after `"first":` or `"returning":`. Keep every `"`, `,`, `{` and `}`.
   Inside a sentence use `'` (as in `I'm`) and never a straight `"`.
3. Save, then check the file still reads as JSON and the guide tests pass:
   ```bash
   cd "<REPO>" && node -e "JSON.parse(require('fs').readFileSync('app/public/juni/lines.json','utf8')); console.log('lines.json ok')" && npm run juni:test
   ```
   A broken file does not crash anything, but Juni then says nothing anywhere.
4. Never reformat or rewrite the whole file (an editor's "format document", a script that writes `JSON.stringify` of
   it): other people edit it too and the one-line entries are kept on purpose. `teleportHikes` is changed only with
   `node scripts/juni-teleport.mjs add <hike-id>`.
Keep lines short (one or two short sentences), friendly, and never the only place an instruction appears.
Her own catchphrases (ours, not from any show) are woven into the lines: "TWEET! Trail time!" (landing, she blows her whistle),
"Which way? Let me check the compass." (choice), "Map out!" (Explore step 0, map pose), "Let's make today a good trail day."
and "Boots on, spirits up!" (Show hikes), "Map check, compass check, snack check!", "One step, one view." and "Look at us up here!"
(random selector, summit pose). `npm run juni:test` checks the landing, choice, ready and landed ones stay in place.

## The fields of one entry
`"page.step": { "first": "...", "returning": "...", "burst": true, "sr": false }`
- `first`: said on a visitor's first visit (before `pf-juni-seen` is set in localStorage).
- `returning`: said on a returning visitor's first speak of a session (a string, or an array of variants: one is picked at random); when missing, `first` is used.
- `again`: an ARRAY of 3 to 5 variants (each at most 90 characters, tested). Said when the step already spoke this session (Back button, going to another page and returning), so she is never silent on a revisit. One is picked at random and never the same text as the last one said for that key. Without `again` she stays silent on a revisit.
  Rules: warm, playful, different meaning each, no data values. A revisit line is rate limited (one per 4 s per page), skipped while the user types or drags, and replayed once when a page is restored from the back/forward cache.
- `burst: true`: a jagged shout balloon instead of the round bubble.
- `sr: false`: screen readers do not hear it, because the page already says the same thing. Default is heard.
- Each step speaks its `first` or `returning` text once per visit, then `again` variants on revisits; nudges at most twice per page. Muted (`localStorage['pf-juni'] = 'off'`) = silent.

## Every key and where it is used (as of 2026-12-09)
| key | page | when | used in |
|---|---|---|---|
| `landing` | landing | she falls in and points at **Start hiking** | `app/public/flow/landing/landing.js` |
| `choice.intro` | choice | hands up at the signpost after the line draws in | `app/public/flow/choice/choice.js` |
| `choice.find`, `choice.random` | choice | hovering or focusing an arm (Find your own / random) | `choice.js` (`'choice.' + arm`) |
| `random.spin` | random selector | while the ring spins | `app/public/flow/random/juni-hook.js` |
| `random.landed` | random selector | when it lands, pointing at **Open this hike** | `juni-hook.js` |
| `random.nudge` | random selector | one idle nudge | `juni-hook.js` |
| `explore.step0`, `explore.step1`, `explore.step2` | Explore | guided start: home city, quarter, limits | `app/src/screens/Explore/Explore.tsx` (`` `explore.step${stage}` ``) |
| `explore.ready` | Explore | at **Show hikes** | `Explore.tsx` |
| `explore.picked`, `explore.picked.nudge` | Explore | a hike is picked: beside **Open this hike**, one nudge | `Explore.tsx` |
| `explore.waiting` | Explore | idle after Show hikes, nothing picked | `Explore.tsx` |
| `hike.intro` | hike page | standing at the hero, pointing at the 3D tag | `app/src/screens/Hike/HikeHeader.tsx` |
| `hike.point` | hike page | idle nudge at "Walk this trail in 3D" | `HikeHeader.tsx` |
| `hike.when`, `hike.route`, `hike.cost`, `hike.similar` | hike page | teasers for the four sections | `HikeHeader.tsx` |
| `hike.teleport` | hike page | the teleport lead-in on the walk click (hikes in `teleportHikes`) | `app/src/screens/Hike/heroLinks.ts`, default in `app/public/juni/juni2d.js` |
| `walk.landed` | (none) | kept for reference: the walk's own "Landed!" text is a constant in `juni.js` | not read by any code |
| `teleportHikes` (not a line) | hike page | hike ids whose walk click plays the teleport | `juni2d.js` -> `guide-core.js` `canTeleport` |
| `about` (not a line) | | a note for editors | not read |
The app is still being worked on, so confirm the list before relying on it:
```bash
cd "<REPO>" && grep -rnoE "'(landing|choice\.[a-z]+|random\.[a-z]+|explore\.[a-z.]+|hike\.[a-z]+|walk\.[a-z]+)'|explore\.step" app/src app/public/flow app/public/juni/juni2d.js
```
A key in the file that no code uses is harmless; a key the code uses that is missing makes her silent at that step.
Adding a NEW key needs a code change in the page that says it (not a wording task).

## The 3D Juni's words (walk pages)
In `walks/_shared/juni/juni.js`, near the top: `LANDED` ("Landed! Scroll and I'll walk it with you.", after the hike
page's teleport) and `TELEPORTED` ("Teleported in! Scroll and I'll walk it with you.", any other load). Keep `LANDED`
the same as `walk.landed` in `lines.json`. Stop bubbles take each checkpoint card's own title and first sentence (the
walk page's text), plus a sound word from `WOWS`. Changing `juni.js` is a code change: bump `JUNI_VERSION`, re-patch and
re-verify every patched walk (`README.md`, "VERSION and bumping"); `verify-juni-walk.mjs` looks for "Landed" and
"Teleported in", so keep those words.
