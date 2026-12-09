import { describe, expect, it } from 'vitest'
import { bandOrAny, bandText, defaultFilters, parseFilters, RANGES, serializeFilters, toLimits } from './filters'
import { defaultQuarter } from './quarters'

const params = (s: string) => new URLSearchParams(s)

describe('URL filter state', () => {
  it('parses the CLAUDE.md example URL', () => {
    const f = parseFilters(params('from=SEA&q=3&temp=55-80&crowd=2&smoke=0-3&rain=2-10&travel=1-8&budget=1000-2500&diff=easy,moderate'))
    expect(f).toEqual({ from: 'SEA', q: 3, temp: [55, 80], crowd: 2, smoke: [0, 3], rain: [2, 10], travel: [1, 8], budget: [1000, 2500], people: 1, nights: 1, diff: ['easy', 'moderate'], units: 'us', tempUnits: null, go: false, pick: null, view: '2d' })
  })

  it('reads an old single-number link as "up to" that number', () => {
    const f = parseFilters(params('from=SEA&q=3&smoke=3&rain=10&travel=8&budget=2500'))
    expect(f).toMatchObject({ smoke: [0, 3], rain: [0, 10], travel: [0, 8], budget: [0, 2500] })
  })

  it('writes bands as lo-hi and rejects an inverted band', () => {
    const p = serializeFilters({ ...defaultFilters(), smoke: [1, 4], budget: [1500, 3000] })
    expect(p.get('smoke')).toBe('1-4')
    expect(p.get('budget')).toBe('1500-3000')
    expect(parseFilters(params('rain=9-2')).rain).toBeNull()
  })

  it('pick keeps the open tile through a round trip and ignores junk', () => {
    const f = parseFilters(params('q=2&go=1&pick=angels-landing'))
    expect(f.pick).toBe('angels-landing')
    expect(serializeFilters(f).get('pick')).toBe('angels-landing')
    expect(parseFilters(params('pick=<script>')).pick).toBeNull()
    expect(parseFilters(params('q=2')).pick).toBeNull()
  })

  it('view=3d survives a round trip, is written only when 3D, and junk means 2D', () => {
    const f = parseFilters(params('from=SEA&q=2&go=1&pick=angels-landing&view=3d'))
    expect(f.view).toBe('3d')
    expect(serializeFilters(f).get('view')).toBe('3d')
    expect(parseFilters(serializeFilters(f))).toEqual(f)
    expect(serializeFilters({ ...f, view: '2d' }).has('view')).toBe(false)
    expect(parseFilters(params('view=4d')).view).toBe('2d')
    expect(parseFilters(params('view=')).view).toBe('2d')
    expect(parseFilters(params('q=2')).view).toBe('2d')
  })

  it('go=1 marks that the user pressed Show hikes, and survives a round trip', () => {
    const f = parseFilters(params('from=SEA&q=2&go=1'))
    expect(f.go).toBe(true)
    expect(serializeFilters(f).get('go')).toBe('1')
    expect(parseFilters(params('q=2')).go).toBe(false)
  })

  it('round-trips through serialize', () => {
    const f = parseFilters(params('from=DEN&q=1&temp=40-70&crowd=0&smoke=2'))
    expect(parseFilters(serializeFilters(f))).toEqual(f)
  })

  it('an empty URL means everything wide open', () => {
    const f = parseFilters(params(''), new Date(2026, 10, 18))
    expect(f).toMatchObject({ from: null, temp: null, crowd: null, smoke: null, rain: null, travel: null, diff: [] })
    expect(f.q).toBe(1) // November is Q4, so the next quarter is Q1
  })

  it('ignores junk values', () => {
    const f = parseFilters(params('from=XXX&q=9&temp=hot&crowd=7&diff=extreme,easy'), new Date(2026, 0, 5))
    expect(f.from).toBeNull()
    expect(f.q).toBe(2)
    expect(f.temp).toBeNull()
    expect(f.crowd).toBeNull()
    expect(f.diff).toEqual(['easy'])
  })

  it('rejects an inverted temperature band', () => expect(parseFilters(params('temp=80-60')).temp).toBeNull())

  it('travel only counts when a home city is chosen', () => {
    expect(toLimits({ ...defaultFilters(), travel: [0, 6] }).travelHr).toBeNull()
    expect(toLimits({ ...defaultFilters(), from: 'SEA', travel: [0, 6] }).travelHr).toEqual([0, 6])
  })
})

