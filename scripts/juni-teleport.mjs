#!/usr/bin/env node
// teleportHikes in app/public/juni/lines.json: list, check, or add ONE hike id, editing only that one line.
//   node scripts/juni-teleport.mjs check            every listed id has a walk in walks/manifest.json carrying the Juni block
//   node scripts/juni-teleport.mjs add <hike-id>    add it (refused unless its walk is patched); the rest of the file is untouched
// Run it only after verify-juni-walk.mjs printed PASS for that walk. Exit 1 on any problem.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const linesFile = join(root, 'app/public/juni/lines.json')
const [cmd, id] = process.argv.slice(2)
if (!['check', 'add'].includes(cmd) || (cmd === 'add' && !id)) { console.error('usage: juni-teleport.mjs check | add <hike-id>'); process.exit(2) }

const walks = JSON.parse(readFileSync(join(root, 'walks/manifest.json'), 'utf8')).walks
const walkOf = h => Object.keys(walks).find(w => walks[w].hike_id === h)
const patched = w => { const f = join(root, 'walks', w, 'index.html'); return existsSync(f) && readFileSync(f, 'utf8').includes('<!-- walk juni -->') }
const text = readFileSync(linesFile, 'utf8')
const list = JSON.parse(text).teleportHikes || []
const problem = h => { const w = walkOf(h); return !w ? `${h}: no walk in walks/manifest.json has this hike id` : !patched(w) ? `${h}: walks/${w}/index.html has no Juni block (run patch_walk_juni.py ${w} and verify first)` : '' }

if (cmd === 'check') {
  const bad = list.map(problem).filter(Boolean)
  console.log(`teleportHikes: ${list.length} ids (${list.join(', ') || 'none'})`)
  for (const b of bad) console.log('  PROBLEM ' + b)
  console.log(bad.length ? 'FAIL' : 'ok: every id has a patched walk')
  process.exit(bad.length ? 1 : 0)
}
if (list.includes(id)) { console.log(`${id} is already in teleportHikes: nothing changed`); process.exit(0) }
if (problem(id)) { console.error('refused: ' + problem(id)); process.exit(1) }
const re = /("teleportHikes"\s*:\s*\[)([^\]]*)\]/
if (!re.test(text)) { console.error('refused: no one-line "teleportHikes": [...] in lines.json; add the id by hand'); process.exit(1) }
const out = text.replace(re, (_, head) => head + [...list, id].map(x => JSON.stringify(x)).join(', ') + ']')
JSON.parse(out)   // never write a broken file
writeFileSync(linesFile, out)
console.log(`added ${id}: teleportHikes now ${list.length + 1} ids`)
