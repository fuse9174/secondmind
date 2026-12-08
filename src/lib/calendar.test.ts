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
  it('a task covers its due day, nothing without one', () => {
    expect(taskRange(t('b', { due: '2026-12-05' }))).toEqual({ start: '2026-12-05', end: '2026-12-05' })
    expect(taskRange(t('d'))).toBeNull()
  })
  it('puts due-day bars in their column and drops other weeks', () => {
    const days = weekOf(new Date(2026, 11, 9)) // 7..13 Dec
    const s = weekSegments([t('a', { due: '2026-12-08' }), t('b', { due: '2026-12-08' }), t('later', { due: '2026-12-12' }), t('out', { due: '2026-12-20' })], days)
    expect(s.map((x) => [x.task.id, x.col, x.span, x.row])).toEqual([['a', 1, 1, 0], ['b', 1, 1, 1], ['later', 5, 1, 0]])
  })
  it('shifts the due date', () => {
    expect(shiftTask(t('b', { due: '2026-12-10' }), -2)).toEqual({ due: '2026-12-08' })
  })
})
