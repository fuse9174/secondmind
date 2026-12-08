import { describe, expect, it } from 'vitest'
import { before, burnup, periodFor, periodKpis, risks, workload } from './reporting'
import { normalizeTask } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => normalizeTask({ id, title: id, createdAt: '2026-11-01T09:00:00', ...o })
const P = { start: '2026-12-01', end: '2026-12-31' }

describe('reporting maths', () => {
  it('periods: Monday-first week, month, and the one before', () => {
    expect(periodFor('week', '2026-12-08')).toEqual({ start: '2026-12-07', end: '2026-12-13' })
    expect(periodFor('quarter', '2026-12-08')).toEqual({ start: '2026-10-01', end: '2026-12-31' })
    expect(before(P)).toEqual({ start: '2026-11-01', end: '2026-11-30' })
    expect(before(periodFor('quarter', '2026-12-08'))).toEqual({ start: '2026-07-01', end: '2026-09-30' })
    expect(before({ start: '2026-12-07', end: '2026-12-13' })).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  })
  it('kpis count only tasks finished in the period; rates are null with no data', () => {
    const ts = [
      t('a', { status: 'done', startedAt: '2026-12-01T09:00:00', finishedAt: '2026-12-03T09:00:00', due: '2026-12-05', estimate: 4 }),
      t('b', { status: 'done', startedAt: '2026-12-01T09:00:00', finishedAt: '2026-12-10T09:00:00', due: '2026-12-05', estimate: 2 }),
      t('c', { status: 'done', finishedAt: '2026-11-20T09:00:00', due: '2026-11-25' }),
      t('d', { estimate: 6 }),
    ]
    const k = periodKpis(ts, P)
    expect(k).toMatchObject({ throughput: 2, onTime: 0.5, medianHours: (48 + 216) / 2, doneHours: 6, plannedHours: 6, created: 0 })
    expect(periodKpis([], P)).toMatchObject({ throughput: 0, onTime: null, medianHours: null })
  })
  it('burn-up: scope and done counted at the end of each day, last point is the period end', () => {
    const ts = [t('a', { createdAt: '2026-11-01T09:00:00', status: 'done', finishedAt: '2026-12-02T09:00:00' }), t('b', { createdAt: '2026-12-03T09:00:00' })]
    const b = burnup(ts, { start: '2026-12-01', end: '2026-12-04' })
    expect(b.map((x) => [x.date, x.scope, x.done])).toEqual([['2026-12-01', 1, 0], ['2026-12-02', 1, 1], ['2026-12-03', 2, 1], ['2026-12-04', 2, 1]])
    expect(burnup(ts, { start: '2026-01-01', end: '2026-12-31' }).at(-1)!.date).toBe('2026-12-31')
  })
  it('workload: hours first, unassigned last, done work ignored', () => {
    const w = workload([t('a', { assignee: 'Ann', estimate: 3 }), t('b', { assignee: 'Bob', estimate: 8 }), t('c'), t('d', { assignee: 'Ann' }), t('e', { assignee: 'Bob', status: 'done', estimate: 50 })])
    expect(w).toEqual([{ name: 'Bob', count: 1, hours: 8, unestimated: 0 }, { name: 'Ann', count: 2, hours: 3, unestimated: 1 }, { name: '', count: 1, hours: 0, unestimated: 1 }])
  })
  it('risks: overdue, open questions and decisions in the period', () => {
    const a = t('a', { due: '2026-12-01', history: [{ at: '2026-12-05T10:00:00', text: 'Use SQLite', kind: 'decision' }, { at: '2026-12-06T10:00:00', text: 'Who signs?', kind: 'question', resolved: false }, { at: '2026-12-06T11:00:00', text: 'old', kind: 'question', resolved: true }] })
    const r = risks([a, t('b', { due: '2026-12-20' })], [a], '2026-12-08', 7, P)
    expect(r.overdue.map((x) => x.id)).toEqual(['a'])
    expect(r.questions.map((x) => x.text)).toEqual(['Who signs?'])
    expect(r.decisions.map((x) => x.text)).toEqual(['Use SQLite'])
  })
})
