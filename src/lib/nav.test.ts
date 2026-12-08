import { describe, expect, it } from 'vitest'
import { LIBRARY, MORE, TABS } from './nav'

describe('phone nav', () => {
  it('has four tabs and no page twice', () => {
    expect(TABS).toHaveLength(4)
    const all = [...TABS, ...MORE, ...LIBRARY]
    expect(new Set(all).size).toBe(all.length)
  })
  it('keeps Overview first and covers the 11 pages', () => {
    expect(TABS[0]).toBe('Overview')
    expect(TABS.length + MORE.length + LIBRARY.length).toBe(11)
  })
})
