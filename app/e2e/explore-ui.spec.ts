import { expect, test, type Page } from '@playwright/test'

// Explore interactions added with the restyle: quarter re-sort, the designed empty state, the guide.
const names = (page: Page) => page.locator('.ranked li .name').allTextContents()

test('changing the quarter keeps 23 rows and can change the order', async ({ page }) => {
  await page.goto('./#/?from=SEA&q=1&temp=60-80&go=1')
  await expect(page.locator('.ranked li')).toHaveCount(23)
  const q1 = await names(page)
  await page.getByRole('button', { name: /^Q3/ }).click()
  await expect(page).toHaveURL(/q=3/)
  await expect(page.locator('.ranked li')).toHaveCount(23)
  await expect.poll(() => names(page)).not.toEqual(q1) // the list re-sorts a moment after the URL changes
  const q3 = await names(page)
  expect([...q3].sort()).toEqual([...q1].sort()) // same hikes, new order
})

test('empty state offers a one-click fix that brings hikes back', async ({ page }) => {
  await page.goto('./#/?from=SEA&q=3&temp=0-5&crowd=0&smoke=0&rain=0&go=1')
  const empty = page.locator('.rail .empty')
  await expect(empty).toContainText('No hike fits all your limits')
  await expect(empty).toContainText(/Allowing .+ adds \d+/)
  await empty.getByRole('button', { name: 'Allow it' }).click()
  await expect(page.locator('#count b')).not.toHaveText('0')
})

test('guide steps tick off and Show hikes unblurs the map', async ({ page }) => {
  await page.goto('./#/')
  const guide = page.locator('.guide')
  await expect(guide.locator('.steps li')).toHaveCount(3)
  await expect(guide.locator('.steps li.now')).toHaveCount(1)
  await page.getByLabel('Home city').selectOption('SEA')
  await expect(guide.locator('.steps li.done')).toHaveCount(1)
  await guide.getByRole('button', { name: /Show hikes/ }).click()
  await expect(page).toHaveURL(/go=1/)
  await expect(page.locator('#mapPane')).not.toHaveClass(/blurred/)
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.tip')).toContainText('peak')
})

test('guided card A leaves map pins visible on desktop and phone', async ({ page }) => {
  const checkVisiblePins = async () => {
    await page.waitForFunction(() => {
      const m = (window as unknown as { __map?: { loaded: () => boolean; querySourceFeatures: (s: string) => unknown[] } }).__map
      return !!m?.loaded() && m.querySourceFeatures('hikes').length > 0
    })
    const result = await page.evaluate(() => {
      const m = (window as unknown as {
        __map: {
          querySourceFeatures: (s: string) => { geometry: { coordinates: [number, number] } }[]
          project: (coordinates: [number, number]) => { x: number; y: number }
        }
      }).__map
      const pane = document.querySelector('#mapPane')!.getBoundingClientRect()
      const guide = document.querySelector('.guide')!.getBoundingClientRect()
      const pins = m.querySourceFeatures('hikes').map((feature) => {
        const point = m.project(feature.geometry.coordinates)
        return { x: pane.left + point.x, y: pane.top + point.y }
      }).filter((point) => point.x >= pane.left && point.x <= pane.right && point.y >= pane.top && point.y <= pane.bottom)
      return { pane: { top: pane.top, height: pane.height, width: pane.width }, guide: { top: guide.top, left: guide.left, right: guide.right },
        visible: pins.filter((point) => point.x < guide.left || point.x > guide.right || point.y < guide.top || point.y > guide.bottom).length }
    })
    expect(result.visible, 'at least one map pin stays outside the guide card').toBeGreaterThan(0)
    return result
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  const desktop = await checkVisiblePins()
  expect(desktop.guide.left).toBeGreaterThan(desktop.pane.width / 2)

  await page.setViewportSize({ width: 390, height: 800 })
  await page.evaluate(() => sessionStorage.removeItem('pf-map-view')) // each viewport gets the fresh whole-US starting extent
  await page.goto('./')
  const phone = await checkVisiblePins()
  expect(phone.guide.top).toBeGreaterThan(phone.pane.top + phone.pane.height / 3)
})

test('the bare address opens the welcome page, and the app is still one click or one link away', async ({ page }) => {
  await page.goto('./')
  await expect(page).toHaveURL(/flow\/landing\/index\.html/)
  await expect(page.getByRole('heading', { name: /Welcome to Peak Finder/i })).toBeVisible()
  await page.goto('./#/?q=3&go=1') // a shared link goes straight to Explore
  await expect(page.locator('#mapPane')).toBeVisible()
})

test('budget filter: needs a home city, then hikes over the budget turn grey and the URL keeps it', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  const slider = page.getByLabel(/Max trip budget/)
  await expect(slider).toBeDisabled()
  await page.getByLabel('Home city').selectOption('SEA')
  await expect(slider).toBeEnabled()
  const fitting = async () => Number(await page.locator('#count b').innerText())
  const all = await fitting()
  await slider.fill('1500')
  await expect(page).toHaveURL(/budget=1500/)
  await expect.poll(fitting).toBeLessThan(all)
  await slider.fill('6000') // the far end is "Any"
  await expect(page).not.toHaveURL(/budget=/)
  await expect.poll(fitting).toBe(all)
})
