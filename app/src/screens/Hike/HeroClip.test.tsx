// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroClip } from './HeroClip'

const props = { hikeId: 'angels-landing', poster: '/photos/al.jpg', label: 'Angels Landing', href: '#/walk' }
let observer: { cb: (e: { isIntersecting: boolean }[]) => void } | null

function setup({ clips = { 'angels-landing': { webm: 1, mp4: 1 } } as object, reduced = false, complete = true } = {}) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(clips) })))
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduced && q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('IntersectionObserver', class { constructor(cb: never) { observer = { cb } } observe() {} disconnect() {} })
  Object.defineProperty(document, 'readyState', { configurable: true, get: () => (complete ? 'complete' : 'loading') })
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
  HTMLMediaElement.prototype.pause = vi.fn()
}
const video = () => document.querySelector('video')

beforeEach(() => { observer = null })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('HeroClip', () => {
  it('shows the poster as a link to the walk', () => {
    setup()
    render(<HeroClip {...props} />)
    expect(screen.getByRole('link').getAttribute('href')).toBe('#/walk')
    expect(screen.getByAltText('Angels Landing')).toBeTruthy()
  })

  it('with reduced motion makes no video and keeps the poster', async () => {
    setup({ reduced: true })
    render(<HeroClip {...props} />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await act(async () => {})
    expect(video()).toBeNull()
    expect(screen.getByAltText('Angels Landing')).toBeTruthy()
  })

  it('with no clip listed shows the still and no video', async () => {
    setup({ clips: {} })
    render(<HeroClip {...props} />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await act(async () => {})
    expect(video()).toBeNull()
  })

  it('waits for the window load event before making the video', async () => {
    setup({ complete: false })
    render(<HeroClip {...props} />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await act(async () => {})
    expect(video()).toBeNull()
    act(() => { window.dispatchEvent(new Event('load')) })
    expect(video()).not.toBeNull()
  })

  it('is hidden until playing fires, WebM before MP4, and plays muted', async () => {
    setup()
    render(<HeroClip {...props} />)
    await waitFor(() => expect(video()).not.toBeNull())
    const v = video()!
    expect([...v.querySelectorAll('source')].map((s) => s.type)).toEqual(['video/webm', 'video/mp4'])
    expect(v.muted).toBe(true)
    expect(v.getAttribute('preload')).toBe('none')
    expect(v.className).not.toContain('is-playing')
    act(() => { v.dispatchEvent(new Event('playing')) })
    expect(v.className).toContain('is-playing')
  })

  it('keeps the poster when the video errors', async () => {
    setup()
    render(<HeroClip {...props} />)
    await waitFor(() => expect(video()).not.toBeNull())
    act(() => { video()!.querySelector('source:last-of-type')!.dispatchEvent(new Event('error')) })
    expect(video()).toBeNull()
    expect(screen.getByAltText('Angels Landing')).toBeTruthy()
  })

  it('pauses off screen and plays again on screen', async () => {
    setup()
    render(<HeroClip {...props} />)
    await waitFor(() => expect(video()).not.toBeNull())
    act(() => observer!.cb([{ isIntersecting: false }]))
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
    act(() => observer!.cb([{ isIntersecting: true }]))
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
  })
})
