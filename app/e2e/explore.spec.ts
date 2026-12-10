import { expect, test, type Page } from '@playwright/test'
import { HIKE_COUNT } from './helpers'

// The Explore screen end to end, in a real browser against the production build:
// quarter changes the count, a bubble opens its hike, Back returns to the same map view,
// hover links map and list, the selector link navigates, units and Share link work, the empty state offers its fix.
test.beforeEach(async ({ page }) => {
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort())
})

interface Bubble { id: string; x: number; y: number }

/** Pixel position (page coordinates) of the first bubble that fits, found through the map's own projection. */
async function firstBubble(page: Page): Promise<Bubble> {
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map?: { loaded: () => boolean; getSource: (s: string) => unknown } }).__map
    return !!m?.loaded() && !!m.getSource('hikes')
  })
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => unknown[] } }).__map
    return m.querySourceFeatures('hikes').length > 0
  })
  // peaks are symbols, placed a moment after load: wait until one can really be hit at its pixel
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: { greyed: boolean }; geometry: { coordinates: [number, number] } }[]; project: (c: [number, number]) => { x: number; y: number }; queryRenderedFeatures: (p: [number, number], o: { layers: string[] }) => unknown[] } }).__map
    const f = m.querySourceFeatures('hikes').find((x) => !x.properties.greyed)
    if (!f) return false
    const p = m.project(f.geometry.coordinates)
    return m.queryRenderedFeatures([p.x, p.y], { layers: ['hikes'] }).length > 0
  })
  const box = (await page.locator('#mapPane .us-map').boundingBox())!
  const b = await page.evaluate(() => {
    const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: { id: string; greyed: boolean }; geometry: { coordinates: [number, number] } }[]; project: (c: [number, number]) => { x: number; y: number } } }).__map
    const f = m.querySourceFeatures('hikes').find((x) => !x.properties.greyed)!
    const p = m.project(f.geometry.coordinates)
    return { id: String(f.properties.id), x: p.x, y: p.y }
  })
  return { id: b.id, x: box.x + b.x, y: box.y + b.y }
}
const mapCentre = (page: Page) => page.evaluate(() => {
  const c = (window as unknown as { __map: { getCenter: () => { lng: number; lat: number }; getZoom: () => number } }).__map
  return { lng: c.getCenter().lng, lat: c.getCenter().lat, zoom: c.getZoom() }
})
const fitCount = async (page: Page) => Number((await page.locator('#count b').innerText()).trim())

test('changing the quarter changes the count and the URL', async ({ page }) => {
  await page.goto('./#/?q=1&temp=60-80&go=1')
  await expect(page.locator('#count')).toContainText(`of ${HIKE_COUNT} hikes fit in Q1`)
  const q1 = await fitCount(page)
  await page.locator('.qrow').getByRole('button', { name: /Q3/ }).click()
  await expect(page.locator('#count')).toContainText('in Q3')
  await expect(page).toHaveURL(/q=3/)
  expect(await fitCount(page)).not.toBe(q1) // the temperature limit cuts different hikes in winter and summer
})

test('clicking a peak opens its tile; the tile opens the hike; Back returns to the same map view with the tile open', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  await firstBubble(page) // wait until the peaks are drawn
  const b = await firstBubble(page)
  await page.mouse.click(b.x, b.y)
  // two trailheads in one park can overlap, so the click may land on a neighbour: any selected tile proves it works
  await expect(page).toHaveURL(/pick=/)
  await expect(page).not.toHaveURL(/#\/hike\//)
  await expect(page.locator('#detail.selected')).toBeVisible()
  await page.waitForTimeout(700) // the map flies to the hike
  const before = await mapCentre(page)
  await page.locator('#detail').getByRole('button', { name: /Open this hike/ }).click()
  await expect(page).toHaveURL(/#\/hike\//, { timeout: 10_000 })
  await expect(page.locator('#cost-h')).toBeVisible()

  await page.getByRole('link', { name: /Back to map/ }).first().click()
  await expect(page.locator('#mapPane')).not.toHaveClass(/blurred/)
  await expect(page.locator('#detail.selected')).toBeVisible()
  await page.waitForFunction(() => !!(window as unknown as { __map?: { loaded: () => boolean } }).__map?.loaded())
  const after = await mapCentre(page)
  expect(after.zoom).toBeCloseTo(before.zoom, 1)
  expect(after.lng).toBeCloseTo(before.lng, 1)
  expect(after.lat).toBeCloseTo(before.lat, 1)
})

test('after closing a hike card, hovering a list row previews it and clicking keeps its card open', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  const firstRow = page.locator('.ranked li').first()
  await firstRow.locator('button').click()
  await expect(page).toHaveURL(/pick=/)
  await expect(page.locator('#detail.selected')).toBeVisible()

  await page.getByRole('button', { name: 'Close preview' }).click()
  await expect(page.locator('#detail')).toHaveCount(0)
  await expect(page).not.toHaveURL(/pick=/)

  const secondRow = page.locator('.ranked li').nth(1)
  await secondRow.hover()
  await expect(page.locator('#detail')).toBeVisible()
  await expect(page.locator('#detail')).not.toHaveClass(/selected/)
  await expect(page.locator('#detail h3')).toContainText(await secondRow.locator('.name').innerText())

  await secondRow.locator('button').click()
  await expect(page.locator('#detail.selected')).toBeVisible()
  await expect(page).toHaveURL(/pick=/)
  await page.mouse.move(5, 5)
  await expect(page.locator('#detail.selected')).toBeVisible()
})

