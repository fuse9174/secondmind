import { expect, it } from 'vitest'
import { buildReport, reportYears } from './report'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'done', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
  dependsOn: [], links: [], project: '', env: '', tags: ['secret'], ...o,
})

it('keeps done tasks of the year, falls back to due, skips undated, drops tags', () => {
  const r = buildReport(
    [t('a', { finishedAt: '2026-03-05T10:00:00', startedAt: '2026-03-03T10:00:00', project: 'P' }),
     t('b', { due: '2026-11-02', project: 'P' }),
     t('c', { finishedAt: '2025-12-31T10:00:00' }),
     t('d'), t('e', { status: 'inprogress', finishedAt: '2026-01-01T00:00:00' })],
    2026,
  )
  expect(r.rows.map((x) => x.title)).toEqual(['a', 'b'])
  expect(r.skipped).toBe(1)
  expect(r.byMonth[2]).toBe(1); expect(r.byMonth[10]).toBe(1)
  expect(r.groups).toHaveLength(1)
  expect(r.rows[0].hours).toBe(48)
  expect(JSON.stringify(r)).not.toContain('secret')
})

it('groups by project, busiest first, unset project labelled', () => {
  const r = buildReport([t('a', { due: '2026-01-01' }), t('b', { due: '2026-01-02', project: 'X' }), t('c', { due: '2026-01-03', project: 'X' })], 2026)
  expect(r.groups.map((g) => [g.project, g.rows.length])).toEqual([['X', 2], ['No project', 1]])
})

it('reportYears always includes this year', () => {
  expect(reportYears([t('a', { due: '2024-05-01' })], new Date('2026-12-07'))).toEqual([2026, 2024])
})
