#!/usr/bin/env node
// Builds dist-kit/juni-kit-<JUNI_VERSION>.zip: the juni-kit/ docs plus copies of the working files (paths as in the repo,
// under files/) and an INSTALL.md, so the kit can be handed to another account or machine.   npm run juni:kit
// Also writes juni-kit/VERSION from JUNI_VERSION in walks/_shared/juni/juni.js, and fails if the tracked skill copy
// (docs/juni/juni-walk-SKILL.md) differs from juni-kit/SKILL.md. Needs the `zip` command (macOS and most Linux have it).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const r = p => join(root, p)
const die = m => { console.error('make-juni-kit: ' + m); process.exit(1) }

const version = readFileSync(r('walks/_shared/juni/juni.js'), 'utf8').match(/JUNI_VERSION = '([^']+)'/)?.[1]
if (!version) die('no JUNI_VERSION in walks/_shared/juni/juni.js')
writeFileSync(r('juni-kit/VERSION'), version + '\n')

const skill = readFileSync(r('juni-kit/SKILL.md'), 'utf8')
if (readFileSync(r('docs/juni/juni-walk-SKILL.md'), 'utf8') !== skill) die('docs/juni/juni-walk-SKILL.md differs from juni-kit/SKILL.md: cp juni-kit/SKILL.md docs/juni/juni-walk-SKILL.md')
const local = r('.claude/skills/juni-walk/SKILL.md')
if (!existsSync(local) || readFileSync(local, 'utf8') !== skill) console.warn('note: .claude/skills/juni-walk/SKILL.md is missing or differs (gitignored): mkdir -p .claude/skills/juni-walk && cp juni-kit/SKILL.md .claude/skills/juni-walk/SKILL.md')

// the working files, at their repo paths (folders are copied whole)
const FILES = [
  ['walks/_shared/juni/', 'the 3D Juni: juni.js (all of it, settings at the top), three.min.js (cut r152.2 build, MIT), LICENSE'],
  ['pipeline/walks/patch_walk_juni.py', 'the text patch (4 hooks + load block), --dry-run --check --remove --preflight --all'],
  ['pipeline/walks/test_patch_walk_juni.py', 'its tests (need every walk in walks/manifest.json present)'],
  ['scripts/juni-rollout-preflight.mjs', 'static facts and warnings per walk'],
  ['scripts/verify-juni-walk.mjs', 'browser check, desktop and phone (needs Playwright + Chromium)'],
  ['scripts/juni-teleport.mjs', 'teleportHikes: check, or add one hike id (one-line edit)'],
  ['scripts/juni-core.test.mjs', 'tests of guide-core.js (npm run juni:test)'],
  ['app/public/juni/', 'the 2D guide: juni2d.js, guide-core.js, lines.json (words + teleportHikes), preview.html'],
  ['docs/JUNI.md', 'what Juni is, files, limits'],
  ['docs/juni/ROLLOUT.md', 'rollout facts, preflight table, the 23-walk checklist'],
]
const name = `juni-kit-${version}`, out = r('dist-kit'), stage = join(out, name), zip = join(out, name + '.zip')
rmSync(stage, { recursive: true, force: true }); rmSync(zip, { force: true }); mkdirSync(stage, { recursive: true })
cpSync(r('juni-kit'), stage, { recursive: true })
for (const [p] of FILES) { if (!existsSync(r(p))) die('missing ' + p); cpSync(r(p), join(stage, 'files', p), { recursive: true }) }

writeFileSync(join(stage, 'INSTALL.md'), `# Installing Juni kit ${version}

This zip holds the kit docs (this folder) and, under \`files/\`, copies of the working files at their repo paths, taken
from the repo at \`JUNI_VERSION\` ${version}. It works inside a checkout of the Peak Finder repo (it needs \`walks/\`,
\`walks/manifest.json\` and the walk pages); it is not a standalone app. No secrets and no app data are inside.

## 1. Check what your checkout already has
\`\`\`bash
cd "<REPO>" && grep -o "JUNI_VERSION = '[^']*'" walks/_shared/juni/juni.js
\`\`\`
- Same version as this kit, or newer: the files are already there. Skip step 2; use only the docs (step 3).
- Older, or "No such file": do step 2.

## 2. Copy the files in (only when step 1 said so)
\`\`\`bash
cd "<REPO>" && git status --short          # start clean, so the copy is easy to review and undo
cp -R "<UNZIPPED>/${name}/files/." "<REPO>/"
cd "<REPO>" && git status --short          # review every changed file before keeping it
\`\`\`
Where each one goes (the same path inside the repo):
| path | what |
|---|---|
${FILES.map(([p, w]) => `| \`${p}\` | ${w} |`).join('\n')}
Careful with \`app/public/juni/lines.json\`: it holds the words and \`teleportHikes\` of THIS checkout. If yours already
has one, keep yours (\`git checkout -- app/public/juni/lines.json\`) and add ids with \`node scripts/juni-teleport.mjs add\`.
Not in the kit (they come with the repo): \`pipeline/walks/build_walk.py\` with its \`--juni\` step, the app code that
loads the 2D guide (\`app/src/lib/useJuni.ts\`, the hike page's teleport), and the npm scripts \`juni:kit\`,
\`juni:preflight\`, \`juni:verify\`. Without \`build_walk.py --juni\`, run \`patch_walk_juni.py <walk_id>\` after a build.

## 3. The docs and the Claude Code skill
\`\`\`bash
mkdir -p "<REPO>/juni-kit" && cp "<UNZIPPED>/${name}/"*.md "<UNZIPPED>/${name}/VERSION" "<REPO>/juni-kit/"
mkdir -p "<REPO>/.claude/skills/juni-walk" && cp "<UNZIPPED>/${name}/SKILL.md" "<REPO>/.claude/skills/juni-walk/SKILL.md"
\`\`\`
\`.claude/skills\` is gitignored in this repo, so the skill is per machine; \`docs/juni/juni-walk-SKILL.md\` is the
tracked copy and must stay identical to \`juni-kit/SKILL.md\` (\`npm run juni:kit\` fails otherwise).
In Claude Code the skill is then available as \`juni-walk\` (start a new session after copying).

## 4. Prove it works on this machine
\`\`\`bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py mount_washburn --check     # shared script version ${version}, [ok] mount_washburn
cd "<REPO>" && node scripts/juni-rollout-preflight.mjs mount_washburn                # 1 walks, 0 blocked
cd "<REPO>" && node scripts/verify-juni-walk.mjs mount_washburn --out "$TMPDIR/juni-check"   # PASS mount_washburn (needs app/node_modules/playwright)
\`\`\`
Then follow \`SKILL.md\` for any walk.
`)

// safety: nothing secret, no app data
const all = []
const walk = d => { for (const e of readdirSync(d)) { const f = join(d, e); statSync(f).isDirectory() ? walk(f) : all.push(f.slice(stage.length + 1)) } }
walk(stage)
const bad = all.filter(f => /(^|\/)\.env|credential|secret|\.pem$|\.key$|app\/public\/data\//i.test(f))
if (bad.length) die('refusing to zip: ' + bad.join(', '))

try { execFileSync('zip', ['-qrX', name + '.zip', name], { cwd: out }) } catch (e) { die('the zip command failed or is missing: ' + e.message) }
rmSync(stage, { recursive: true, force: true })
console.log(`${zip}\n${(statSync(zip).size / 1024).toFixed(0)} KB, ${all.length} files, JUNI_VERSION ${version}`)
for (const f of all.sort()) console.log('  ' + f)
