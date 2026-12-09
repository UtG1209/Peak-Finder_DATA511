import { useEffect } from 'react'

// The 2D guide (app/public/juni/) is a plain script, never bundled: it is injected once after the window load event
// plus idle time, so it cannot slow the first screen. Calls on JuniGuide wait until it is ready by themselves.
export interface JuniGuideApi {
  stand(opts: { anchor?: string | Element; pose?: string; face?: string; say?: string; enter?: 'fall' | 'walk' | 'pop' | 'none'; side?: 'auto' | 'left' | 'right' | 'below' | 'near-left' | 'near-right' | 'near-below'; bubble?: 'right'; once?: boolean }): void
  moveTo(anchor: string | Element, opts?: Record<string, unknown>): void // opts as stand()
  point(anchor: string | Element, opts?: { say?: string }): void
  say(lineId: string, opts?: { once?: boolean; burst?: boolean }): void
  idleNudge(lineId: string, opts?: { afterMs?: [number, number]; max?: number; pose?: string; anchor?: string | Element }): () => void
  hide(): void
  pose(p: string, opts?: { face?: string }): void
  refresh(): void
  mute(on: boolean): void
  isMuted(): boolean
  canTeleport(hikeId: string): boolean
  teleport(href: string, opts?: { lineId?: string; holdMs?: number; navigate?: (href: string) => void }): void
  isReady: boolean
}

declare global {
  interface Window { JuniGuide?: JuniGuideApi }
}

let loading: Promise<JuniGuideApi | null> | null = null

export function loadJuni(): Promise<JuniGuideApi | null> {
  if (window.JuniGuide) return Promise.resolve(window.JuniGuide)
  loading ??= new Promise(resolve => {
    const inject = () => {
      const s = document.createElement('script')
      s.src = `${import.meta.env.BASE_URL}juni/juni2d.js`
      s.async = true
      s.onload = () => resolve(window.JuniGuide ?? null)
      s.onerror = () => resolve(null)
      document.head.appendChild(s)
    }
    const idle = () => ('requestIdleCallback' in window ? window.requestIdleCallback(inject, { timeout: 3000 }) : setTimeout(inject, 600))
    if (document.readyState === 'complete') idle()
    else window.addEventListener('load', idle, { once: true })
  })
  return loading
}

/** Runs `use` with the guide once it is loaded. `use` may return a cleanup. Safe under StrictMode (the cleanup runs, the next effect re-runs). */
export function useJuni(use: (guide: JuniGuideApi) => void | (() => void), deps: unknown[]): void {
  useEffect(() => {
    let cancelled = false
    let cleanup: void | (() => void)
    void loadJuni().then(g => { if (g && !cancelled) cleanup = use(g) })
    return () => { cancelled = true; if (cleanup) cleanup() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
