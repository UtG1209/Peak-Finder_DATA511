import { expect, test, type Page } from '@playwright/test'
import { withoutWalk } from './helpers'

const URL = './#/hike/angels-landing?from=SEA&q=3&go=1'

test('the cost summary and stacked bars follow the selected quarter while the comparison remains across quarters', async ({ page }) => {
  await page.goto(URL)
  const chart = page.locator('.costspread')
  await expect(chart).toBeVisible()
  await expect(chart.locator('.sp-eyebrow')).toContainText('Q3')
  const q3Total = await chart.locator('.sp-big').textContent()
  const q3Transport = await chart.locator('.sp-seg.p-transport').first().getAttribute('aria-label')
  await expect(chart.locator('.sp-stack')).toHaveCount(2) // selected-quarter totals, stacked for flying and driving
  await expect(chart.locator('.sp-seg').first()).toBeVisible()
  await expect(chart.locator('.sp-row')).toHaveCount(6) // 5 parts and the whole trip, each with its own movement strip
  await expect(chart.locator('.sp-row').last()).toContainText('±')
  const selectedDotCount = await chart.locator('.sp-dot.selected').count()
  expect(selectedDotCount).toBeGreaterThan(0)
  const q3SelectedTransportDot = await chart.locator('.sp-row[data-spread="transport"] .sp-dot.selected').getAttribute('style')
  await page.locator('.selbar [data-q="1"]').click()
  await expect(chart.locator('.sp-eyebrow')).toContainText('Q1')
  await expect(chart.locator('.sp-big')).not.toHaveText(q3Total ?? '')
  await expect(chart.locator('.sp-seg.p-transport').first()).not.toHaveAttribute('aria-label', q3Transport ?? '')
  await expect(chart.locator('.sp-row[data-spread="transport"] .sp-dot.selected')).not.toHaveAttribute('style', q3SelectedTransportDot ?? '')
  expect(await chart.locator('.sp-dot.selected').count()).toBe(selectedDotCount)
  await expect(chart.locator('.sp-row').first()).toContainText('Average') // the average tick is named
  await expect(chart.locator('.sp-qs').first().locator('span')).toHaveCount(4) // every quarter's figure is listed
  await expect(page.locator('.costdetail')).toHaveCount(0) // rows are not pickable
  await expect(page.locator('.costbars')).toHaveCount(0)
  await expect(page.locator('.cost-cap')).toHaveCount(0)
  await expect(chart.getByRole('button', { name: 'Show as table' })).toBeVisible()
  await chart.getByRole('button', { name: 'Show as table' }).click() // the table replaces the movement graph
  await expect(chart.locator('table.cptable')).toBeVisible()
  await expect(chart.locator('.sp-rows')).toHaveCount(0)
  await chart.getByRole('button', { name: 'Show as graph' }).click()
  await expect(chart.locator('.sp-rows')).toBeVisible()
  await expect(chart.locator('table.cptable')).toHaveCount(0)
})

test('the cost bar fills follow the theme', async ({ page }) => {
  await page.goto(URL)
  const fill = () => page.locator('.costspread .sp-seg.p-lodging').first().evaluate((el) => getComputedStyle(el).backgroundColor)
  const toggle = page.getByRole('button', { name: /theme|mode|light|dark/i }).first()
  const before = await fill()
  await toggle.click()
  await expect.poll(fill).not.toBe(before)
  expect(await page.locator('html').getAttribute('data-theme')).toMatch(/light|dark/)
})

test('missing selected-quarter prices are stated while the available quarter comparison remains', async ({ page }) => {
  await page.route('**/data/cost.json', async (route) => {
    const rows = await (await route.fetch()).json() as Record<string, unknown>[]
    await route.fulfill({ json: rows.filter((row) => !(row.hike_id === 'angels-landing' && row.city === 'SEA' && row.quarter === 1)) })
  })
  await page.goto('./#/hike/angels-landing?from=SEA&q=1&go=1')
  await expect(page.locator('.sp-missing')).toContainText('Q1')
  await expect(page.locator('.sp-stack')).toHaveCount(0)
  await expect(page.locator('.sp-row')).toHaveCount(6)
  await expect(page.locator('.sp-dot.selected')).toHaveCount(0)
})

test('no placeholder or internal wording is shown, and Back to map works', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/lane \d|pipeline/i)
  await page.getByRole('link', { name: /Back to map/ }).first().click()
  await expect(page.locator('#mapPane')).toBeVisible()
})

