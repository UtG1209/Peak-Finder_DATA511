import { chromium } from '../../../../app/node_modules/playwright/index.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const browser = await chromium.launch({headless:true});
const base = pathToFileURL(resolve('docs/design/states/canvas-v1/index.html')).href;
for (const state of ['loading','failed','unknown','no-match','no-city','missing']) for (const theme of ['dark','light']) for (const [size,width,height] of [['desktop',1440,900],['phone',390,800]]) {
 const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 await page.goto(`${base}?state=${state}&theme=${theme}`); await page.screenshot({path:`docs/design/states/canvas-v1/${state}-${theme}-${size}.png`}); await page.close();
}
await browser.close();
