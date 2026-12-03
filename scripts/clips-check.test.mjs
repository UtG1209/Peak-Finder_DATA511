// Tests for scripts/clips-check.mjs. Run: node --test scripts/clips-check.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkClips, MAX_CLIP_BYTES } from './clips-check.mjs'

// Builds a clips folder and a manifest in a temp dir. sizes: { 'x.webm': bytes }, skip: files to leave out,
// extra: hike ids that have clips but no walk, index: override for clips.json (null = no clips.json).
function build({ hikes = ['a-hike', 'b-hike'], sizes = {}, extra = [], skip = [], index } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'clips-'))
  const manifestPath = join(root, 'manifest.json')
  writeFileSync(manifestPath, JSON.stringify({ walks: Object.fromEntries(hikes.map((h) => [h.replace('-', '_'), { hike_id: h }])) }))
  const clipsDir = join(root, 'clips')
  mkdirSync(clipsDir)
  const idx = {}
  for (const h of [...hikes, ...extra]) {
    const webm = sizes[`${h}.webm`] ?? 1000
    const mp4 = sizes[`${h}.mp4`] ?? 2000
    for (const [ext, n] of [['webm', webm], ['mp4', mp4], ['jpg', 500]]) {
      if (!skip.includes(`${h}.${ext}`)) writeFileSync(join(clipsDir, `${h}.${ext}`), Buffer.alloc(n))
    }
    idx[h] = { webm, mp4 }
  }
  if (index !== null) writeFileSync(join(clipsDir, 'clips.json'), JSON.stringify(index ?? idx))
  return { clipsDir, manifestPath, root }
}

test('a complete, small, matching set passes', () => {
  assert.deepEqual(checkClips(build()), [])
})

test('a clip over 1.5 MB fails', () => {
  const errs = checkClips(build({ sizes: { 'a-hike.webm': MAX_CLIP_BYTES + 1 } }))
  assert.ok(errs.some((e) => /a-hike\.webm/.test(e) && /1\.5 MB/.test(e)), errs.join('\n'))
})

test('a clip of exactly 1.5 MB is allowed', () => {
  assert.deepEqual(checkClips(build({ sizes: { 'a-hike.webm': MAX_CLIP_BYTES } })), [])
})

test('a hike in the manifest with a missing clip file fails', () => {
  const errs = checkClips(build({ skip: ['b-hike.mp4'] }))
  assert.ok(errs.some((e) => /b-hike/.test(e) && /mp4/.test(e)), errs.join('\n'))
})

test('a clip for a hike with no walk fails', () => {
  const errs = checkClips(build({ extra: ['anhinga-trail'] }))
  assert.ok(errs.some((e) => /anhinga-trail/.test(e) && /no walk/.test(e)), errs.join('\n'))
})

test('clips.json out of step with the folder fails', () => {
  const errs = checkClips(build({ index: { 'a-hike': { webm: 1, mp4: 2 } } }))
  assert.ok(errs.some((e) => /clips\.json/.test(e)), errs.join('\n'))
})

test('a missing clips.json fails', () => {
  const errs = checkClips(build({ index: null }))
  assert.ok(errs.some((e) => /clips\.json/.test(e)), errs.join('\n'))
})

test('a missing clips folder fails', () => {
  const args = build()
  rmSync(args.clipsDir, { recursive: true })
  assert.ok(checkClips(args).length > 0)
})
