// The guided start's steps (the rail opens them one at a time, see Explore) and the tip bar shown after "Show hikes".
export interface NavStep {
  id: string
  label: string
  done: boolean
}

/** After the map is shown: the next useful thing to try. */
export function NextTip({ visible }: { visible: boolean }) {
  if (!visible) return null
  return (
    <div className="tip" role="note">
      <b>Tip</b> Hover a peak to preview it, click to pin it. Open the hike to compare all four quarters and see the typical cost.
    </div>
  )
}
