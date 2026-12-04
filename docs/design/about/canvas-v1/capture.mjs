// From the repository root, serve the repo on port 8765 first; see README.md.
import { chromium } from '../../../../app/node_modules/playwright/index.mjs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const out = dirname(fileURLToPath(import.meta.url))
const browser = await chromium.launch({ headless: true })
try {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 800 } })) {
    for (const theme of ['dark', 'light']) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
      await page.goto('http://127.0.0.1:8765/docs/design/about/canvas-v1/', { waitUntil: 'networkidle' })
      await page.locator('#sources-list .source').first().waitFor()
      await page.locator('#cost-list .source').first().waitFor()
      await page.locator('#advice-list article').first().waitFor()
      await page.evaluate((value) => { document.documentElement.dataset.theme = value }, theme)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: join(out, `${size}-${theme}-overview.png`) })
      await page.screenshot({ path: join(out, `${size}-${theme}-full.png`), fullPage: true })
      for (const section of ['sources', 'match', 'cost', 'times', 'limits', 'advice']) {
        await page.locator(`#${section}`).scrollIntoViewIfNeeded()
        await page.screenshot({ path: join(out, `${size}-${theme}-${section}.png`) })
      }
      await page.close()
    }
  }
} finally { await browser.close() }
