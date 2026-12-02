// Hike page nav (design v6): Back to map, the wordmark, links that scroll to the numbered sections, Share link and the theme toggle.
// The app uses hash routing, so the section links are buttons that scroll, not #anchors.
import { Link, type To } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { ShareButton } from '../../components/RailTools'
import { ThemeToggle } from '../../components/ThemeToggle'

interface Props { backTo: To; hasAdvice: boolean }

export function HikeNav({ backTo, hasAdvice }: Props) {
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  const links = [['when', 'When'], ...(hasAdvice ? [['advice', 'Advice vs data']] : []), ['trail', 'On the trail'], ['cost', 'How much'], ['similar', 'Similar']]
  return (
    <nav className="hp-nav" aria-label="Page">
      <Link to={backTo} className="back"><Icon name="arrow-left" />Back to map</Link>
      <Link to={backTo} className="brand">Peak Finder</Link>
      <ul>
        {links.map(([id, name]) => <li key={id}><button type="button" onClick={() => go(id)}>{name}</button></li>)}
      </ul>
      <ShareButton url={window.location.href} />
      <ThemeToggle />
    </nav>
  )
}
