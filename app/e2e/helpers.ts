import type { Page } from '@playwright/test'
/** Every hike has a 3D walk now, so the no-walk variant is tested with the hikes file patched: the hike's walk is taken away. */
export const withoutWalk = (page: Page, id: string) => page.route('**/data/hikes.json', async (route) => {
  const rows = (await (await route.fetch()).json()) as Record<string, unknown>[]
  await route.fulfill({ json: rows.map((h) => (h.id === id ? { ...h, featured: false, walk_path: null } : h)) })
})
