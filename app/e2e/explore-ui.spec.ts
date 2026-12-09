import { expect, test, type Page } from '@playwright/test'

// Explore interactions added with the restyle: quarter re-sort, the designed empty state, the guided start.
const names = (page: Page) => page.locator('.ranked li .name').allTextContents()

test('changing the quarter keeps 23 rows and can change the order', async ({ page }) => {
  await page.goto('./#/?from=SEA&q=1&temp=60-80&go=1')
  await expect(page.locator('.ranked li')).toHaveCount(7) // few hikes at 100%, so the list is topped up to seven
  await page.getByRole('button', { name: 'Show all 23 hikes' }).click()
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

test('guided start: the rail opens one step at a time and Show hikes unblurs the map', async ({ page }) => {
  await page.goto('./#/')
  const cue = page.locator('.stepcue')
  await expect(cue).toContainText('Step 1 of 3')
  await page.getByLabel('Home city').selectOption('SEA')
  await expect(cue).toContainText('Step 2 of 3')
  await page.getByRole('button', { name: /^Show hikes/ }).click()
  await expect(page.locator('#mapPane')).not.toHaveClass(/blurred/)
  await expect(cue).toHaveCount(0)
  await expect(page.locator('.tip')).toContainText('peak')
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
  const slider = page.getByLabel(/^Trip budget \(.*\), highest$/)
  await expect(slider).toBeDisabled()
  await page.getByLabel('Home city').selectOption('SEA')
  await expect(slider).toBeEnabled()
  const fitting = async () => Number(await page.locator('#count b').innerText())
  const all = await fitting()
  // the default trip is 1 person, 1 night: pick a bigger party and more nights, so $1,500 is a real limit
  await expect(page.getByLabel(/Trip budget \(1 person, 1 night\), highest/)).toBeVisible()
  await page.getByLabel('Travellers').selectOption('4')
  await page.getByLabel('Nights').selectOption('5')
  await expect(page).toHaveURL(/people=4/)
  await expect(page).toHaveURL(/nights=5/)
  await expect(page.getByLabel(/Trip budget \(4 people, 5 nights\), highest/)).toBeVisible()
  await slider.fill('1500')
  await expect(page).toHaveURL(/budget=\d+-1500/) // the low end follows the trip size
  await expect.poll(fitting).toBeLessThan(all)
  await slider.fill((await slider.getAttribute('max'))!) // both handles at the ends is "Any" (the far end grows with a bigger trip)
  await expect(page).not.toHaveURL(/budget=/)
  await expect.poll(fitting).toBe(all)
})

test('band sliders: the low handle sets a minimum and the URL keeps both ends', async ({ page }) => {
  await page.goto('./#/?q=3&go=1')
  const fitting = async () => Number(await page.locator('#count b').innerText())
  const all = await fitting()
  await page.getByLabel('Wet days in the quarter, lowest').fill('20')
  await expect(page).toHaveURL(/rain=20-30/)
  await expect.poll(fitting).toBeLessThan(all)
  await page.getByLabel('Wet days in the quarter, lowest').fill('0')
  await expect(page).not.toHaveURL(/rain=/)
  await expect.poll(fitting).toBe(all)
})
