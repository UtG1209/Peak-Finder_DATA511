# Juni kit

Everything needed to put **Juni** (the 3D explorer who walks a walk page as you scroll: checkpoint comic bubbles,
scroll hold at each stop, third-person camera, sky-fall arrival on every load) on any Peak Finder walk, and to give its
hike the **teleport lead-in** on the hike page (the 2D Juni's line and flash before the walk opens).

Per walk it is: a static preflight, a text patch (4 one-line hooks + one load block, never a tile step), a browser
check on desktop and phone, a look at the screenshots, and only then the hike id in `teleportHikes`.

## Quick start (one walk, from the repo root)
```bash
node scripts/juni-rollout-preflight.mjs <walk_id>                 # facts + warnings, exit 1 = blocked
python3 pipeline/walks/patch_walk_juni.py <walk_id>               # the text patch, then: ... <walk_id> --check
node scripts/verify-juni-walk.mjs <walk_id> --out "$TMPDIR/juni-check"   # desktop + phone, ends with PASS/FAIL
node scripts/juni-teleport.mjs add <hike-id>                      # LAST, only after PASS
```
Agents: follow `SKILL.md` literally. People: `RUNBOOK.md`.

## Files in this folder
| File | Read it when |
|---|---|
| `SKILL.md` | the Claude Code skill `juni-walk` (copy to `.claude/skills/juni-walk/SKILL.md`); one walk, step by step |
| `RUNBOOK.md` | the same procedure for a person, with what "good" looks like and the per-walk exceptions |
| `BATCH.md` | you lead five subagents at a time over many walks |
| `SUBAGENT_PROMPT.md`, `REPORT_TEMPLATE.md` | the exact prompt a lead sends, the exact report a subagent returns |
| `PITFALLS.md` | something failed or looks wrong |
| `NEW_HIKE.md` | a brand-new hike's walk is being built (e.g. Old Rag) |
| `LINES.md` | you want to change what Juni says (no code) |
| `CHECKLIST.md` | one page of tick boxes per walk |
| `STATUS.md` | which walks have Juni; update it after each walk |
| `VERSION` | the `JUNI_VERSION` of `walks/_shared/juni/juni.js` this kit was built from |

## The zip
`npm run juni:kit` builds `dist-kit/juni-kit-<VERSION>.zip`: these docs plus copies of the working files, so it can be
handed to another account or machine. `INSTALL.md` inside the zip says where each file goes.

## VERSION and bumping
`VERSION` is written by `npm run juni:kit` from `JUNI_VERSION` in `walks/_shared/juni/juni.js`. Bump `JUNI_VERSION`
(format `YYYY-MM-DD.N`) whenever `juni.js` changes its hooks, hold rules or anything a patched page relies on. Then:
`python3 pipeline/walks/patch_walk_juni.py --all --check` lists every patched page as `[STALE]`; re-run
`patch_walk_juni.py <walk_id>` on each (it replaces the block in place), verify each again, and rebuild the zip.
