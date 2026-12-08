import { expect, test, type Page } from '@playwright/test'
import { withoutWalk } from './helpers'

// The hike page and About, in a real browser against the production build (lane 4).
const URL = './#/hike/angels-landing?from=SEA&q=3&temp=60-85&smoke=3&go=1'
test.beforeEach(async ({ page }) => {
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort())
})
const ready = async (page: Page) => { await expect(page.locator('.elevchart')).toBeVisible() }
const readoutTime = (page: Page) => page.locator('.ro-time b').innerText()

test('header: NPS numbers, gear with words, photo credit, 3D walk link, back link', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.hp-head h1')).toHaveText('Angels Landing')
  await expect(page.locator('.facts')).toContainText('5.4 mi')
  await expect(page.locator('.facts')).toContainText('5,759 ft')
  await expect(page.locator('.facts')).toContainText('Summit elevation')
  await expect(page.locator('.gear li')).toHaveCount(3)
  await expect(page.locator('.gear')).toContainText('Chains')
  await expect(page.locator('.hero a.hero-frame')).toHaveAttribute('href', /walks\/angels_landing\/index\.html\?season=summer/) // Q3 = summer
  await page.getByRole('link', { name: /Back to map/ }).first().click()
  await expect(page.locator('#mapPane')).not.toHaveClass(/blurred/) // returns to the same map state
})

test('a hike without a 3D walk has no 3D button', async ({ page }) => {
  await withoutWalk(page, 'anhinga-trail')
  await page.goto('./#/hike/anhinga-trail?q=3&go=1')
  await expect(page.locator('.hp-head h1')).toBeVisible()
  await expect(page.locator('.hero a.hero-frame')).toHaveCount(0)
})

test('when: four quarter cards, one best, the chosen one framed, and a card changes the quarter', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.when-q .wq')).toHaveCount(4)
  await expect(page.locator('.wq-tag')).toHaveCount(1)
  await expect(page.locator('.wq.on')).toContainText('Q3')
  await expect(page.locator('.wq.off').first()).toBeVisible() // a quarter past a limit is drawn muted, with its reason in words
  await page.locator('.when-q').getByRole('button', { name: /Q1/ }).click()
  await expect(page).toHaveURL(/q=1/)
  await expect(page.locator('.wq.on')).toContainText('Q1')
})

test('quarter frames overlay chart marks and contain month highlights', async ({ page }) => {
  await page.goto(URL)
  const expectFrameAboveLabel = async (quarter: number, season: string, selector: string) => {
    const frame = await page.locator(selector).boundingBox()
    const label = await page.getByText(`Q${quarter} · ${season}`, { exact: true }).boundingBox()
    expect(frame).not.toBeNull()
    expect(label).not.toBeNull()
    expect(frame!.y + frame!.height).toBeLessThan(label!.y)
  }
  const expectFramesAboveChart = async () => {
    const above = await page.locator('.wc-svg').evaluate((svg) => {
      const marks = [...svg.querySelectorAll('.wc-grid, .wc-line')]
      const frames = [...svg.querySelectorAll('.wc-frame')]
      return frames.length > 0 && marks.every((mark) => frames.every((frame) => Boolean(mark.compareDocumentPosition(frame) & Node.DOCUMENT_POSITION_FOLLOWING)))
    })
    expect(above).toBe(true)
  }

  await expectFrameAboveLabel(3, 'Summer', '.wc-frame:not(.wc-frame-hover)')
  await expectFramesAboveChart()
  await page.locator('.when-q').getByRole('button', { name: /Q1/ }).click()
  await expectFrameAboveLabel(1, 'Winter', '.wc-frame:not(.wc-frame-hover)')
  await page.locator('.wc-col').nth(2).click() // March: its shading stays inside the Q1 outline
  const frame = page.locator('.wc-frame:not(.wc-frame-hover)')
  const picked = page.locator('.wc-picked')
  await expect(picked).toHaveAttribute('height', await frame.getAttribute('height') ?? '')
  const [frameX, frameWidth, pickedX, pickedWidth] = await Promise.all([
    frame.getAttribute('x'), frame.getAttribute('width'), picked.getAttribute('x'), picked.getAttribute('width'),
  ])
  expect(Number(pickedX)).toBeGreaterThanOrEqual(Number(frameX))
  expect(Number(pickedX) + Number(pickedWidth)).toBeLessThanOrEqual(Number(frameX) + Number(frameWidth))
  await expectFramesAboveChart()
  await page.locator('.when-q').getByRole('button', { name: /Q2/ }).focus()
  await expect(page.locator('.wc-frame-hover')).toBeVisible()
  await expectFrameAboveLabel(2, 'Spring', '.wc-frame-hover')
  await expectFramesAboveChart()
})

