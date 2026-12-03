// Screenshots of the live app and local design mock-ups for the report. Run from the repo root: node Report/capture.mjs
import { chromium } from '../app/node_modules/@playwright/test/index.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
const site = 'https://utg1209.github.io/Peak-Finder_DATA511/'
const out = fileURLToPath(new URL('./latex/figures/', import.meta.url))
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
const open = async (url, wait = 2000) => { await p.goto(url); await p.reload(); await p.waitForLoadState('networkidle'); await p.waitForTimeout(wait) }
const shot = (n) => p.screenshot({ path: `${out}${n}.png` })
await open(site + '#/?from=SEA&q=3'); await shot('explore-guide')
await open(site + '#/?from=SEA&q=3&temp=55-80&smoke=3&go=1'); await shot('explore-map')
await open(site + '#/hike/angels-landing?from=SEA&q=3'); await shot('hike-hero')
await p.addStyleTag({ content: '.selbar, [class*="selection"] { display: none !important }' })
for (const [i, n] of [[0, 'hike-when'], [2, 'hike-trail'], [3, 'hike-cost']]) await p.locator('.hp-sec').nth(i).screenshot({ path: `${out}${n}.png` })
await open(site + 'walks/angels_landing/index.html?season=summer', 6000)
for (const [i, f] of [[1, 0.06], [2, 0.5], [3, 0.93]]) {
  await p.evaluate((f) => window.scrollTo(0, f * (document.documentElement.scrollHeight - innerHeight)), f)
  await p.waitForTimeout(5000); await shot(`walk-${i}`)
}
for (const [v, f] of [['v3', 'canvas-v3/hike-v3.html'], ['v3b', 'canvas-v3/hike-v3b.html'], ['v4', 'canvas-v4/index.html'], ['v5', 'canvas-v5/index.html'], ['v6', 'canvas-v6/index.html']]) {
  const file = fileURLToPath(new URL(`../docs/design/hike-page/${f}`, import.meta.url))
  if (!existsSync(file)) { console.log('no mock-up', v); continue }
  await open(pathToFileURL(file).href, 2500); await shot(`mock-${v}`)
}
await b.close()
