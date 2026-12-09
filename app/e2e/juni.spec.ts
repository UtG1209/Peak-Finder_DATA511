import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Juni, the 2D guide: she appears after load, never blocks a click, can be muted, and is a still pose with reduced motion.
// The e2e build does not ship walks/, so the walk URL is answered with a stub page.
const LANDING = './flow/landing/index.html'
const CHOICE = './flow/choice/index.html'
const bubble = (p: Page) => p.locator('#juni-layer .juni-bubble.is-on p')
const figure = (p: Page) => p.locator('#juni-layer .juni-pos:not(.is-off)')
const stubWalk = (p: Page) => p.route('**/walks/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>walk</title><p>walk stub</p>' }))

test.beforeEach(async ({ page }) => {
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort())
})

test('landing: Juni is there and Start hiking stays clickable', async ({ page }) => {
  await page.goto(LANDING)
  await expect(figure(page)).toBeVisible()
  await expect(bubble(page)).toContainText('Start hiking')
  await page.locator('#start').click() // Playwright hit-tests the point, so a Juni layer in the way would fail here
  await page.waitForURL(/flow\/choice\//)
})

test('choice: hovering an arm shows its line', async ({ page }) => {
  await page.goto(CHOICE)
  await expect(figure(page)).toBeVisible()
  await expect(bubble(page)).toContainText('Two ways up', { timeout: 15000 }) // she walks the elevation line first, then the hover lines work
  await page.locator('#armRandom').hover()
  await expect(bubble(page)).toContainText('Leaving it to me')
  await page.locator('#armFind').hover()
  await expect(bubble(page)).toContainText('On your own')
})

test('choice: a second visit in the same session gets an `again` line, not silence', async ({ page }) => {
  await page.goto(CHOICE)
  await expect(bubble(page)).toContainText('Two ways up', { timeout: 15000 })
  await page.goto(LANDING) // same tab, same sessionStorage
  await expect(figure(page)).toBeVisible()
  await page.goto(CHOICE)
  const again = (await page.evaluate(async () => (await (await fetch('../../juni/lines.json')).json()).lines['choice.intro'].again)) as string[]
  await expect.poll(async () => again.includes((await bubble(page).allTextContents())[0] ?? ''), { timeout: 15000 }).toBe(true)
})

test('explore: Juni follows the guided steps, city then quarter', async ({ page }) => {
  await page.goto('./#/')
  await expect(bubble(page)).toContainText('home city')
  await page.locator('select[aria-label="Home city"]').selectOption({ index: 1 })
  await expect(bubble(page)).toContainText('quarter')
  await page.locator('.qrow .q').nth(1).click()
  await expect(bubble(page)).toContainText('limits')
})

test('mute persists across pages and hides her', async ({ page }) => {
  await page.goto(LANDING)
  await expect(figure(page)).toBeVisible()
  await page.locator('.juni-mute').click()
  await expect(page.locator('.juni-mute')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => localStorage.getItem('pf-juni'))).toBe('off')
  await expect(page.locator('#juni-layer .juni-pos')).toBeHidden()
  await page.goto(CHOICE)
  await expect(page.locator('.juni-mute')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#juni-layer .juni-pos')).toBeHidden()
  await page.goto('./#/')
  await expect(page.locator('.juni-mute')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#juni-layer .juni-pos')).toBeHidden()
})

test('her items: whistle on the landing, compass at the signpost, map at the home city', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }) // no fall or walk, so each pose shows at once
  const fig = page.locator('#juni-layer svg.juni')
  await page.goto(LANDING)
  await expect(fig).toHaveClass(/p-whistle/)
  await expect(bubble(page)).toContainText('TWEET!')
  await page.goto(CHOICE)
  await expect(fig).toHaveClass(/p-compass/)
  await page.goto('./#/')
  await expect(fig).toHaveClass(/p-map/)
})

