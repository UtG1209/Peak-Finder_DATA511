import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { checkIds } from './make-flow-data.mjs'

const ids = JSON.parse(readFileSync(new URL('../app/public/data/hikes.json', import.meta.url), 'utf8')).map((h) => h.id)

test('flow data hike ids equal hikes.json', () => assert.deepEqual(checkIds(ids), []))

test('a hike added to or removed from hikes.json is reported', () => {
  assert.ok(checkIds([...ids, 'old-rag']).some((p) => p.includes('random hikes')))
  assert.ok(checkIds(ids.filter((id) => id !== 'half-dome')).some((p) => p.includes('landing hikes not in hikes.json: half-dome')))
})
