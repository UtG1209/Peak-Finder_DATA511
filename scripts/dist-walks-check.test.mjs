// Tests for scripts/dist-walks-check.mjs. Run: node --test scripts/dist-walks-check.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkDistWalks, isBuildFile } from './dist-walks-check.mjs'

function dist(files) {
  const root = mkdtempSync(join(tmpdir(), 'dist-walks-'))
  for (const f of files) {
    const p = join(root, f)
    mkdirSync(join(p, '..'), { recursive: true })
    writeFileSync(p, 'x')
  }
  return root
}

test('build files are recognised by name', () => {
  assert.ok(isBuildFile('BUILD_REPORT.md'))
  assert.ok(isBuildFile('.optimized.json'))
  assert.ok(!isBuildFile('index.html'))
  assert.ok(!isBuildFile('profile.json'))
  assert.ok(!isBuildFile('manifest.json'))
})

test('a clean dist/walks passes', () => {
  assert.deepEqual(checkDistWalks(dist(['a/index.html', 'a/dem/1/2/3.webp', 'a/profile.json', 'manifest.json', '_shared/clouds/mass.webp'])), [])
})

test('BUILD_REPORT.md and .optimized.json anywhere under dist/walks fail', () => {
  const errs = checkDistWalks(dist(['a/index.html', 'a/BUILD_REPORT.md', 'b/.optimized.json', 'b/season/summer/x/BUILD_REPORT.md']))
  assert.equal(errs.length, 3, errs.join('\n'))
  assert.ok(errs.every((e) => /not ship|build file/i.test(e)))
})

test('a missing dist/walks is not an error (SKIP_WALKS builds leave it out)', () => {
  assert.deepEqual(checkDistWalks(join(tmpdir(), 'no-such-dist-walks-folder')), [])
})