test('Escape closes the selected hike card', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  await page.locator('.ranked li').first().locator('button').click()
  await expect(page.locator('#detail.selected')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.locator('#detail')).toHaveCount(0)
  await expect(page).not.toHaveURL(/pick=/)
})

test('hovering a bubble highlights its list row (and the list row highlights the card)', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  const b = await firstBubble(page)
  await page.mouse.move(b.x, b.y)
  await expect(page.locator('.ranked li.hot')).toHaveCount(1)
  const name = await page.locator('.ranked li.hot .name').innerText()
  await expect(page.locator('#detail h3')).toContainText(name.replace(/3D( walk)?$/, '').trim())
  await page.mouse.move(5, 5)
  await expect(page.locator('.ranked li.hot')).toHaveCount(0)
})

for (const viewport of [
  { width: 1400, height: 850, label: 'desktop' },
  { width: 390, height: 844, label: 'phone' },
]) {
  test(`Not sure? Spin the wheel opens the standalone selector with defaults on ${viewport.label}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./#/?from=SEA&q=2&temp=60-80&crowd=0&smoke=2&rain=3&travel=2-8&budget=1000-2000&diff=easy&go=1')
    await page.getByRole('link', { name: 'Not sure? Spin the wheel' }).click()

    await expect(page).toHaveURL(/flow\/random\/index\.html(?:\?|$)/)
    const params = new URLSearchParams(await page.evaluate(() => location.search))
    expect(params.get('from')).not.toBe('SEA')
    for (const filter of ['temp', 'crowd', 'smoke', 'rain', 'travel', 'budget', 'diff']) expect(params.has(filter)).toBe(false)
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'pick')
    await expect(page.locator('#spin')).toBeVisible()
    await expect(page.locator('#city')).toHaveValue('')
  })
}

test('the selector link remains available when Explore has no matching hikes', async ({ page }) => {
  await page.goto('./#/?q=3&temp=0-5&go=1')
  await expect(page.locator('.empty')).toContainText('No hike fits all your limits')
  await expect(page.getByRole('link', { name: 'Not sure? Spin the wheel' })).toBeEnabled()
})

test('metric toggle changes the words and is kept in the URL; Share link copies a link that opens unblurred', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./#/?q=3&temp=60-80&go=1')
  await expect(page.locator('.ctl-h', { hasText: 'Typical daytime high' }).locator('.val')).toContainText('°F')
  await page.getByRole('group', { name: 'Units' }).getByRole('button', { name: /°C/ }).click()
  await expect(page).toHaveURL(/units=metric/)
  await expect(page.locator('.ctl-h', { hasText: 'Typical daytime high' }).locator('.val')).toHaveText('16–27°C')
  await expect(page.locator('#detail')).toContainText('°C')
  await expect(page.locator('#detail')).toContainText(' km ')
  await expect(page.locator('input[aria-label="Typical daytime high, highest"]')).toHaveAttribute('aria-valuetext', /degrees Celsius/)

  await page.getByRole('button', { name: 'Share link' }).click()
  await expect(page.getByRole('button', { name: /Link copied/ })).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain('units=metric')
  expect(link).toContain('go=1')
  expect(link).toContain('temp=60-80')
  // a pasted Share link restores the same state
  await page.goto('about:blank')
  await page.goto(link)
  await expect(page.locator('#mapPane')).not.toHaveClass(/blurred/)
  await expect(page.locator('.ctl-h', { hasText: 'Typical daytime high' }).locator('.val')).toHaveText('16–27°C')
})

test('no match: the empty state names the one change that brings hikes back, and one click applies it', async ({ page }) => {
  await page.goto('./#/?q=3&temp=0-5&go=1')
  await expect(page.locator('.empty')).toContainText('No hike fits all your limits')
  await expect(page.locator('.empty')).toContainText(/Allowing .* adds \d+/)
  await expect(page.locator('.misses')).toHaveText('Nearest misses')
  await expect(page.locator('.ranked li').first()).toBeVisible() // the list is never blank
  await page.getByRole('button', { name: 'Allow it' }).click()
  await expect(page.locator('.empty')).toHaveCount(0)
  expect(await fitCount(page)).toBeGreaterThan(0)
})

test('a hike with no weather station says so on its card and is left out of the match', async ({ page }) => {
  await page.goto('./#/?q=3&temp=60-80&go=1')
  const row = page.locator('.ranked li', { hasText: 'No station' }) // none in the list text: the note is on the card
  expect(await row.count()).toBe(0)
  // find a hike whose months carry missing: ['temp', ...] in the shipped data and hover it in the list
  const res = await page.request.get('./data/hike_month.json')
  const months = (await res.json()) as { hike_id: string; missing: string[] }[]
  const noStation = months.find((m) => m.missing.includes('temp'))
  test.skip(!noStation, 'every hike in this dataset has a weather station')
  const hikes = (await (await page.request.get('./data/hikes.json')).json()) as { id: string; name: string }[]
  const name = hikes.find((h) => h.id === noStation!.hike_id)!.name
  await page.locator('.ranked li', { hasText: name }).first().hover()
  await expect(page.locator('#detail')).toContainText('No station within 50 km')
  await expect(page.locator('#detail')).toContainText('Left out of the match')
})

test('keyboard: Tab reaches the rail, then the list, then the map; skip link jumps to the map', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  const skip = page.getByRole('button', { name: 'Skip to the map' })
  for (let i = 0; i < 4 && !(await skip.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab') // the sample-data banner link comes first
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#mapPane')).toBeFocused()
  // focusing a list row highlights it (same as hover)
  await page.locator('.ranked li button').nth(2).focus()
  await expect(page.locator('.ranked li.hot')).toHaveCount(1)
})

// Motion (lane 3 step 2): bubbles resize over ~400 ms, and instantly with prefers-reduced-motion.
// The sizes are read back through MapLibre's querySourceFeatures, which lags a little behind setData (the tiles are rebuilt in a worker),
// and by more on a slow CI machine. So these tests never rely on a fixed wait: they record the sizes inside the page, every 10 ms for
// 1.5 s after the click, and look at which distinct values showed up.
const radiusSum = (page: Page) => page.evaluate(() => {
  const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: { r: number } }[] } }).__map
  return m.querySourceFeatures('hikes').reduce((s, f) => s + Number(f.properties.r), 0)
})
async function recordSizesAfterQuarterChange(page: Page): Promise<number[]> {
  await page.locator('.qrow').getByRole('button', { name: /Q3/ }).click()
  return page.evaluate(
    () => new Promise<number[]>((resolve) => {
      const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: { r: number } }[] } }).__map
      const seen: number[] = []
      const t0 = performance.now()
      const id = setInterval(() => {
        seen.push(m.querySourceFeatures('hikes').reduce((s, f) => s + Number(f.properties.r), 0))
        if (performance.now() - t0 > 1500) { clearInterval(id); resolve(seen) }
      }, 10)
    }),
  )
}

test('bubbles resize gradually when the quarter changes', async ({ page }) => {
  await page.goto('./#/?q=1&temp=60-80&go=1')
  await firstBubble(page)
  const start = await radiusSum(page)
  const seen = await recordSizesAfterQuarterChange(page)
  const end = seen[seen.length - 1]
  expect(end).not.toBeCloseTo(start, 1) // the quarter really changed the sizes
  const lo = Math.min(start, end), hi = Math.max(start, end)
  const between = new Set(seen.filter((v) => v > lo + 0.01 && v < hi - 0.01).map((v) => v.toFixed(2)))
  expect(between.size, 'distinct in-between sizes seen during the resize').toBeGreaterThanOrEqual(1)
})

test('with reduced motion the bubbles jump straight to the new size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#/?q=1&temp=60-80&go=1')
  await firstBubble(page)
  // Reads the radii the app last set on the source (not the map's tiles, which can briefly hold duplicates while it re-tiles).
  const setRadii = () => page.evaluate(() => {
    const m = (window as unknown as { __map: { getSource: (s: string) => { serialize: () => { data: { features: { properties: { r: number } }[] } } } } }).__map
    return m.getSource('hikes').serialize().data.features.reduce((s, f) => s + Number(f.properties.r), 0)
  })
  const start = await setRadii()
  await page.locator('.qrow').getByRole('button', { name: /Q3/ }).click()
  // Record every size until the markers have changed and then held still for 300 ms: waits on the state, not a fixed time.
  const seen = await page.evaluate(
    (before) => new Promise<number[]>((resolve) => {
      const m = (window as unknown as { __map: { getSource: (s: string) => { serialize: () => { data: { features: { properties: { r: number } }[] } } } } }).__map
      const sizes: number[] = []
      let stableSince = 0
      const id = setInterval(() => {
        const now = m.getSource('hikes').serialize().data.features.reduce((s, f) => s + Number(f.properties.r), 0)
        const last = sizes[sizes.length - 1]
        sizes.push(now)
        const changed = Math.abs(now - before) > 0.01
        if (!changed || last === undefined || Math.abs(now - last) > 0.01) stableSince = performance.now()
        if (changed && performance.now() - stableSince > 300) { clearInterval(id); resolve(sizes) }
      }, 10)
    }),
    start,
  )
  const end = seen[seen.length - 1]
  expect(end).not.toBeCloseTo(start, 1) // it did change
  // the only sizes ever seen are the old one (before the worker caught up) and the final one: nothing in between
  const other = new Set(seen.filter((v) => Math.abs(v - start) > 0.01 && Math.abs(v - end) > 0.01).map((v) => v.toFixed(2)))
  expect(other.size, 'in-between sizes seen (there should be none)').toBe(0)
})