test('month by month: 12 month buttons, the table behind "Show as table", past-limit cells marked in words', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('.when-foot .fine')).toHaveCount(0)
  const tableToggle = page.locator('.when-btn')
  await expect(tableToggle).toHaveText('Show as table')
  const footBox = await page.locator('.when-foot').boundingBox()
  const toggleBox = await tableToggle.boundingBox()
  expect(footBox).not.toBeNull()
  expect(toggleBox).not.toBeNull()
  expect(Math.abs(toggleBox!.x + toggleBox!.width - (footBox!.x + footBox!.width))).toBeLessThanOrEqual(1)
  await expect(page.locator('.wc-col')).toHaveCount(12)
  await page.locator('.wc-col').nth(9).click() // October
  await expect(page.locator('.wc-col').nth(9)).toHaveAttribute('aria-pressed', 'true')
  await tableToggle.click()
  await expect(tableToggle).toHaveText('Show as chart')
  const strip = page.locator('table.strip')
  await expect(strip.locator('thead th[scope="col"]')).toHaveCount(12)
  await expect(strip.locator('thead th.inq')).toHaveCount(3)
  await expect(strip.locator('td.past .cv-note').first()).toHaveText('Past limit') // icon + words, not colour alone
  await expect(strip.locator('tr.hazard-row')).toContainText(/Heat/)
  await page.locator('.when-q').getByRole('button', { name: /Q1/ }).click()
  await expect(strip.locator('thead th.inq')).toContainText(['Jan', 'Feb', 'Mar'])
})

test('advice cards are not presented on the Hike page', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('#advice')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Advice vs data' })).toHaveCount(0)
})

test('on the trail: checkpoint times going up and coming back, and a before-dark verdict', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  await expect(page.locator('.starttime input')).toHaveValue(/^\d\d:\d\d$/)
  expect(await page.locator('.elevchart .cp-up').count()).toBeGreaterThanOrEqual(2)
  await expect(page.locator('.ro-stop h3')).toContainText('C0')
  await expect(page.locator('.trail-verdict')).toContainText(/Reach the summit at about/)
  await expect(page.locator('.trail-verdict')).toContainText(/Before dark|After dark/)
  await expect(page.locator('.elevchart .cp-up').first()).toBeVisible()
  await expect(page.locator('.elevchart .cp-down').first()).toBeVisible()
})

test('a trail stop without its own photo says so instead of reusing the hike hero photo', async ({ page }) => {
  await page.goto('./#/hike/anhinga-trail?from=SEA&q=1&go=1')
  await expect(page.locator('.tr-photo')).toContainText('No photo for this stop.')
  await expect(page.locator('.tr-photo img')).toHaveCount(0)
})

test('start time: 7 am shows the summit time and verdict; a late start warns in words', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  await page.locator('.starttime input').fill('07:00')
  await expect(page.locator('.trail-verdict')).toContainText('Start 7:00 am')
  await expect(page.getByText('The same start time in every quarter')).toHaveCount(0)
  await expect(page.getByText(/Typical walking times from a standard hiking-speed model/)).toHaveCount(0)
  await page.locator('.starttime input').fill('17:30')
  await expect(page.locator('.trail-verdict')).toContainText('After dark')
  await expect(page.locator('.trail-verdict')).toContainText(/headlamp/)
  await expect(page.locator('.daylightband')).toContainText('After dark')
  await page.getByRole('button', { name: /Use sunrise \+ 1 h/ }).click()
  await expect(page.locator('.trail-verdict')).toContainText('Before dark')
})

test('changing the quarter changes the fit, the strip frame, the daylight and the default start', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  const startQ3 = await page.locator('.starttime input').inputValue()
  await page.locator('.when-q').getByRole('button', { name: /Q1/ }).click()
  await expect(page.locator('.wq.on')).toContainText('Q1')
  await page.getByRole('button', { name: 'Show as table' }).click()
  await expect(page.locator('table.strip thead th.inq')).toContainText(['Jan'])
  expect(await page.locator('.starttime input').inputValue()).not.toBe(startQ3) // sunrise + 1 h moved
  await expect(page.locator('.trail-verdict')).toContainText('Q1')
})

