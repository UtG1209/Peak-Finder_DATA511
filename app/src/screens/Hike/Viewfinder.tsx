/** The viewfinder corners. They sit at the middle of the photo for every hike: the photos differ, so nothing here claims to be locked on the trail. */
export function Viewfinder({ children }: { children?: React.ReactNode }) {
  return (
    <span className="vf">
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 22V0h22M78 0h22v22M100 78v22H78M22 100H0V78" /></svg>
      {children}
    </span>
  )
}
