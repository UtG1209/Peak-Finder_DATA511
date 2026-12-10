import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { checkCounts, checkIds } from './make-flow-data.mjs'

const ids = JSON.parse(readFileSync(new URL('../app/public/data/hikes.json', import.meta.url), 'utf8')).map((h) => h.id)

test('flow data hike ids equal hikes.json', () => assert.deepEqual(checkIds(ids), []))

test('a hike added to or removed from hikes.json is reported', () => {
  assert.ok(checkIds([...ids, 'old-rag']).some((p) => p.includes('random hikes')))
  assert.ok(checkIds(ids.filter((id) => id !== 'half-dome')).some((p) => p.includes('landing hikes not in hikes.json: half-dome')))
})

test('flow files carry no hard-coded hike or park count that differs from hikes.json', () => {
  const hk = JSON.parse(readFileSync(new URL('../app/public/data/hikes.json', import.meta.url), 'utf8'))
  const parks = new Set(hk.map((h) => h.park_code)).size
  assert.deepEqual(checkCounts(hk.length, parks), [])
  assert.equal(checkCounts(24, 18, [['x.js', 'of 23 hikes fit Q1']]).length, 1)
  assert.equal(checkCounts(24, 18, [['x.html', '24 hikes in 17 national parks']]).length, 1)
  assert.equal(checkCounts(24, 18, [['x.html', '24 hikes in 18 parks']]).length, 0)
})
