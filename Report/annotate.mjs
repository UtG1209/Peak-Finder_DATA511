// The annotated course-concept screenshots of the Hike page (Figure 8b and 8c, concept2.jpg and concept3.jpg) from the
// live app. Run from the repo root: node Report/annotate.mjs
import { chromium } from '../app/node_modules/@playwright/test/index.mjs'
import { fileURLToPath } from 'node:url'

const site = 'https://utg1209.github.io/Peak-Finder_DATA511/'
// the same state as the Hike page screenshots in Figure 11, so every Angels Landing figure shows the same limits and cost
const state = 'from=SEA&q=3&temp=55-80&smoke=3'
const out = fileURLToPath(new URL('./latex/figures/', import.meta.url))
const SIZE = 800 // CSS px; the saved image is twice this
const MINT = '#80cda1'
const CANVAS = '#181715'

const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1440, height: 2000 }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce' })
await p.goto(`${site}#/hike/angels-landing?${state}`)
await p.reload()
await p.waitForLoadState('networkidle')
await p.waitForTimeout(2500)
await p.addStyleTag({ content: '.selbar, [class*="selection"] { display: none !important }' })

// Each target is [selector, which point of its box, which match (default the first, -1 the last)].
const figures = [
  {
    file: 'concept2', section: 0,
    labels: [
      { text: 'Mackinlay: position', x: 560, top: true, target: ['hottestDot', 'centre'] },
      { text: 'Small multiples', x: 150, top: false, target: ['text.wc-t:text-is("Daylight h")', 'bottom'] },
      { text: 'Pre-attentive pop-out', x: 520, top: false, target: ['text.wc-ta.wc-b', 'bottom', -1] },
    ],
  },
  {
    file: 'concept3', section: 2,
    labels: [
      { text: 'Mackinlay: length', x: 200, top: true, target: ['.sp-stacks li.mine .sp-seg', 'centre'] },
      { text: 'Tufte: lie factor 1 (bars)', x: 560, top: true, target: ['.sp-stacks li.mine .sp-stack', 'right'] },
      { text: 'Own scale per row', x: 330, top: false, target: ['.sp-rows .sp-range', 'bottom', 1] },
      { text: 'Tufte: words with numbers', x: 600, top: false, target: ['section.receipt', 'bottom'] },
    ],
  },
]

const pointOf = (box, where) => {
  if (where === 'right') return { x: box.x + box.width, y: box.y + box.height / 2 }
  if (where === 'bottom') return { x: box.x + box.width / 2, y: box.y + box.height }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

for (const f of figures) {
  const sec = p.locator('.hp-sec').nth(f.section)
  await sec.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.waitForTimeout(1200)
  // the section's box stops short of the chart's last rows, so clip to the lowest visible thing inside it
  const box = await sec.evaluate((el) => {
    const r = el.getBoundingClientRect()
    let bottom = r.bottom
    for (const d of el.querySelectorAll('*')) {
      const dr = d.getBoundingClientRect()
      if (dr.width > 0 && dr.height > 0 && getComputedStyle(d).visibility === 'visible') bottom = Math.max(bottom, dr.bottom)
    }
    return { x: r.x, y: r.y, width: r.width, height: bottom - r.y + 12 }
  })
  const targets = []
  for (const l of f.labels) {
    const [sel, where, nth = 0] = l.target
    let t
    if (sel === 'hottestDot') {
      // the hottest month's dot: the temperature dot drawn highest on the chart
      const dots = sec.locator('circle.wc-dot')
      const boxes = await dots.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }))
      t = boxes.reduce((a, c) => (c.y < a.y ? c : a))
    } else {
      const all = sec.locator(sel)
      t = await (nth === -1 ? all.last() : all.nth(nth)).boundingBox()
    }
    if (!t) throw new Error(`${f.file}: no element for ${sel}`)
    const pt = pointOf(t, where)
    targets.push({ x: pt.x - box.x, y: pt.y - box.y })
  }
  const shot = (await p.screenshot({ clip: box })).toString('base64')

  const margin = { top: 70, bottom: 70, side: 24 }
  const scale = Math.min((SIZE - 2 * margin.side) / box.width, (SIZE - margin.top - margin.bottom) / box.height)
  const w = box.width * scale
  const h = box.height * scale
  const ox = (SIZE - w) / 2
  const oy = margin.top + (SIZE - margin.top - margin.bottom - h) / 2

  await p.evaluate(({ shot, labels, targets, w, h, ox, oy, scale, SIZE, MINT, CANVAS }) => {
    const wrap = document.createElement('div')
    wrap.id = 'annot'
    wrap.style.cssText = `position:fixed;inset:0 auto auto 0;width:${SIZE}px;height:${SIZE}px;z-index:99999;background:${CANVAS};font-family:var(--font-body);`
    const svg = labels.map((l, i) => {
      const tx = ox + targets[i].x * scale
      const ty = oy + targets[i].y * scale
      const ly = l.top ? 54 : SIZE - 54
      return `<line x1="${l.x}" y1="${ly}" x2="${tx}" y2="${ty}" stroke="${MINT}" stroke-width="2"/><circle cx="${tx}" cy="${ty}" r="6" fill="${CANVAS}" stroke="${MINT}" stroke-width="2.5"/>`
    }).join('')
    const boxes = labels.map((l) => {
      const pos = l.top ? 'top:18px' : `top:${SIZE - 54}px`
      return `<div style="position:absolute;${pos};left:${l.x}px;transform:translateX(-50%);background:${MINT};color:#10140f;font-weight:600;font-size:21px;line-height:1;padding:8px 13px;white-space:nowrap;">${l.text}</div>`
    }).join('')
    wrap.innerHTML = `<img src="data:image/png;base64,${shot}" style="position:absolute;left:${ox}px;top:${oy}px;width:${w}px;height:${h}px;">`
      + `<svg width="${SIZE}" height="${SIZE}" style="position:absolute;inset:0">${svg}</svg>${boxes}`
    document.body.appendChild(wrap)
  }, { shot, labels: f.labels, targets, w, h, ox, oy, scale, SIZE, MINT, CANVAS })
  await p.waitForTimeout(300)
  await p.screenshot({ path: `${out}${f.file}.jpg`, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: SIZE, height: SIZE } })
  await p.evaluate(() => document.getElementById('annot').remove())
}
await b.close()
