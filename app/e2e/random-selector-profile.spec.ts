import { expect, test } from '@playwright/test'

for (const viewport of [
  { width: 1400, height: 850, label: 'desktop' },
  { width: 390, height: 844, label: 'phone' },
]) {
  test(`landed hike elevation profile spans the panel on ${viewport.label}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./flow/random/index.html?pick=emerald-lake')

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'year')
    await expect(page.locator('#yProf')).toBeVisible()
    const profileLine = page.locator('#profSvg .p-ink')
    await expect(profileLine).toBeAttached()
    await expect(profileLine).not.toHaveClass(/draw/)
    expect(await profileLine.getAttribute('d')).toMatch(/L990(?:\.0)? [\d.]+$/)
    await expect(page.locator('#profCap, #yCredit')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/Along the trail|Photo:/)

    const widths = await page.locator('#yProf').evaluate((panel) => {
      const style = getComputedStyle(panel)
      return {
        profile: panel.querySelector('#profSvg')!.getBoundingClientRect().width,
        content: panel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      }
    })
    expect(widths.profile).toBeGreaterThan(widths.content * 0.98)
  })
}
