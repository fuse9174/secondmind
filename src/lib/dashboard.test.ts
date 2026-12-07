import { describe, expect, it } from 'vitest'
import { DEFAULT_DASH, normalizeDash } from './dashboard'

describe('normalizeDash', () => {
  it('falls back to the default layout for missing data', () => {
    expect(normalizeDash(undefined)).toEqual(DEFAULT_DASH)
  })
  it('drops unknown or duplicate widgets and fixes sizes', () => {
    const d = normalizeDash({ items: [{ id: 'open', size: 5 }, { id: 'nope', size: 3 }, { id: 'open', size: 3 }, { id: 'chart', size: 12 }], chart: { series: ['done', 'bogus'], weeks: 7 } })
    expect(d.items).toEqual([{ id: 'open', size: 3 }, { id: 'chart', size: 12 }])
    expect(d.chart).toEqual({ series: ['done'], weeks: 8 })
  })
  it('keeps an empty dashboard empty', () => {
    expect(normalizeDash({ items: [] }).items).toEqual([])
  })
})