test('scrubber: the slider, Back / Forward and arrow keys move the hiker between checkpoints', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  const t0 = await readoutTime(page)
  await expect(page.getByRole('button', { name: /Back/ }).first()).toBeDisabled() // at the start
  await page.getByRole('button', { name: /Forward/ }).click()
  const t1 = await readoutTime(page)
  expect(t1).not.toBe(t0)
  await expect(page.locator('.ro-stop h3')).toContainText('C1')
  await page.getByRole('button', { name: /Back/ }).first().click()
  expect(await readoutTime(page)).toBe(t0)

  // arrow keys on the chart do the same
  await page.locator('.chartbox').focus()
  await page.keyboard.press('ArrowRight')
  expect(await readoutTime(page)).toBe(t1)
  await page.keyboard.press('ArrowLeft')
  expect(await readoutTime(page)).toBe(t0)
  await page.keyboard.press('End')
  await expect(page.locator('.ro-time span')).toHaveText('Finished')
  await expect(page.locator('.ro-next')).toContainText('finished')
  await page.keyboard.press('Home')
  await expect(page.locator('.ro-time span')).toHaveText('At the start')

  // the native slider is operable with the keyboard and speaks its value
  const slider = page.locator('.scrub-range input')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', /\d+:\d\d (am|pm), going up, .* walked/)
})

test('scrubber: going all the way round shows "Coming back", and out-and-back steps through every checkpoint twice', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  const n = await page.locator('.elevchart .cp-up').count()
  await page.locator('.chartbox').focus()
  const seen: string[] = []
  for (let i = 0; i < 2 * (n - 1); i++) {
    await page.keyboard.press('ArrowRight')
    seen.push((await page.locator('.ro-time span').textContent()) ?? '') // the label is shown in capitals by CSS
  }
  expect(seen.filter((s) => s === 'Going up').length).toBeGreaterThanOrEqual(n - 2)
  expect(seen.filter((s) => s === 'Coming back').length).toBeGreaterThanOrEqual(n - 2)
  expect(seen[seen.length - 1]).toBe('Finished')
})

test('scrubber: dragging the chart moves the hiker marker', async ({ page }) => {
  await page.goto(URL)
  await ready(page)
  const svg = page.locator('.elevchart')
  await svg.scrollIntoViewIfNeeded() // the mouse only reaches what is inside the viewport
  const box = (await svg.boundingBox())!
  const before = await page.locator('.elevchart .hiker').getAttribute('cx')
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.6)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.6, { steps: 6 })
  await page.mouse.up()
  const after = await page.locator('.elevchart .hiker').getAttribute('cx')
  expect(Number(after)).toBeGreaterThan(Number(before))
  expect(await readoutTime(page)).toMatch(/\d+:\d\d (am|pm)/)
  await expect(page.locator('.ro-facts')).toContainText('From the trailhead')
})

test('metric units reach the strip, the profile axes and the facts', async ({ page }) => {
  await page.goto(URL + '&units=metric')
  await ready(page)
  await expect(page.locator('.facts')).toContainText(/km/)
  await expect(page.locator('.facts')).toContainText(/ m/)
  await page.locator('.when-btn').click()
  await expect(page.locator('table.strip tbody tr').first()).toContainText('°C')
  await expect(page.locator('.elevchart')).toContainText('Distance walked (km)')
  await expect(page.locator('.elevchart')).toContainText('Elevation (m)')
})

test('selection bar temperature switch is independent of other units and persists in the URL', async ({ page }) => {
  await page.goto(URL + '&units=metric')
  await expect(page.locator('.selbar-unit')).toHaveText('Show °F')
  await page.locator('.selbar-unit').click()
  await expect(page).toHaveURL(/tempunit=f/)
  await expect(page.locator('.wc-svg')).toContainText('°F')
  await expect(page.locator('.wc-svg')).not.toContainText('°C')
  await expect(page.locator('.facts')).toContainText('km')
  await ready(page)
  await expect(page.locator('.elevchart')).toContainText('Distance walked (km)')
  await page.reload()
  await expect(page.locator('.selbar-unit')).toHaveText('Show °C')
  await expect(page.locator('.wc-svg')).toContainText('°F')
})

