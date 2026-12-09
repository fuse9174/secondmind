import { describe, expect, it } from 'vitest'
import { addWorkDays, isUrgent, quadrantOf, urgentOf, workDaysUntil } from './tasks'
import { migrateState, pruneHolidays } from './migrate'
import { useStore } from '../store'
import { normalizeTask } from './tasks'

const t = (due: string, p: object = {}) => normalizeTask({ id: 'a', title: 'x', due, ...p })
const MON_FRI = { days: 3, work: [1, 2, 3, 4, 5] }
// 2026-12-10 is a Thursday, 2026-12-14 the next Monday
describe('working days', () => {
  it('Thu to next Mon with a weekend off is 2 days, not 4', () => {
    expect(workDaysUntil('2026-12-10', '2026-12-14', MON_FRI)).toBe(2)
    expect(workDaysUntil('2026-12-10', '2026-12-14', 3)).toBe(4) // a bare number counts every day
  })
  it('holidays do not count', () => {
    expect(workDaysUntil('2026-12-10', '2026-12-14', { ...MON_FRI, holidays: ['2026-12-11'] })).toBe(1)
  })
  it('due today or in the past is 0, so urgent', () => {
    expect(workDaysUntil('2026-12-10', '2026-12-10', MON_FRI)).toBe(0)
    expect(isUrgent(t('2026-12-01'), MON_FRI, '2026-12-10')).toBe(true)
  })
  it('urgent window is in working days', () => {
    // Mon 14 is 4 calendar days away: outside a 3-day calendar window, inside a 3 working-day window
    expect(isUrgent(t('2026-12-14'), 3, '2026-12-10')).toBe(false)
    expect(isUrgent(t('2026-12-14'), MON_FRI, '2026-12-10')).toBe(true)
    expect(isUrgent(t('2026-12-16'), MON_FRI, '2026-12-10')).toBe(false) // Fri, Mon, Tue, Wed = 4
  })
  it('a task with no priority and a far due date is Maybe later', () => {
    expect(quadrantOf(t('2026-12-30'), MON_FRI, '2026-12-10')).toBe('q4')
  })
  it('default due date is the first day past the window', () => {
    expect(addWorkDays('2026-12-10', 4, MON_FRI)).toBe('2026-12-16')
    expect(isUrgent(t(addWorkDays('2026-12-10', 4, MON_FRI)), MON_FRI, '2026-12-10')).toBe(false)
  })
  it('settings: damaged work days fall back, at least one stays', () => {
    const s = migrateState({ settings: { workDays: [], holidays: ['x', '2099-12-25'] } }).settings
    expect(s.workDays).toEqual([1, 2, 3, 4, 5])
    expect(s.holidays).toEqual(['2099-12-25'])
    expect(urgentOf(s).work).toEqual([1, 2, 3, 4, 5])
  })
})

describe('stored data from before work days existed', () => {
  it('migrating a v14 state adds the default work days and no holidays', () => {
    const s = migrateState({ tasks: [], settings: { urgentDays: 5, staleDays: 7 } }).settings
    expect(s.workDays).toEqual([1, 2, 3, 4, 5])
    expect(s.holidays).toEqual([])
    expect(s.urgentDays).toBe(5)
  })
})

describe('past holidays', () => {
  it('pruneHolidays keeps today and later, drops earlier, keeps order', () => {
    expect(pruneHolidays(['2026-12-01', '2026-12-09', '2026-12-25'], '2026-12-09')).toEqual(['2026-12-09', '2026-12-25'])
  })
  it('migrateState drops a past holiday', () => {
    expect(migrateState({ settings: { holidays: ['2020-01-01', '2099-01-01'] } }).settings.holidays).toEqual(['2099-01-01'])
  })
  it('addHoliday ignores a past date', () => {
    useStore.getState().reset()
    useStore.getState().addHoliday('2020-01-01'); useStore.getState().addHoliday('2099-01-01')
    expect(useStore.getState().settings.holidays).toEqual(['2099-01-01'])
  })
})
