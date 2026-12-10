import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
/** Every hike has a 3D walk now, so the no-walk variant is tested with the hikes file patched: the hike's walk is taken away. */
export const withoutWalk = (page: Page, id: string) => page.route('**/data/hikes.json', async (route) => {
  const rows = (await (await route.fetch()).json()) as Record<string, unknown>[]
  await route.fulfill({ json: rows.map((h) => (h.id === id ? { ...h, featured: false, walk_path: null } : h)) })
})

/** The number of hikes the app ships, read from the data so adding or removing a hike needs no test edit. */
export const HIKE_COUNT = (JSON.parse(readFileSync(new URL('../public/data/hikes.json', import.meta.url), 'utf8')) as unknown[]).length