describe('defaultQuarter', () => {
  it('is the next quarter, wrapping Q4 to Q1', () => {
    expect(defaultQuarter(new Date(2026, 1, 1))).toBe(2)
    expect(defaultQuarter(new Date(2026, 5, 30))).toBe(3)
    expect(defaultQuarter(new Date(2026, 11, 31))).toBe(1)
  })
})

describe('units and Share links', () => {
  it('units=metric round-trips, and anything else means US units', () => {
    const f = parseFilters(params('q=2&units=metric'))
    expect(f.units).toBe('metric')
    expect(serializeFilters(f).get('units')).toBe('metric')
    expect(parseFilters(serializeFilters(f)).units).toBe('metric')
    expect(parseFilters(params('q=2&units=furlongs')).units).toBe('us')
    expect(serializeFilters(parseFilters(params('q=2'))).has('units')).toBe(false) // US is the default, so it stays out of the URL
  })

  it('temperature-only units override the shared setting and survive links', () => {
    const fahrenheit = parseFilters(params('q=2&units=metric&tempunit=f'))
    expect(fahrenheit).toMatchObject({ units: 'metric', tempUnits: 'us' })
    expect(serializeFilters(fahrenheit).get('tempunit')).toBe('f')
    expect(parseFilters(serializeFilters(fahrenheit))).toEqual(fahrenheit)

    const celsius = parseFilters(params('q=2&units=us&tempunit=c'))
    expect(celsius).toMatchObject({ units: 'us', tempUnits: 'metric' })
    expect(parseFilters(params('q=2&units=metric')).tempUnits).toBeNull()
    expect(parseFilters(params('q=2&tempunit=kelvin')).tempUnits).toBeNull()
    expect(serializeFilters({ ...fahrenheit, tempUnits: null }).has('tempunit')).toBe(false)
  })

  it('a pasted Share link restores every control', () => {
    const f = parseFilters(params('from=ATL&q=4&temp=45-75&crowd=1&smoke=2&rain=8&travel=6&diff=hard&units=metric&go=1'))
    expect(f).toEqual({ from: 'ATL', q: 4, temp: [45, 75], crowd: 1, smoke: [0, 2], rain: [0, 8], travel: [0, 6], budget: null, people: 1, nights: 1, diff: ['hard'], units: 'metric', tempUnits: null, go: true, pick: null, view: '2d' })
    expect(parseFilters(serializeFilters(f))).toEqual(f)
  })
})

describe('budget filter', () => {
  it('round-trips through the URL and needs a home city to count', () => {
    const f = parseFilters(new URLSearchParams('from=SEA&q=2&budget=1500-2500'))
    expect(f.budget).toEqual([1500, 2500])
    expect(serializeFilters(f).get('budget')).toBe('1500-2500')
    expect(toLimits(f).budget).toEqual([1500, 2500])
    expect(toLimits({ ...f, from: null }).budget).toBeNull()
    expect(serializeFilters(defaultFilters()).has('budget')).toBe(false)
  })
})

describe('band sliders', () => {
  it('both handles at the ends means Any', () => {
    expect(bandOrAny(0, 30, RANGES.smoke)).toBeNull()
    expect(bandOrAny(0, 12, RANGES.smoke)).toEqual([0, 12])
    expect(bandOrAny(4, 30, RANGES.smoke)).toEqual([4, 30])
  })

  it('says the band in words', () => {
    expect(bandText(null, RANGES.smoke)).toBe('Any')
    expect(bandText([0, 3], RANGES.smoke)).toBe('up to 3')
    expect(bandText([2, 30], RANGES.smoke)).toBe('2 or more')
    expect(bandText([2, 5], RANGES.travel, (h) => `${h} h`)).toBe('2 h–5 h')
  })
})

describe('budget trip (people, nights)', () => {
  it('defaults to 1 person and 1 night, writes only non-default values, and ignores junk', () => {
    const d = parseFilters(params('q=2'))
    expect([d.people, d.nights]).toEqual([1, 1])
    expect(serializeFilters(d).has('people')).toBe(false)
    const f = parseFilters(params('q=2&people=4&nights=7'))
    expect([f.people, f.nights]).toEqual([4, 7])
    const out = serializeFilters(f)
    expect([out.get('people'), out.get('nights')]).toEqual(['4', '7'])
    const junk = parseFilters(params('people=0&nights=99'))
    expect([junk.people, junk.nights]).toEqual([1, 1])
  })
})
