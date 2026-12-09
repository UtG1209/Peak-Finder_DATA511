# The prompt a lead sends to each subagent

Copy the block, replace the four `{...}` values, send. Nothing else is needed: the skill holds the procedure.

```
Put Juni on ONE walk in the Peak Finder repo and verify it. Follow juni-kit/SKILL.md literally, Steps 0 to 7 and 9
(skip Step 8: the lead adds teleportHikes).

Repo (your <REPO>): {/absolute/path/to/repo}
Walk id: {walk_id}        Hike id: {hike-id}        Port: {5311}
Scratch folder: $TMPDIR/juni-check/{walk_id}

Rules: edit only walks/{walk_id}/index.html and only through pipeline/walks/patch_walk_juni.py. Do not edit
walks/_shared/, app/ (lines.json included), scripts/, pipeline/, docs/, juni-kit/ or any other walk. Start and stop
only the server you start on your port; never stop anything else. Run one browser check at a time. If something needs
a code change, or a step says STOP, stop and report. Do not commit. Your shell forgets cd between calls: start every
command with cd "{/absolute/path/to/repo}" &&. Give the verify command a 600000 ms timeout.

Reply with exactly the report in juni-kit/REPORT_TEMPLATE.md and nothing else.
```
