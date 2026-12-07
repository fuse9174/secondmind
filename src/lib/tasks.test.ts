import { describe, expect, it } from 'vitest'
import { bucketByDue, computeStats, isBlocked, wouldCycle } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'backlog', quadrant: null, due: '',
  dependsOn: [], links: [], project: '', env: '', tags: [], ...o,
})

describe('wouldCycle', () => {
  const tasks = [t('a', { dependsOn: ['b'] }), t('b', { dependsOn: ['c'] }), t('c')]
  it('rejects self, direct and transitive loops', () => {
    expect(wouldCycle(tasks, 'a', 'a')).toBe(true)
    expect(wouldCycle(tasks, 'c', 'a')).toBe(true)
    expect(wouldCycle(tasks, 'b', 'a')).toBe(true)
  })
  it('allows a fresh edge', () => expect(wouldCycle(tasks, 'a', 'c')).toBe(false))
})

it('isBlocked only while a dependency is open', () => {
  const tasks = [t('a', { dependsOn: ['b'] }), t('b')]
  expect(isBlocked(tasks[0], tasks)).toBe(true)
  tasks[1].status = 'done'
  expect(isBlocked(tasks[0], tasks)).toBe(false)
})

it('bucketByDue skips done and undated', () => {
  const r = bucketByDue(
    [t('x', { due: '2026-12-01' }), t('y', { due: '2026-12-07' }), t('z', { due: '2026-12-09' }),
     t('d', { due: '2026-12-07', status: 'done' }), t('n')],
    '2026-12-07',
  )
  expect([r.overdue, r.today, r.upcoming].map((l) => l.map((x) => x.id))).toEqual([['x'], ['y'], ['z']])
})

it('computeStats counts and groups', () => {
  const r = computeStats(
    [t('a', { quadrant: 'q1', status: 'done', project: 'P', tags: ['x', 'y'] }),
     t('b', { quadrant: 'q1', project: 'P', due: '2026-12-09', dependsOn: ['c'] }),
     t('c', { due: '2026-12-01' })],
    '2026-12-07',
  )
  expect([r.total, r.done, r.overdue, r.blocked]).toEqual([3, 1, 1, 1])
  expect(r.byQuadrant[0]).toEqual({ id: 'q1', total: 2, done: 1 })
  expect(r.byProject).toEqual([{ name: 'P', total: 2, done: 1 }])
  expect(r.byTag.map((g) => g.name)).toEqual(['x', 'y'])
  expect(r.week[2]).toEqual({ date: '2026-12-09', count: 1 })
})
