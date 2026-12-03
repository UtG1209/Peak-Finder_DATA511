import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Plan 5 final goal: every one of the 23 hike pages renders at each quarter, desktop and phone, dark and light, with no console error,
// no sideways scroll, and every block present (also with no home city, where the cost block shows its empty message).
const hikes: { id: string; name: string }[] = JSON.parse(readFileSync(new URL('../public/data/hikes.json', import.meta.url), 'utf8'))
const ids = hikes.map((h) => h.id)
const nameOf = new Map(hikes.map((h) => [h.id, h.name]))

for (const [tag, width, height, scheme] of [['desktop dark', 1280, 900, 'dark'], ['phone light', 390, 844, 'light']] as const) {
  test(`all ${ids.length} hikes, every quarter: ${tag}`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.route('**/fonts.googleapis.com/**', (r) => r.abort())
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR_FAILED/.test(m.text())) problems.push(`console: ${m.text()}`) })
    for (const id of ids) {
      for (const q of [1, 2, 3, 4]) {
        await page.goto(`./#/hike/${id}?from=SEA&q=${q}&temp=55-85&go=1`)
        await expect(page.locator('.hp-head h1'), `${id} q${q}`).toBeVisible()
        await expect(page.locator('.hp-head h1'), `${id} q${q} name`).toHaveText(nameOf.get(id)!)
        await expect(page.locator('.hero .shot img'), `${id} q${q} hero photo`).toBeVisible()
        await expect(page.locator('.hero .headline'), `${id} q${q} headline`).not.toBeEmpty()
        await expect(page.locator('.when-q .wq'), `${id} q${q} cards`).toHaveCount(4)
        await expect(page.locator('.wq.on'), `${id} q${q} selected`).toContainText(`Q${q}`)
        await expect(page.locator('.elevchart'), `${id} q${q} profile`).toBeVisible()
        await expect(page.locator('svg.costbars'), `${id} q${q} cost`).toBeVisible()
        const over = await page.evaluate(() => { const box = document.querySelector('.hikepage')!; return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, box.scrollWidth - box.clientWidth) })
        expect(over, `${id} q${q} sideways scroll`).toBeLessThanOrEqual(1)
        // chart labels never sit on top of each other, and the phone month chart opens at its start
        const clashes = await page.evaluate(() => {
          const out: string[] = []
          for (const sel of ['.wc-svg', 'svg.costbars', '.elevchart']) {
            const ts = [...document.querySelectorAll(`${sel} text`)].filter((t) => t.textContent?.trim()).map((t) => ({ t: t.textContent!.trim(), r: t.getBoundingClientRect() })).filter((x) => x.r.width > 0)
            for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
              const a = ts[i].r, c = ts[j].r
              if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) out.push(`${sel}: ${ts[i].t} / ${ts[j].t}`)
            }
          }
          return out
        })
        expect(clashes, `${id} q${q} overlapping chart labels`).toEqual([])
        expect(await page.locator('.wc-scroll').evaluate((el) => el.scrollLeft), `${id} q${q} month chart start`).toBeLessThanOrEqual(1)
        const bar = await page.locator('.selbar').evaluate((el) => el.getBoundingClientRect().height)
        expect(bar, `${id} selection bar height`).toBeGreaterThan(40)
      }
    }
    expect(problems, 'console and page errors').toEqual([])
  })
}

test('no home city and no limits: the page still answers, and the cost block asks for a city', async ({ page }) => {
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort())
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  for (const id of ids) {
    await page.goto(`./#/hike/${id}?q=2&go=1`)
    await expect(page.locator('.hero .headline'), id).toContainText(/No limits set|fit/)
    await expect(page.locator('#cost-h'), id).toBeVisible()
    await expect(page.getByText(/Pick a home city/).first(), id).toBeVisible()
  }
  expect(problems).toEqual([])
})
