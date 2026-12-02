// The page ends on the hero's own frame (design v6 "match cut"): the same photo and clip, now the doorway into the 3D walk. Walk hikes only.
// The clip plays only while this section is on screen (HeroClip's observer).
import { Link, type To } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import type { Hike } from '../../data/schema'
import { QUARTERS } from '../../lib/quarters'
import { HeroClip } from './HeroClip'
import { photoUrl, walkClick } from './heroLinks'
import { Viewfinder } from './Viewfinder'
import { useProfile } from './useProfile'

interface Props { hike: Hike; walkHref: string; q: number; backTo: To; onWalkStart?: () => void }

export function MatchCut({ hike, walkHref, q, backTo, onWalkStart }: Props) {
  const stops = useProfile(hike.id)?.checkpoints.length ?? 0
  const { season, label } = QUARTERS[q - 1]
  return (
    <section className="cut" id="walk" aria-labelledby="h-walk">
      <HeroClip hikeId={hike.id} poster={photoUrl(hike)} label={hike.name} href={walkHref} className="shot" decorative>
        <Viewfinder />
      </HeroClip>
      <div className="copy">
        <p className="eyebrow">Next: the 3D walk, {season} view</p>
        <h2 className="h2big" id="h-walk">Walk {hike.name} in 3D</h2>
        <p className="desc">
          {stops > 1 ? `${stops} stops, C0 to C${stops - 1}, on the real terrain. ` : 'Real terrain. '}
          The season follows your quarter: {label} is {season}.
        </p>
        <div className="hero-cta">
          <a className="go" href={walkHref} onClick={walkClick(onWalkStart)}><Icon name="walk3d" />Walk it in 3D<span className="sr-only"> ({season} view)</span></a>
          <Link to={backTo} className="back">Back to map</Link>
        </div>
      </div>
    </section>
  )
}
