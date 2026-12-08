import { describe, expect, it } from 'vitest'
import { parseCapture, tokenize } from './capture'
import { byPerson } from './contacts'
import { dailySummary } from './daily'
import { groupTasks } from './groups'
import { migrateState } from './migrate'
import { commit, normalizeTask, span } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => normalizeTask({ id, title: id, ...o })

describe('v35 task fields', () => {
  it('old tasks get blank start, estimate, type and assignee', () => {
    const s = migrateState({ tasks: [{ id: 'a', title: 'Old', status: 'backlog' }] })
    expect(s.tasks[0]).toMatchObject({ start: '', estimate: null, type: '', assignee: '' })
  })
  it('groups by assignee (Unassigned last) and by type (empty groups dropped)', () => {
    const ts = [t('a', { assignee: 'Bob' }), t('b', { assignee: 'Ann' }), t('c'), t('d', { type: 'bug' })]
    expect(groupTasks(ts, 'assignee', '2026-12-08', 3).map((g) => [g.label, g.tasks.length])).toEqual([['Ann', 1], ['Bob', 1], ['Unassigned', 2]])
    expect(groupTasks(ts, 'type', '2026-12-08', 3).map((g) => [g.label, g.tasks.length])).toEqual([['Bug', 1], ['No type', 3]])
  })
  it('quick add reads to:, type: and ~Nh', () => {
    const [c] = parseCapture('Fix login to:Cid_Lee type:bug ~2.5h', '2026-12-08')
    expect(c).toMatchObject({ title: 'Fix login', assignee: 'Cid Lee', type: 'bug', estimate: 2.5 })
    const [d] = parseCapture('Note type:nonsense ~h', '2026-12-08')
    expect(d).toMatchObject({ title: 'Note type:nonsense ~h', type: '', estimate: null })
    expect(tokenize('a type:bug ~3h to:Ann', '2026-12-08').filter((x) => x.kind).map((x) => x.kind)).toEqual(['type', 'estimate', 'person'])
  })
  it('a planned start moves the timeline bar start', () => {
    expect(span(t('a', { start: '2026-12-01', due: '2026-12-10', createdAt: '2026-11-20T09:00:00Z' }), '2026-12-08')).toEqual({ start: '2026-12-01', end: '2026-12-10' })
  })
  it('history and the daily sentence cover the new fields', () => {
    const prev = t('a', { history: [], createdAt: '2026-12-01T00:00:00Z' })
    const next = commit(prev, { ...prev, assignee: 'Ann', estimate: 4 }, '2026-12-08T10:00:00')
    expect(next.history.map((h) => h.text)).toEqual(['Assignee none → Ann', 'Estimate none → 4h'])
    expect(dailySummary([next], '2026-12-08').groups[0].lines[0]).toBe('Update a: assignee, estimate')
  })
  it('people tied to a task include the assignee', () => {
    const w = byPerson([t('a', { assignee: 'Ann' }), t('b', { assignee: 'Ann', status: 'done' })], 'Ann')
    expect([w.assigned.length, w.done.length]).toEqual([1, 1])
  })
})

import { recentProjects } from './projects'
describe('recent projects', () => {
  it('newest activity first, no-project tasks left out, capped', () => {
    const ts = [t('a', { project: 'Old', createdAt: '2026-01-01T00:00:00Z' }), t('b', { project: 'New', createdAt: '2026-02-01T00:00:00Z' }), t('c', { project: 'Old', history: [{ at: '2026-03-01T00:00:00Z', text: 'x' }] }), t('d', { createdAt: '2026-04-01T00:00:00Z' })]
    expect(recentProjects(ts, 5)).toEqual(['Old', 'New'])
    expect(recentProjects(ts, 1)).toEqual(['Old'])
  })
})

import { setToken } from './capture'
describe('quick add tokens (v39)', () => {
  it('start: sets the planned start and shows as a chip', () => {
    expect(parseCapture('Plan start:mon due fri', '2026-12-08')[0]).toMatchObject({ title: 'Plan', start: '2026-12-14', due: '2026-12-11' })
    expect(tokenize('a start:2026-12-20', '2026-12-08').filter((x) => x.kind).map((x) => x.kind)).toEqual(['start'])
    expect(parseCapture('Plan start:nonsense', '2026-12-08')[0].start).toBe('')
  })
  it('setToken replaces a token on the caret line only, or removes it', () => {
    const text = 'One @A due fri\nTwo @B'
    expect(setToken(text, 3, 'project', '@C').text).toBe('One due fri @C\nTwo @B')
    expect(setToken(text, text.length, 'due', 'due 2026-12-20')).toEqual({ text: 'One @A due fri\nTwo @B due 2026-12-20', caret: text.length + 15 })
    expect(setToken(text, 3, 'due', '').text).toBe('One @A\nTwo @B')
    expect(setToken('', 0, 'tag', '#x')).toEqual({ text: '#x', caret: 2 })
  })
})

import { sidebarProjects } from './projects'
import { tpl } from './templates'
describe('v43 pins and templates', () => {
  const cfg = (pinned?: boolean) => ({ color: '#000', description: '', status: 'active' as const, release: '', pinned })
  const mk = (project: string, at: string) => ({ project, createdAt: at, startedAt: '', waitingAt: '', finishedAt: '', history: [] }) as never
  const ts = [mk('A', '2026-01-01'), mk('B', '2026-02-01'), mk('C', '2026-03-01')]
  it('lists pinned first, then recent, up to n; pins beyond n all show', () => {
    expect(sidebarProjects({}, ts, 2)).toEqual(['C', 'B'])
    expect(sidebarProjects({ A: cfg(true) }, ts, 2)).toEqual(['A', 'C'])
    expect(sidebarProjects({ A: cfg(true), B: cfg(true), Z: cfg(true) }, ts, 2)).toEqual(['A', 'B', 'Z'])
  })
  it('fills fields an older template lacks', () => {
    expect(tpl({ id: 'x', label: 'L', tags: ['a'] })).toMatchObject({ type: '', estimate: null, assignee: '', urgent: null, tags: ['a'] })
  })
})

import { groupReleases } from './releases'
import { newRelease } from './releases'
describe('v45 release picker list', () => {
  const r = (deploy: string, closed = '') => ({ ...newRelease(deploy), closedAt: closed })
  const rel = { A: r('2027-03-01'), B: r('2027-02-01'), C: r(''), D: r('2026-01-01', '2026-01-02'), E: r('2026-05-01', '2026-05-02') }
  const names = Object.keys(rel)
  it('groups and orders', () => {
    expect(groupReleases(names, rel, '', 'all')).toEqual([{ key: 'Upcoming', names: ['B', 'A'] }, { key: 'No date', names: ['C'] }, { key: 'Released', names: ['E', 'D'] }])
  })
  it('filters by view and search', () => {
    expect(groupReleases(names, rel, '', 'open').map((g) => g.key)).toEqual(['Upcoming', 'No date'])
    expect(groupReleases(names, rel, '', 'released').map((g) => g.key)).toEqual(['Released'])
    expect(groupReleases(names, rel, 'a', 'all')).toEqual([{ key: 'Upcoming', names: ['A'] }])
  })
})
