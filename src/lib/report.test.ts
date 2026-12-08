import { describe, expect, it } from 'vitest'
import { buildReport, projectMarkdown, projectReport, reportYears } from './report'
import { normalizeTask } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'done', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
  dependsOn: [], links: [], project: '', env: '', tags: ['secret'], start: '', estimate: null, type: '', assignee: '', ...o,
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

describe('projectReport', () => {
  const t = (id: string, project: string, status: Task['status'], dependsOn: string[] = []) => ({ ...normalizeTask({ id, title: id.toUpperCase(), project }), status, dependsOn })
  const tasks = [t('a', 'P', 'done'), t('b', 'P', 'inprogress', ['a']), t('c', 'P', 'backlog', ['b']), t('x', 'Q', 'backlog'), t('n', '', 'backlog')]
  it('lists depends-on, blocks and counts for one project', () => {
    const r = projectReport(tasks, 'P')
    expect(r.total).toBe(3)
    const b = r.groups[0].rows.find((x) => x.title === 'B')!
    expect(b.dependsOn).toEqual([{ title: 'A', done: true }])
    expect(b.blocks).toEqual(['C'])
    expect(r.groups[0].counts).toEqual({ backlog: 1, inprogress: 1, waiting: 0, done: 1 })
  })
  it('all projects gives one group each, tasks without project under No project', () => {
    expect(projectReport(tasks, '').groups.map((g) => g.project)).toEqual(['No project', 'P', 'Q'])
  })
  it('markdown has a dependency list', () => {
    const md = projectMarkdown(projectReport(tasks, 'P'), 'P report')
    expect(md).toContain('## P (3)')
    expect(md).toContain('- C depends on B (open)')
    expect(md).toContain('- B depends on A (done)')
  })
})
