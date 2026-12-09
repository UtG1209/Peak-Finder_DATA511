// Hike page nav (design v6): Back to map, the wordmark, links that scroll to the numbered sections, Share link and the theme toggle.
// The app uses hash routing, so the section links are buttons that scroll, not #anchors.
import { Link, type To } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { ShareButton } from '../../components/RailTools'
import { ThemeToggle } from '../../components/ThemeToggle'

interface Props { backTo: To }

export function HikeNav({ backTo }: Props) {
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  const links = [['when', 'When to go'], ['trail', 'Your route'], ['cost', 'Trip cost'], ['similar', 'Similar hikes']]
  return (
    <nav className="hp-nav" aria-label="Page">
      <a href={`${import.meta.env.BASE_URL}flow/landing/index.html`} className="brand">Peak Finder</a>
      <Link to={backTo} className="back"><Icon name="arrow-left" />Back to map</Link>
      <ul>
        {links.map(([id, name]) => <li key={id}><button type="button" onClick={() => go(id)}>{name}</button></li>)}
      </ul>
      <ShareButton url={window.location.href} />
      <ThemeToggle />
    </nav>
  )
}
