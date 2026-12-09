# Report a subagent returns (exactly four lines)

```
PASS|FAIL <walk_id>: <the rest of verify's summary line, pasted unchanged>
shots: <absolute path of $TMPDIR/juni-check/<walk_id>>
preflight: <the walk's preflight WARNINGS lines, joined with "; ", or none>
issues: <screenshot file + what is not "good" (SKILL.md Step 7), any STOP hit, anything odd, or none>
```

Example:
```
PASS anhinga_trail: 26 checks, desktop + phone, 0 warnings | shots /var/folders/xx/T/juni-check/anhinga_trail
shots: /var/folders/xx/T/juni-check/anhinga_trail
preflight: stops 230 m apart, closer than 2x hold (320 m): bubbles will chain; holds are 41% of the scroll (320 m of 790 m): short trail or many stops, check the feel; short trail (470 m): check Juni size and zoom 16
issues: 2_stop.png bubble covers the top line of the story card on desktop
```
If a step said STOP, the first line is `FAIL <walk_id>: stopped at Step <n>: <what it printed>`.