test('what it costs still works: click a row for its quarterly numbers, line items and source', async ({ page }) => {
  await page.goto(URL)
  await expect(page.locator('#cost-h')).toBeVisible()
  await expect(page.locator('.costspread')).toBeVisible()
  await expect(page.locator('.cost-panel .fine')).toHaveText('Typical, from past data. Not a price quote.')
  await page.locator('.costspread .sp-row').first().click()
  await expect(page.locator('.costdetail')).toContainText('Source:')
})

test('About: sources with dates, the worked match example and honest limits', async ({ page }) => {
  await page.goto('./#/about')
  await expect(page).toHaveURL(/#\/about/)
  await expect(page.getByRole('heading', { name: 'About the data' })).toBeVisible()
  await expect(page.locator('.about-sources li').first()).toContainText('as of')
  await expect(page.locator('.worked')).toContainText('Worked example')
  await expect(page.locator('.worked')).toContainText('60 to 85°F')
  await expect(page.locator('.worked')).toContainText('hollow grey peak') // Angels Landing Q3: temperature scores 0
  await expect(page.locator('.worked')).toContainText(/= \d+%/)
  for (const h of ['Sources', 'How match % works', 'How costs are made', 'How hike times are made', 'Honest limits']) {
    await expect(page.getByRole('heading', { name: h })).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: 'Advice vs data' })).toHaveCount(0)
  await expect(page.locator('#limits')).toContainText(/whole park/)
  await expect(page.locator('#limits')).toContainText(/county/)
  await expect(page.locator('#times')).toContainText(/Global time correction/)
  await expect(page.locator('#times')).toContainText('8 h 19 min for Longs Peak')
  await expect(page.locator('#times')).toContainText('2 h 33 min for Skyline')
  await expect(page.locator('#times')).toContainText('1 h 32 min for Ryan Mountain')
  await page.getByRole('button', { name: 'Honest limits' }).click() // the on-page navigation works under the hash router
  await expect(page).toHaveURL(/#\/about/)
  await page.getByRole('link', { name: /Back to map/ }).click()
  await expect(page.locator('.explore')).toBeVisible()
})

test('similar hikes: three photo cards with a reason, one from another park, linking to that hike', async ({ page }) => {
  await page.goto(URL)
  const section = page.locator('.similarsec')
  await expect(section.getByRole('heading', { name: 'Similar hikes' })).toBeVisible()
  const cards = section.locator('a.twin')
  await expect(cards).toHaveCount(3)
  await expect(cards.first().locator('.twin-why')).toContainText(/similar/i)
  await expect(section.locator('.twin-sub', { hasText: 'same park' })).not.toHaveCount(3)
  await expect(section).not.toContainText('Matched mostly on length')
  await expect(page.locator('.hp-foot')).toHaveCount(0)
  await expect(page.locator('.hikepage > footer')).toHaveCount(0)
  await expect(page.locator('.hikepage')).not.toContainText('Every number on this page is typical')
  await cards.first().focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/hike\/(?!angels-landing)/)
  await expect(page.locator('.hp-head h1')).not.toHaveText('Angels Landing')
})

test('similar hikes: opening one starts at the top of the page', async ({ page }) => {
  await page.goto(URL)
  const card = page.locator('.similarsec a.twin').first()
  await card.scrollIntoViewIfNeeded()
  expect(await page.locator('.hikepage').evaluate((el) => el.scrollTop)).toBeGreaterThan(300) // really scrolled down first
  await card.click()
  await expect(page).toHaveURL(/#\/hike\/(?!angels-landing)/)
  await expect.poll(() => page.locator('.hikepage').evaluate((el) => el.scrollTop)).toBe(0)
  await expect(page.locator('.hp-head h1')).toBeInViewport()
})

test('Walk it in 3D opens the walk at once; coming back restores the same scroll', async ({ page }) => {
  await page.route('**/walks/angels_landing/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>walk</title>' }))
  await page.goto(URL)
  await ready(page)
  await page.evaluate(() => { document.querySelector('.hikepage')!.scrollTop = 900 }) // the page scrolls inside .hikepage
  // a real click would scroll the link into view first; click it in place so the saved position is the 900 we set
  await page.locator('.hero a.hero-frame').evaluate((a: HTMLElement) => a.click())
  await page.waitForURL(/walks\/angels_landing\/index\.html\?season=summer/)
  await page.goBack()
  await expect(page.locator('.hp-head h1')).toHaveText('Angels Landing')
  await expect.poll(() => page.evaluate(() => document.querySelector('.hikepage')!.scrollTop)).toBeGreaterThan(500)
})
