// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useScrollProgress } from './useScrollProgress'

function Probe() {
  const ref = useRef<HTMLDivElement>(null)
  useScrollProgress(ref, 200)
  return <main className="hikepage"><div ref={ref} data-testid="hero" /></main>
}
const mq = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }))
const hold = () => (document.querySelector('[data-testid=hero]') as HTMLElement).style.getPropertyValue('--hold')
const scrollTo = (y: number) => {
  const box = document.querySelector('.hikepage') as HTMLElement
  box.scrollTop = y
  box.dispatchEvent(new Event('scroll'))
}
const frames = () => new Promise((r) => requestAnimationFrame(() => r(null)))

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('useScrollProgress', () => {
  it('follows the scroll of .hikepage from 0 to 1 over the distance and stops at 1', async () => {
    mq(true)
    render(<Probe />)
    expect(hold()).toBe('0')
    scrollTo(110); await frames()
    expect(hold()).toBe('0.55')
    scrollTo(900); await frames()
    expect(hold()).toBe('1')
  })

  it('stays 0 with reduced motion or on a phone (the media query does not match)', async () => {
    mq(false)
    render(<Probe />)
    scrollTo(150); await frames()
    expect(hold()).toBe('0')
  })
})
