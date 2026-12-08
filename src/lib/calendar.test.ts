import { describe, expect, it } from 'vitest'
import { monthWeeks, shiftTask, taskRange, weekOf, weekSegments } from './calendar'
import { normalizeTask } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => normalizeTask({ id, title: id, ...o })

describe('calendar maths', () => {
  it('month grid is 6 Monday-first weeks', () => {
    const w = monthWeeks(new Date(2026, 11, 15))
    expect(w).toHaveLength(6)
    expect(w[0][0]).toBe('2026-11-30') // 1 Dec 2026 is a Tuesday
    expect(w[5][6]).toBe('2027-01-10')
    expect(weekOf(new Date(2026, 11, 13))[0]).toBe('2026-12-07') // a Sunday belongs to the week before
  })
  it('a task covers start to due, one day with one date, nothing with none', () => {
    expect(taskRange(t('a', { start: '2026-12-02', due: '2026-12-05' }))).toEqual({ start: '2026-12-02', end: '2026-12-05' })
    expect(taskRange(t('b', { due: '2026-12-05' }))).toEqual({ start: '2026-12-05', end: '2026-12-05' })
    expect(taskRange(t('c', { start: '2026-12-09', due: '2026-12-05' }))).toEqual({ start: '2026-12-05', end: '2026-12-09' })
    expect(taskRange(t('d'))).toBeNull()
  })
  it('clips bars to the week and packs overlaps into rows', () => {
    const days = weekOf(new Date(2026, 11, 9)) // 7..13 Dec
    const s = weekSegments([t('long', { start: '2026-12-03', due: '2026-12-09' }), t('over', { start: '2026-12-08', due: '2026-12-10' }), t('later', { due: '2026-12-12' }), t('out', { due: '2026-12-20' })], days)
    expect(s.map((x) => [x.task.id, x.col, x.span, x.row, x.left, x.right])).toEqual([['long', 0, 3, 0, true, false], ['over', 1, 3, 1, false, false], ['later', 5, 1, 0, false, false]])
  })
  it('shifts only the dates a task has', () => {
    expect(shiftTask(t('a', { start: '2026-12-30', due: '2027-01-02' }), 3)).toEqual({ start: '2027-01-02', due: '2027-01-05' })
    expect(shiftTask(t('b', { due: '2026-12-10' }), -2)).toEqual({ due: '2026-12-08' })
  })
})
