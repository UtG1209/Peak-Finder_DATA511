import type { Hike } from '../data/schema'
import type { ReasonRow } from '../lib/reasons'
import { DIFFICULTY_LABEL } from '../lib/difficulty'
import { fmtLength, type Units } from '../lib/units'
import { Icon, type IconName } from './Icon'
import { MatchNotes } from './MatchNotes'
import type { MatchResult } from '../models/match'

interface Props {
  hike: Hike
  quarterLabel: string
  match: number
  /** For the dealbreaker and closed-month notes. */
  result: Pick<MatchResult, 'dealbreakers' | 'closedMonths'>
  fits: boolean
  rows: ReasonRow[]
  onOpen: () => void
  /** True when the user clicked this hike (tile stays open until closed); false while it is only a hover or the default preview. */
  selected?: boolean
  onClose?: () => void
  units?: Units
}

const iconFor = (r: ReasonRow): IconName => (r.warn ? 'alert' : r.missing || r.note === 'No limit' ? 'dash' : 'check')

/** The preview tile (hover to peek, click a peak to keep it open): photo with name on it, fit line, reasons with icon + words, one button. */
export function HikeCard({ hike, quarterLabel, match, result, fits, rows, onOpen, selected = false, onClose, units = 'us' }: Props) {
  return (
    <aside id="detail" className={selected ? 'selected' : ''} aria-live="polite" aria-label={`${hike.name} summary`}>
      <div className="ph">
        <img src={`${import.meta.env.BASE_URL}${hike.photo.file}`} alt={hike.photo.author.includes('placeholder') ? `${hike.name} (placeholder image)` : `${hike.name}. Photo: ${hike.photo.author}, ${hike.photo.license}`} loading="lazy" />
        {selected && onClose && (
          <button type="button" className="tile-x" aria-label="Close preview" onClick={onClose}><Icon name="close" size={18} /></button>
        )}
        <div className="ph-cap">
          {hike.featured && <span className="ph-tag"><Icon name="walk3d" size={14} /> 3D walk ready</span>}
          {/* the park is shown as the title, but the hike name stays the heading for screen readers */}
          <div className="ph-title">{hike.park_name}</div>
          <h3 className="sub">{hike.name}</h3>
        </div>
      </div>
      <div className="in">
        <div className="fit-line">
          <span className={`fit-pct${fits ? '' : ' out'}`}>{Math.round(match)}%</span>
          <span className="fit-words">{fits ? `match, fits ${quarterLabel}` : `match, past a limit in ${quarterLabel}`}</span>
        </div>
        <MatchNotes dealbreakers={result.dealbreakers} closedMonths={result.closedMonths} />
        <div className="diff-tag"><i className={`d-${hike.difficulty}`} /> {DIFFICULTY_LABEL[hike.difficulty]} · {fmtLength(hike.length_mi, units)} {hike.length_type}</div>
        <div className="rows">
          <div className="rows-head" aria-hidden="true">
            <span className="l">Factor</span>
            <span className="v" title="Typical value from past years (2015 to 2024) for this quarter">Data</span>
            <span className="n" title="Whether that typical value fits the limit you set">Fit</span>
          </div>
          {rows.map((r) => (
            <div key={r.key} className={`row${r.warn ? ' warn' : ''}`}>
              <Icon name={iconFor(r)} size={16} />
              <span className="l">{r.label}</span>
              <span className="v">{r.value}</span>
              <span className="n">{r.note}</span>
            </div>
          ))}
        </div>
        {rows.some((r) => r.missing) && <div className="cost">Left out of the match: {rows.filter((r) => r.missing).map((r) => r.label.toLowerCase()).join(', ')} (no data for this hike).</div>}
        <button type="button" className="go" onClick={onOpen}>
          Open this hike <Icon name="arrow-right" />
        </button>
      </div>
    </aside>
  )
}
