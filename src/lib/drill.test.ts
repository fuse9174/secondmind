import { describe, expect, it } from 'vitest'
import { drill } from './drill'
import { computeStats, normalizeTask, weeklyFlow } from './tasks'
import type { Task } from './types'

const today = '2026-12-09' // Wednesday
const t = (o: Partial<Task>): Task => ({ ...normalizeTask({ id: Math.random().toString(36), title: 'x' }), ...o })
const tasks = [
  t({ due: '2026-12-01' }), t({ due: today, priority: 'high' }), t({ status: 'inprogress', due: '2026-12-12', priority: 'low' }),
  t({ status: 'waiting' }), t({ status: 'done', finishedAt: '2026-12-08T10:00:00Z', createdAt: '2026-12-01T00:00:00Z' }),
  t({ status: 'done', finishedAt: '2026-11-20T10:00:00Z' }), t({ project: 'A', tags: ['x'] }),
]
const ctx = { today, urgentDays: 3 }

describe('drill agrees with computeStats', () => {
  const s = computeStats(tasks, today, 3, 7)
  it('counts', () => {
    expect(drill('open', tasks, ctx)).toHaveLength(s.total - s.done)
    expect(drill('overdue', tasks, ctx)).toHaveLength(s.overdue)
    expect(drill('today', tasks, ctx)).toHaveLength(s.today)
    expect(drill('inprogress', tasks, ctx)).toHaveLength(s.inprogress)
    expect(drill('waiting', tasks, ctx)).toHaveLength(s.waiting)
    expect(drill('blocked', tasks, ctx)).toHaveLength(s.blocked)
    expect(drill('urgent', tasks, ctx)).toHaveLength(s.urgent.length)
  })
  it('quadrants and due days', () => {
    s.byQuadrant.forEach((q) => expect(drill(`q:${q.id}`, tasks, ctx)).toHaveLength(q.total - q.done))
    s.week.forEach((d) => expect(drill(`due:${d.date}`, tasks, ctx)).toHaveLength(d.count))
  })
  it('weeks match weeklyFlow', () => {
    const w = weeklyFlow(tasks, today, 3)
    w.forEach((x) => { expect(drill(`created:${x.start}`, tasks, ctx)).toHaveLength(x.created); expect(drill(`done:${x.start}`, tasks, ctx)).toHaveLength(x.done) })
    expect(drill('doneWeek', tasks, ctx)).toHaveLength(w[2].done)
  })
  it('groups and unknown keys', () => {
    expect(drill('project:A', tasks, ctx)).toHaveLength(1)
    expect(drill('tag:x', tasks, ctx)).toHaveLength(1)
    expect(drill('nope', tasks, ctx)).toEqual([])
  })
})
