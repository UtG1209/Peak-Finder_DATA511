// dist/walks must hold only what a visitor's browser can load: no build working files.
// BUILD_REPORT.md and .optimized.json are written by pipeline/walks and are for the team (they stay in walks/ in git).
// app/vite.config.ts filters them out of the copy; this check proves it. Returns a list of error strings.
import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

export const BUILD_FILE = /^(BUILD_REPORT\.md|\.optimized\.json)$/
export const isBuildFile = (name) => BUILD_FILE.test(name)

export function checkDistWalks(distWalks) {
  if (!existsSync(distWalks)) return [] // SKIP_WALKS=1 builds leave the walks out
  const errs = []
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (isBuildFile(e.name)) errs.push(`${relative(distWalks, p)}: build file in dist/walks (should not ship; see the walks copy filter in app/vite.config.ts)`)
    }
  }
  walk(distWalks)
  return errs
}