test('the answer sentence sits under the name: never "100%", and says when no limits are set', async ({ page }) => {
  await page.goto('./#/hike/angels-landing?from=SEA&q=3&go=1&temp=55-85')
  const h = page.locator('.hero .headline')
  await expect(h).toBeVisible()
  await expect(h).not.toContainText('100%')
  await expect(h).toContainText(/fits? (your limits|\d+%)|equally well/)
  await page.goto('./#/hike/angels-landing?from=SEA&q=3&go=1')
  await expect(page.locator('.hero .headline')).toContainText('No limits set')
})

test('missing data: a hike with no weather station shows a grey panel in words and the page still works', async ({ page }) => {
  // no hike in the shipped data lacks a station, so the data file is stubbed (Plan 5b decision 4)
  await page.route('**/data/hike_month.json', async (route) => {
    const rows = (await (await route.fetch()).json()) as Record<string, unknown>[]
    const patched = rows.map((r) => (r.hike_id === 'angels-landing' ? { ...r, tmax_p25: null, tmax_p50: null, tmax_p75: null, tmax_summit_est: null, heat_days: null, missing: ['temp'] } : r))
    await route.fulfill({ json: patched })
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./#/hike/angels-landing?from=SEA&q=3&temp=55-85&go=1')
  await expect(page.locator('.when-q .wq')).toHaveCount(4)
  await expect(page.locator('.wc-svg')).toContainText('No station within 50 km')
  await expect(page.locator('.hero .headline')).toBeVisible()
  expect(errors).toEqual([])
})

test('sources are one focus away: Tab to a hero tile shows its source, Esc leaves it', async ({ page }) => {
  await page.goto(URL)
  const tile = page.locator('.hero-stats .srcfocus').first()
  await tile.focus()
  await expect(tile).toBeFocused()
  await expect(tile).toHaveAttribute('title', /quarter with the highest match/)
  await page.keyboard.press('Escape')
  await expect(tile).not.toBeFocused()
})

// ---- Hike v6 hero (Plan 1): the clip rules, the no-walk variant, the hold, the numbered sections ----
const CLIPS = { 'angels-landing': { webm: 1, mp4: 1 } }
const withClip = (page: Page) => page.route('**/clips/clips.json', (r) => r.fulfill({ json: CLIPS }))
// A walk's still stop photo (the trail chart's first stop) is allowed; the walk itself is not.
const walkRequests = (page: Page) => { const seen: string[] = []; page.on('request', (r) => { if (/\/walks\//.test(r.url()) && !/\/walks\/[^/]+\/photos\/[^/]+\.jpg$/.test(r.url())) seen.push(r.url()) }); return seen }

test('hero clip: nothing from walks/ loads, the video starts after load and the poster stays if it fails', async ({ page }) => {
  const walks = walkRequests(page)
  await withClip(page)
  const asked: string[] = []
  await page.route('**/clips/angels-landing.*', (r) => { asked.push(r.request().url()); return r.abort() }) // a broken clip
  await page.goto(URL)
  await expect(page.locator('.hero .hero-frame')).toBeVisible()
  await expect.poll(() => asked.length).toBeGreaterThan(0)
  expect(asked[0]).toMatch(/\.webm$/) // WebM first
  await expect(page.locator('.hero .hero-frame video')).toHaveCount(0) // errored: dropped
  await expect(page.locator('.hero .hero-frame img')).toBeVisible()
  expect(walks.filter((u) => !/walks\/angels_landing\/index/.test(u))).toEqual([])
})

test('hero clip: no clip listed means the still photo and no badge; reduced motion makes no video', async ({ page }) => {
  await page.route('**/clips/clips.json', (r) => r.fulfill({ json: {} }))
  await page.goto(URL)
  await expect(page.locator('.hero .hero-frame img')).toBeVisible()
  await expect(page.locator('.hero .hero-badge')).toHaveCount(0)
  await expect(page.locator('.hero video')).toHaveCount(0)
  await withClip(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(page.locator('.hero .hero-frame')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('.hero video')).toHaveCount(0)
})

test('hero: the frame is a link to the walk for the chosen season, with the viewfinder tag; the trail name is the small h1, the park name the big line', async ({ page }) => {
  await page.goto('./#/hike/angels-landing?from=SEA&q=4&go=1')
  await expect(page.locator('.hp-head .eyebrow h1')).toHaveText('Angels Landing')
  await expect(page.locator('.hero-park')).toHaveText('Zion National Park')
  const frame = page.locator('.hero a.hero-frame')
  await expect(frame).toHaveAttribute('href', /walks\/angels_landing\/index\.html\?season=autumn/) // Q4 = autumn
  await expect(page.locator('.hero .tag')).toContainText('Walk this trail in 3D')
  await expect(page.locator('.facts-band')).toContainText('Typical pace')
  const lines = await page.locator('.hero-park').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
  expect(lines).toBeLessThanOrEqual(3)
})

test('hero: a hike without a walk is a still photo with no link, badge, tag or 3D button', async ({ page }) => {
  await withClip(page)
  await withoutWalk(page, 'delicate-arch')
  await page.goto('./#/hike/delicate-arch?from=SEA&q=3&go=1')
  await expect(page.locator('.hp-head h1')).toBeVisible()
  await expect(page.locator('.hero img')).toBeVisible()
  await expect(page.locator('.hero a.shot, .hero .hero-badge, .tag, .vf, a.go, #walk, .cut')).toHaveCount(0)
})

test('hero copy aligns to the left gutter on desktop and keeps its phone gutter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(URL)
  const desktop = await page.locator('.hero .copy').evaluate((el) => ({
    left: el.getBoundingClientRect().left,
    gutter: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-6')),
  }))
  expect(desktop.left).toBeCloseTo(desktop.gutter, 0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  const phone = await page.locator('.hero .copy').evaluate((el) => ({
    padding: parseFloat(getComputedStyle(el).paddingLeft),
    gutter: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-4')),
    overflow: document.querySelector('.hikepage')!.scrollWidth - document.querySelector('.hikepage')!.clientWidth,
  }))
  expect(phone.padding).toBeCloseTo(phone.gutter, 0)
  expect(phone.overflow).toBeLessThanOrEqual(1)
})

test('hero hold: one scroll value drives a small zoom; none of it with reduced motion', async ({ page }) => {
  await page.goto(URL)
  const hold = () => page.locator('.hp-head').evaluate((el) => parseFloat(el.style.getPropertyValue('--hold') || '0'))
  const scale = () => page.locator('.hero .shot').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
  expect(await hold()).toBe(0)
  expect(await scale()).toBe(1)
  await page.evaluate(() => { document.querySelector('.hikepage')!.scrollTop = 20 })
  await expect.poll(hold).toBeCloseTo(0.5, 1)
  expect(await scale()).toBeCloseTo(1.035, 2)
  await page.evaluate(() => { document.querySelector('.hikepage')!.scrollTop = 2000 })
  await expect.poll(hold).toBe(1)
  expect(await scale()).toBeCloseTo(1.07, 2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#/hike/angels-landing?from=SEA&q=3&go=1&x=1')
  await page.evaluate(() => { document.querySelector('.hikepage')!.scrollTop = 20 })
  await page.waitForTimeout(200)
  expect(await hold()).toBe(0)
  expect(await scale()).toBe(1)
})

test('the four fixed section labels and nav links match on every hike', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('#similar')).toBeAttached()
  const labels = await page.locator('.hp-sec-label').evaluateAll((els) => els.map((el) => Array.from(el.children).filter((child) => !child.matches('button')).map((child) => child.textContent?.trim() ?? '').join(' ')))
  expect(labels).toEqual([
    '1 | WHEN TO GO', '2 | YOUR ROUTE', '3 | TRIP COST', '4 | SIMILAR HIKES',
  ])
  const headingRules = await page.locator('.hp-sec').evaluateAll((sections) => sections.slice(0, 3).map((section) => {
    const heading = section.querySelector('h2')
    return heading ? getComputedStyle(heading).borderTopWidth : null
  }))
  expect(headingRules).toEqual(['0px', '0px', '0px'])
  const labelRules = await page.locator('.hp-sec-label').evaluateAll((labels) => labels.map((label) => getComputedStyle(label).borderBottomWidth))
  expect(labelRules).toEqual(['1px', '1px', '1px', '1px'])
  const labelBox = await page.locator('#when > .hp-sec-label').boundingBox()
  const answerBox = await page.locator('#when .when-ans').boundingBox()
  const selectionBox = await page.locator('.selbar').boundingBox()
  const toggleBox = await page.locator('.selbar-unit').boundingBox()
  expect(labelBox).not.toBeNull()
  expect(answerBox).not.toBeNull()
  expect(toggleBox).not.toBeNull()
  expect(selectionBox).not.toBeNull()
  expect(toggleBox!.y).toBeGreaterThanOrEqual(selectionBox!.y)
  expect(toggleBox!.y + toggleBox!.height).toBeLessThanOrEqual(selectionBox!.y + selectionBox!.height)
  expect(Math.abs(toggleBox!.x + toggleBox!.width - (selectionBox!.x + selectionBox!.width - 12))).toBeLessThanOrEqual(2)
  await expect(page.locator('.selbar-note')).toHaveCount(0)
  await expect(page.locator('.selbar')).not.toContainText('Every chart follows this')
  await expect(page.locator('#advice')).toHaveCount(0)
  await expect(page.locator('.hp-nav ul button')).toHaveText(['When to go', 'Your route', 'Trip cost', 'Similar hikes'])
  await page.locator('.hp-nav').evaluate((el) => (el as HTMLElement).scrollIntoView())
  await page.getByRole('button', { name: 'Trip cost' }).click()
  await expect(page.locator('#cost')).toBeInViewport({ timeout: 5000 })
})

test('no sideways scroll on a phone, and Similar hikes is the last section without closing notes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(URL)
  await expect(page.locator('.hp-head h1')).toBeVisible()
  await expect(page.locator('.selbar-unit')).toBeHidden()
  const over = await page.locator('.hikepage').evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(over).toBeLessThanOrEqual(1)
  await expect(page.locator('.cut')).toHaveCount(0)
  await expect(page.locator('.hp-foot')).toHaveCount(0)
  await expect(page.locator('.hp-sec').last()).toHaveAttribute('id', 'similar')
  await expect(page.locator('.hikepage > footer')).toHaveCount(0)
  await expect(page.locator('.similarsec')).not.toContainText('Matched mostly on length')
})

test('cost facts: Drive shows measurements and costs without source links', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.costspread')).toBeVisible()
  await expect(page.locator('.drive-facts')).toHaveCount(0)
  const modes = page.locator('.wi-mode')
  await expect(modes).toContainText(/Fly, \d+\.\d h/)
  await expect(modes).not.toContainText(/\(shorter\)/)
  await page.locator('.wi-mode').getByRole('button', { name: /^Drive/ }).click()
  const facts = page.locator('.drive-facts')
  await expect(facts).toContainText(/\d[\d,]* mi \(\d[\d,]* km\), \d+\.\d h each way/)
  await expect(facts).toContainText(/\d+ mph \(\d+ km\/h\) on average/)
  await expect(facts).toContainText(/\$\d\.\d\d a gallon/)
  await expect(facts).toContainText(/\d+ mpg/)
  await expect(facts.locator('a')).toHaveCount(0)
  await expect(facts).not.toContainText(/EIA|EPA|Avis|Hertz|GSA|DOT/)
  await expect(modes).toContainText(/Drive, \d+\.\d h/)
  await expect(modes).not.toContainText(/\(shorter\)/)
  await page.locator('.wi-mode').getByRole('button', { name: /^Fly/ }).click()
  await expect(page.locator('.drive-facts')).toHaveCount(0)
})

test('fly rule: Skyline Trail from Seattle offers only Drive, Angels Landing offers both, and every hike and city keeps its default mode', async ({ page }) => {
  await page.goto('./#/hike/skyline-trail?from=SEA&q=3&go=1')
  const modes = page.locator('.wi-mode')
  await expect(page.locator('.costspread')).toBeVisible()
  await expect(modes.getByRole('button', { name: /^Fly/ })).toHaveCount(0)
  await expect(modes).toContainText(/Drive, \d+\.\d h\. Flying via PDX takes longer door to door/)
  await expect(page.locator('.costspread .sp-stack')).toHaveCount(1)
  await expect(page.locator('.wi-delta')).not.toContainText('Fly instead')
  await page.goto(URL)
  await expect(modes.getByRole('button', { name: /^(Fly|Drive)/ })).toHaveCount(2)
  // no hike and city is left without a mode, and a default Fly is always an offered Fly
  const travel: { hike_id: string; city: string; drive_hr: number; fly_drive_hr: number; default_mode: string }[] = await (await page.request.get('./data/travel.json')).json()
  const cost: { hike_id: string; city: string; fare_one_way: number }[] = await (await page.request.get('./data/cost.json')).json()
  for (const t of travel) {
    expect(t.drive_hr, `${t.hike_id} ${t.city}`).toBeGreaterThan(0)
    if (t.default_mode === 'fly') {
      expect(t.fly_drive_hr, `${t.hike_id} ${t.city}`).toBeLessThan(t.drive_hr)
      for (const c of cost.filter((x) => x.hike_id === t.hike_id && x.city === t.city)) expect(c.fare_one_way, `${t.hike_id} ${t.city}`).toBeGreaterThan(0)
    }
  }
})

test('keyboard: the nav links jump to their section, and the hero frame opens the walk with Enter', async ({ page }) => {
  await page.route('**/walks/angels_landing/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>walk</title>' }))
  await page.setViewportSize({ width: 1400, height: 850 })
  await page.goto(URL)
  await expect(page.locator('.hp-head h1')).toBeVisible()
  const nav = page.getByRole('button', { name: 'Your route' })
  await nav.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#trail')).toBeInViewport({ timeout: 5000 })
  await page.locator('.hikepage').evaluate((el) => el.scrollTo(0, 0))
  const frame = page.locator('.hero a.hero-frame')
  await frame.focus()
  await expect(frame).toBeFocused()
  await page.keyboard.press('Enter')
  await page.waitForURL(/walks\/angels_landing\/index\.html\?season=summer/)
})

test('the hero keeps the 3D walk link without an ending walk section', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.hero a.hero-frame')).toHaveAttribute('href', /walks\/angels_landing\/index\.html\?season=summer/)
  await expect(page.locator('a.go')).toHaveCount(0) // the facts band has no buttons; the hero photo is the one doorway
  await expect(page.locator('.cut')).toHaveCount(0)
})

test('walking speed: entering your own speed changes the finish time, the clock row and the sentence', async ({ page }) => {
  await page.goto(URL)
  const speed = page.getByLabel('Your walking speed')
  await expect(speed).toBeVisible()
  const sentence = page.locator('.tr-ans')
  const before = await sentence.innerText()
  const clock = await page.locator('.elevchart .cp-time').allTextContents()
  await speed.fill('1.8')
  await expect(sentence).toContainText('at your 1.8 mph pace')
  expect(await sentence.innerText()).not.toBe(before)
  expect(await page.locator('.elevchart .cp-time').allTextContents()).not.toEqual(clock)
  await expect(page.getByRole('button', { name: /Use the typical pace/ })).toHaveCount(0)
})

test('receipt: itemised lines, subtotal, buffer and total that follow the What if controls, with half nights', async ({ page }) => {
  // the trip chosen on Explore (people, nights) carries over to the What if controls
  await page.goto(`${URL}&people=2&nights=3`)
  await expect(page.locator('.wi-field output').nth(0)).toHaveText('2')
  await expect(page.locator('.wi-field output').nth(1)).toHaveText('3')
  const receipt = page.getByRole('region', { name: /Trip receipt/ })
  await expect(receipt).toBeVisible()
  await expect(receipt).toContainText('TOTAL')
  await expect(receipt).toContainText('Subtotal')
  await expect(receipt).toContainText('Buffer, 15%')
  const total = (await receipt.locator('.r-total').textContent()) ?? ''
  await page.getByRole('button', { name: 'One night more' }).click()
  await expect(page.locator('.wi-field output').nth(1)).toHaveText('4')
  await expect(receipt).toContainText('4 nights')
  expect(await receipt.locator('.r-total').textContent()).not.toBe(total)
  await page.getByRole('button', { name: 'One night fewer' }).click()
  await expect(receipt.locator('.r-total')).toHaveText(total.replace(/\s+/g, ' '))
})

test('checkpoint picker: hidden until the trail chart is used, one fixed-size line, full names in the list, linked to the stop card', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.selbar-cp')).toHaveCount(0)
  await page.getByRole('button', { name: /Forward/ }).click()
  const btn = page.locator('.cp-btn')
  await expect(btn).toBeVisible()
  const before = (await btn.boundingBox())!
  await btn.click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  await expect(list.getByRole('option')).not.toHaveCount(0)
  await list.getByRole('option').last().click()
  await expect(list).toHaveCount(0)
  const after = (await btn.boundingBox())!
  expect(Math.round(after.width)).toBe(Math.round(before.width)) // the box never changes size
  expect(Math.round(after.height)).toBe(Math.round(before.height))
  await expect(page.locator('.ro-stop h3')).toContainText((await page.locator('.cp-val').textContent())!.split(' ')[0])
  await page.getByRole('link', { name: 'Peak Finder' }).first().focus() // the wordmark leads to the landing page
  await expect(page.locator('.hp-nav .brand')).toHaveAttribute('href', /flow\/landing\/index\.html$/)
})