test('preview: every pose and face draws; reduced motion hides the summit confetti', async ({ page }) => {
  await page.goto('./juni/preview.html?motion=reduce')
  for (const f of ['happy', 'wink', 'surprised', 'proud', 'sleepy', 'worried', 'determined', 'cheeky']) await expect(page.locator(`#faces svg.face-${f}`)).toHaveCount(1)
  const summit = page.locator('#grid svg.p-summit')
  await expect(summit).toHaveClass(/face-proud/)
  await expect(summit.locator('.fx-confetti')).toBeHidden()
})

test('reduced motion: a still pose, no falling animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(LANDING)
  await expect(figure(page)).toBeVisible()
  await expect(page.locator('#juni-layer')).toHaveClass(/juni-still/)
  await expect(page.locator('#juni-layer svg.juni')).toHaveClass(/p-(idle|point|wave|hands-up|whistle)/)
  await expect(page.locator('#juni-layer svg.juni')).not.toHaveClass(/p-fall/)
  const running = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('#juni-layer')).length)
  expect(running).toBe(0)
})

const HIKE = (id: string) => `./#/hike/${id}?from=SEA&q=3&go=1`

test('hike page: the walk link navigates when Juni is muted', async ({ page }) => {
  await stubWalk(page)
  await page.addInitScript(() => localStorage.setItem('pf-juni', 'off'))
  await page.goto(HIKE('mount-washburn'))
  await page.locator('.hero a.hero-frame').evaluate((a: HTMLElement) => a.click())
  await page.waitForURL(/walks\/mount_washburn\/index\.html\?season=summer/)
  expect(await page.evaluate(() => sessionStorage.getItem('juni-teleport'))).toBeNull()
})

test('hike page: a hike outside teleportHikes opens its walk at once', async ({ page }) => {
  await stubWalk(page)
  // every walk is in teleportHikes now, so take Angels Landing out of the list for this test
  await page.route('**/juni/lines.json', async (r) => {
    const res = await r.fetch()
    const j = await res.json()
    j.teleportHikes = (j.teleportHikes ?? []).filter((h: string) => h !== 'angels-landing')
    await r.fulfill({ response: res, json: j })
  })
  await page.goto(HIKE('angels-landing'))
  await expect(page.locator('.hp-head h1')).toHaveText('Angels Landing')
  await page.locator('.hero a.hero-frame').evaluate((a: HTMLElement) => a.click())
  await page.waitForURL(/walks\/angels_landing\/index\.html\?season=summer/, { timeout: 5000 })
  expect(await page.evaluate(() => sessionStorage.getItem('juni-teleport'))).toBeNull()
})

test('hike page: Mount Washburn teleports, writes the flag, and Back returns', async ({ page }) => {
  await stubWalk(page)
  await page.goto(HIKE('mount-washburn'))
  await expect(page.locator('.hp-head h1')).toContainText('Mount Washburn')
  await expect.poll(() => page.evaluate(() => !!window.JuniGuide?.isReady)).toBe(true)
  await page.locator('.hero a.hero-frame').evaluate((a: HTMLElement) => a.click())
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('juni-teleport'))).not.toBeNull()
  await page.waitForURL(/walks\/mount_washburn\/index\.html\?season=summer/, { timeout: 10000 })
  await page.goBack()
  await page.waitForURL(/#\/hike\/mount-washburn/)
  await expect(page.locator('.hp-head h1')).toContainText('Mount Washburn')
})

for (const [name, url, ready] of [
  ['landing', LANDING, (p: Page) => expect(figure(p)).toBeVisible()],
  ['choice', CHOICE, (p: Page) => expect(figure(p)).toBeVisible()],
  ['explore', './#/', (p: Page) => expect(figure(p)).toBeVisible()],
] as const) {
  test(`axe: ${name} with Juni visible has no serious or critical violations`, async ({ page }) => {
    await page.goto(url)
    await ready(page)
    await expect(page.locator('#juni-layer .juni-mute')).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })
}
