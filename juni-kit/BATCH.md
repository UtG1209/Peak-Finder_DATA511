# Leading a batch: five subagents at a time

Use this when Juni goes onto many walks at once (the rollout: 22 walks = batches of 5, 5, 5, 5, 2). The lead does not
patch walks itself; it picks, prompts, reads reports, and does the shared edits (`teleportHikes`, `STATUS.md`) alone.
Roll out only when the user has said go.

## 1. Before the first batch (lead)
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py --all --dry-run     # [would] = to do, [ok] = done, [DIFFERS] = handle alone
cd "<REPO>" && node scripts/juni-rollout-preflight.mjs --all                  # every walk's row + warnings, exit 0 = none blocked
cd "<REPO>" && python3 pipeline/walks/test_patch_walk_juni.py                 # OK
```
Pick the walks: every `[would]` id. Any `[DIFFERS]` or `BLOCKED` walk is left out of the batches and reported to the
user. Put walks with many warnings (loops, unusual camera, hold above 40%) in different batches so one batch does not
carry all the odd ones.

## 2. Allocation for one batch
| slot | port (batch 1, 3, 5) | port (batch 2, 4) | scratch |
|---|---|---|---|
| 1 | 5311 | 5316 | `$TMPDIR/juni-check/<walk_id>` |
| 2 | 5312 | 5317 | same pattern |
| 3 | 5313 | 5318 | |
| 4 | 5314 | 5319 | |
| 5 | 5315 | 5320 | |
Never 4173, 5199, 5301, 5321, 4393. Check a port is free first: `lsof -iTCP:5311 -sTCP:LISTEN` (no output = free).
A busy port: give the subagent another free one in 5311 to 5320, never stop the holder.

## 3. File ownership (who may write what)
| who | may write | must not write |
|---|---|---|
| subagent for walk X | `walks/X/index.html` (only via `patch_walk_juni.py X`), `$TMPDIR/juni-check/X/` | everything else: other walks, `walks/_shared/`, `app/` (incl. `lines.json`), `scripts/`, `pipeline/`, docs, `juni-kit/` |
| lead | `app/public/juni/lines.json` (only via `juni-teleport.mjs add`), `juni-kit/STATUS.md`, `docs/juni/ROLLOUT.md` checklist | walk pages (the subagents do them) |
A walk that needs a code change (in `juni.js`, the patch, the verify script) is reported and left; the lead fixes the
shared code after the batch, bumps `JUNI_VERSION` if the change touches hooks or holds, and re-runs that walk.

## 4. Spawn
Five subagents in one message, each with the prompt in `SUBAGENT_PROMPT.md` filled in (repo path, walk id, hike id,
port). They run in parallel; each runs one browser check, so at most 5 browsers at once. Expect 5 to 10 minutes
per subagent (verify alone 2 to 5 minutes; software-rendered Chromium is slow, and five at once slow each other down).
Wait for all five reports before anything else.

## 5. Merge each report (lead)
For each report (shape in `REPORT_TEMPLATE.md`):
1. `PASS` line present and `issues: none` (or only report-only items from RUNBOOK section 7): accept.
2. Re-check the page on disk, cheap and independent of the subagent: `cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py <walk_id> --check`.
3. Open at least `2_stop.png`, `8_end.png` and `9_phone_end.png` yourself.
4. Accepted: `cd "<REPO>" && node scripts/juni-teleport.mjs add <hike-id>`; tick `STATUS.md` (patched, verified date, teleport).
5. `FAIL`, a crash, or an issue that is not report-only: do NOT add the id. Keep the walk patched (harmless: the walk
   works and the hike page opens it plainly) or `--remove` it if the walk looks broken, and list it for the user.

## 6. After each batch (lead)
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py --all --check | grep -v "^\[ok\]"     # only unpatched walks listed
cd "<REPO>" && node scripts/juni-teleport.mjs check                                             # ok
cd "<REPO>" && git status --short walks app/public/juni                                           # only the batch's pages + lines.json changed
lsof -iTCP -sTCP:LISTEN -P | grep -E ":53(1[1-9]|20) "                                            # no server left on 5311-5320
```
A server left behind by a subagent: stop it only if its pid is in that subagent's `server.pid`.
Then the next batch.

## 7. After all batches (lead)
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py --all --check
cd "<REPO>" && python3 pipeline/walks/test_patch_walk_juni.py && python3 pipeline/walks/build_walk.py --verify-all
cd "<REPO>" && npm run check
```
Then update `docs/JUNI.md` (status line), `CLAUDE.md` section 8 (which walks have Juni) and `docs/juni/ROLLOUT.md`,
and ask the user before committing. The hero clips on the hike pages were recorded without Juni; re-recording is a
separate job.
