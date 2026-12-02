// The Hike page hero frame: the still photo, a doorway to the 3D walk, and (when the hike has a clip) an 8 s muted loop on top of it.
// Contract (docs/work/ui-design-plan.md): clips live in public/clips/<id>.webm|.mp4 and are listed in clips.json. The video is only created after
// the window load event, stays invisible until it is really playing, and is dropped (poster stays) on reduced motion or any error.
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'

interface Props {
  hikeId: string
  /** The still photo URL: shown always, and the whole frame when there is no clip. */
  poster: string
  label: string
  /** The walk link (same action as the "Walk it in 3D" button). */
  href: string
  onClick?: React.MouseEventHandler<HTMLAnchorElement>
  /** Told once clips.json is read, so the page can print the clip credit only when a clip exists. */
  onHasClip?: (has: boolean) => void
  /** Drawn over the frame (the viewfinder tag). */
  children?: React.ReactNode
  /** Extra class on the frame (the page adds "shot"). */
  className?: string
  /** Keep the frame out of the tab order and the reading order (the match cut repeats the hero link). */
  decorative?: boolean
}

const base = import.meta.env.BASE_URL
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function HeroClip({ hikeId, poster, label, href, onClick, onHasClip, children, className, decorative }: Props) {
  const [hasClip, setHasClip] = useState(false)
  const [loaded, setLoaded] = useState(() => document.readyState === 'complete')
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLAnchorElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let live = true
    fetch(`${base}clips/clips.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((list: Record<string, unknown>) => { if (live) { setHasClip(hikeId in list); onHasClip?.(hikeId in list) } })
      .catch(() => {}) // no list, no clip: the still photo is the page
    return () => { live = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hikeId])

  useEffect(() => {
    if (loaded) return
    const on = () => setLoaded(true)
    window.addEventListener('load', on)
    return () => window.removeEventListener('load', on)
  }, [loaded])

  const showVideo = hasClip && loaded && !failed && !reduced()

  useEffect(() => {
    const v = video.current
    if (!showVideo || !v || !frame.current) return
    const play = () => v.play().catch(() => setFailed(true))
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? play() : v.pause()))
    io.observe(frame.current)
    return () => io.disconnect()
  }, [showVideo])

  return (
    <a ref={frame} className={className ? `hero-frame ${className}` : 'hero-frame'} href={href} onClick={onClick}
      {...(decorative ? { tabIndex: -1, 'aria-hidden': true } : {})}>
      <img src={poster} alt={decorative ? '' : label} />
      {showVideo && (
        <video ref={video} className={playing ? 'is-playing' : undefined} muted loop playsInline preload="none" aria-hidden="true"
          onPlaying={() => setPlaying(true)} onErrorCapture={() => setFailed(true)}>
          <source src={`${base}clips/${hikeId}.webm`} type="video/webm" />
          <source src={`${base}clips/${hikeId}.mp4`} type="video/mp4" />
        </video>
      )}
      {hasClip && <span className="hero-badge"><Icon name="walk3d" size={16} />3D walk ready</span>}
      {children}
    </a>
  )
}
