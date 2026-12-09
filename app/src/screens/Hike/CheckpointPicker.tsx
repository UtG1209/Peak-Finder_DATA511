// The checkpoint dropdown of the selection bar. A fixed-size box that keeps one line (long names end in an ellipsis); the open list
// wraps every name in full. Built as a listbox button because a native <select> cannot wrap its options.
// Keyboard: Down/Up/Home/End move, Enter or Space picks, Esc closes. Look: selectionBar.css.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../../components/Icon'

export interface CheckpointOption { i: number; text: string }

interface Props {
  options: CheckpointOption[]
  value: number
  onChange: (i: number) => void
  labelledBy: string
  title?: string
}

export function CheckpointPicker({ options, value, onChange, labelledBy, title }: Props) {
  const [open, setOpen] = useState(false)
  const at = Math.max(0, options.findIndex((o) => o.i === value))
  const [hi, setHi] = useState(at)
  const root = useRef<HTMLDivElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  useEffect(() => {
    if (open) root.current?.querySelector('[aria-selected="true"], .hi')?.scrollIntoView({ block: 'nearest' })
  }, [open, hi])

  const show = () => { setHi(at); setOpen(true) }
  const pick = (idx: number) => { onChange(options[idx].i); setOpen(false) }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); return }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      if (!open) { show(); return }
      setHi((h) => (e.key === 'Home' ? 0 : e.key === 'End' ? last : Math.min(last, Math.max(0, h + (e.key === 'ArrowDown' ? 1 : -1)))))
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault()
      pick(hi)
    }
  }

  return (
    <div className="cp-pick" ref={root}>
      <button type="button" className="cp-btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-labelledby={labelledBy} title={title} aria-activedescendant={open ? `${listId}-${hi}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey} onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node)) setOpen(false) }}>
        <span className="cp-val">{options[at]?.text}</span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <ul className="cp-list" role="listbox" id={listId} aria-labelledby={labelledBy}>
          {options.map((o, idx) => (
            <li key={o.i} id={`${listId}-${idx}`} role="option" aria-selected={o.i === value} className={idx === hi ? 'hi' : undefined}
              onPointerEnter={() => setHi(idx)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(idx)}>{o.text}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
