import { beforeEach, describe, expect, it } from 'vitest'
import { dailySummary, dailyText } from './daily'
import { migrateState } from './migrate'
import { useStore } from '@/store'

describe('v51 journal', () => {
  beforeEach(() => useStore.getState().reset())
  it('saves a day and removes it when emptied', () => {
    const { setJournal } = useStore.getState()
    setJournal('2026-12-08', 'Met [[A]]')
    expect(useStore.getState().journal).toEqual({ '2026-12-08': 'Met [[A]]' })
    setJournal('2026-12-08', '  ')
    expect(useStore.getState().journal).toEqual({})
  })
  it('migrate defaults and cleans the journal', () => {
    expect(migrateState({}).journal).toEqual({})
    expect(migrateState({ journal: { a: 'x', b: ' ', c: 5 } }).journal).toEqual({ a: 'x' })
  })
  it('daily summary carries the journal text', () => {
    expect(dailyText(dailySummary([], '2026-12-08', ' Slow day '), 'H')).toBe('H\nJournal\nSlow day')
    expect(dailyText(dailySummary([], '2026-12-08'), 'H')).toBe('H\n- Nothing changed')
  })
})
