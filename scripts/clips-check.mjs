// Rules for the hero loop clips in app/public/clips (contract: docs/work/ui-design-plan.md, runbook: docs/WALK_CLIPS.md).
//   - every hike in walks/manifest.json has <id>.webm, <id>.mp4 and <id>.jpg
//   - no clip exists for a hike without a walk
//   - each video file is at most 1.5 MB
//   - clips.json lists every clip with its real byte sizes
// checkClips returns a list of error strings (empty = fine). check-budget.mjs runs it.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

export const MAX_CLIP_BYTES = 1_500_000
export const MAX_TOTAL_BYTES = 40 * 1024 * 1024
const KINDS = ['webm', 'mp4', 'jpg']

export function checkClips({ clipsDir, manifestPath }) {
  const errs = []
  if (!existsSync(clipsDir)) return [`clips folder not found: ${clipsDir}`]
  const walkIds = new Set(Object.values(JSON.parse(readFileSync(manifestPath, 'utf8')).walks).map((w) => w.hike_id))
  const files = readdirSync(clipsDir).filter((f) => f !== 'clips.json' && !f.startsWith('.'))
  const sizes = {}
  let total = 0
  for (const f of files) {
    const m = /^(.+)\.(webm|mp4|jpg)$/.exec(f)
    if (!m) { errs.push(`${f}: not a clip file (only <hike-id>.webm, .mp4, .jpg and clips.json belong here)`); continue }
    const [, id, ext] = m
    const size = statSync(join(clipsDir, f)).size
    total += size
    if (!walkIds.has(id)) errs.push(`${f}: no walk for ${id} in walks/manifest.json (hikes without a walk get no clip)`)
    if (ext !== 'jpg' && size > MAX_CLIP_BYTES) errs.push(`${f}: ${(size / 1e6).toFixed(2)} MB is over the 1.5 MB limit`)
    ;(sizes[id] ??= {})[ext] = size
  }
  for (const id of walkIds) for (const k of KINDS) if (sizes[id]?.[k] === undefined) errs.push(`${id}.${k}: missing (every walk needs a clip, an mp4 and a poster)`)
  if (total > MAX_TOTAL_BYTES) errs.push(`clips total ${(total / 1048576).toFixed(1)} MiB is over the 40 MiB budget`)

  const indexPath = join(clipsDir, 'clips.json')
  if (!existsSync(indexPath)) return [...errs, 'clips.json is missing (run: python3 pipeline/walks/make_clip.py --index-only)']
  const index = JSON.parse(readFileSync(indexPath, 'utf8'))
  const expected = Object.fromEntries(Object.entries(sizes).filter(([, v]) => v.webm !== undefined && v.mp4 !== undefined).map(([id, v]) => [id, { webm: v.webm, mp4: v.mp4 }]))
  if (JSON.stringify(sortKeys(index)) !== JSON.stringify(sortKeys(expected))) errs.push('clips.json does not match the files in the folder (run: python3 pipeline/walks/make_clip.py --index-only)')
  return errs
}

const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]))
