/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { changelogMarkdown, groupByDay } from './changelog'
import { migrateState } from './migrate'
import { blankProject, projectSpan, releaseOf } from './projects'
import { tagColor } from './tags'
import { computeStats, duplicateTask, normalizeTask } from './tasks'
import type { Task } from './types'
import { newRelease } from './releases'
import { groupByWeek } from './weeks'
import { useStore as _s } from '../store'

const t = (o: Partial<Task>): Task => normalizeTask({ id: Math.random().toString(), title: 'T', ...o })

describe('groupByWeek', () => {
  const today = '2026-12-07' // Monday
  it('puts open past-due tasks first, weeks Monday to Sunday, undated last', () => {
    const g = groupByWeek([t({ id: 'a', due: '2026-12-06' }), t({ id: 'b', due: '2026-12-06', status: 'done' }), t({ id: 'c', due: '2026-12-07' }), t({ id: 'd', due: '2026-12-13' }), t({ id: 'e', due: '2026-12-14' }), t({ id: 'f' })], today)
    expect(g.map((x) => [x.kind, x.tasks.map((y) => y.id)])).toEqual([['overdue', ['a']], ['week', ['b']], ['week', ['c', 'd']], ['week', ['e']], ['none', ['f']]])
    expect(g[2]).toMatchObject({ label: 'Mon, 7 Dec 2026 – Sun, 13 Dec 2026', current: true })
  })
  it('handles a week that crosses the year', () => {
    const g = groupByWeek([t({ due: '2027-01-01' })], '2026-12-30')
    expect(g[0].label).toBe('Mon, 28 Dec 2026 – Sun, 3 Jan 2027')
  })
})

describe('projects', () => {
  it('derives the release through the project', () => {
    const p = { A: { ...blankProject(), release: 'v2' } }
    expect(releaseOf({ project: 'A' }, p)).toBe('v2')
    expect(releaseOf({ project: 'B' }, p)).toBe('')
  })
  it('spans a project from its first to its last task date', () => {
    expect(projectSpan([])).toEqual({ start: '', end: '' })
    expect(projectSpan([t({ due: '2026-12-09' }), t({ createdAt: '2026-12-01T08:00:00.000Z', due: '' }), t({ status: 'done', due: '2026-12-02', finishedAt: '2026-12-12T10:00:00' })])).toEqual({ start: '2026-12-01', end: '2026-12-12' })
  })
})

describe('tagColor', () => {
  const lum = (h: number, s: number, l: number) => {
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
    const f = (n: number) => { const k = (n + h / 30) % 12; const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4)
  }
  it('is stable per name and readable for every hue', () => {
    expect(tagColor('api')).toEqual(tagColor('API'))
    expect(tagColor('api').hue).not.toBe(tagColor('bug').hue)
    for (let h = 0; h < 360; h += 10) expect((lum(h, 55, 88) + 0.05) / (lum(h, 45, 22) + 0.05)).toBeGreaterThan(4.5)
  })
})

describe('changelog', () => {
  const e = (id: string, at: string, text: string) => ({ id, at, kind: 'task' as const, text })
  it('groups by day, newest first, and exports markdown', () => {
    const list = [e('1', '2026-12-06T09:00:00', 'A'), e('2', '2026-12-07T08:00:00', 'B'), e('3', '2026-12-07T10:30:00', 'C')]
    const g = groupByDay(list)
    expect(g.map((d) => [d.day, d.entries.map((x) => x.id)])).toEqual([['2026-12-07', ['3', '2']], ['2026-12-06', ['1']]])
    expect(changelogMarkdown(list)).toBe('# Changelog\n\n## Mon, 7 Dec 2026\n\n- 10:30 C\n- 08:00 B\n\n## Sun, 6 Dec 2026\n\n- 09:00 A\n')
  })
})

describe('migrateState', () => {
  it('moves release from tasks to projects, drops preset templates and untouched default sign-offs', () => {
    const old = {
      tasks: [{ id: '1', title: 'a', project: 'P', release: 'v2' }, { id: '2', title: 'b', project: 'P', release: 'v3' }, { id: '3', title: 'c', project: '', release: 'v9' }],
      templates: [{ id: 'analysis', label: 'Feature analysis' }, { id: 'mine', label: 'Mine' }],
      releases: { v2: { deployDate: '', phases: [], rollback: '', go: '', approvals: ['Product owner', 'QA sign-off', 'Security'].map((label, i) => ({ id: String(i), label, done: false })) }, v4: { deployDate: '', phases: [], rollback: '', go: '', approvals: [{ id: 'x', label: 'Mine', done: true }] } },
    }
    const s = migrateState(old)
    expect(s.projects.P.release).toBe('v2')
    expect(Object.keys(s.projects)).toEqual(['P'])
    expect(s.tasks.every((x) => !('release' in x))).toBe(true)
    expect(s.templates.map((x) => x.id)).toEqual(['mine'])
    expect(s.releases.v2.approvals).toEqual([])
    expect(s.releases.v4.approvals).toHaveLength(1)
    expect(s.changelog).toEqual([])
    expect(s.settings.clock).toEqual({ x: -1, y: -1, min: false, hidden: false })
  })
})

describe('store v15', () => {
  it('patchMany writes one changelog line; changelog remove and clear', () => {
    const st = _s.getState()
    st.replaceAll([t({ id: 'a' }), t({ id: 'b' })])
    const before = _s.getState().changelog.length
    _s.getState().patchMany(['a', 'b'], (t) => ({ tags: [...t.tags, 'x'] }), 'Add tag #x')
    expect(_s.getState().changelog.length).toBe(before + 1)
    expect(_s.getState().tasks.every((t) => t.tags.includes('x'))).toBe(true)
    const id = _s.getState().changelog.at(-1)!.id
    _s.getState().removeChange(id)
    expect(_s.getState().changelog.some((e) => e.id === id)).toBe(false)
    _s.getState().clearChangelog()
    expect(_s.getState().changelog).toEqual([])
  })
  it('renameProject rewrites tasks', () => {
    _s.getState().replaceAll([{ ...t({ id: 'a' }), project: 'Old' }])
    _s.getState().saveProject('Old', blankProject('#111111'))
    _s.getState().renameProject('Old', 'New')
    expect(_s.getState().tasks[0].project).toBe('New')
    expect(_s.getState().projects.New).toBeDefined()
    expect(_s.getState().projects.Old).toBeUndefined()
  })
})

describe('migrateState v16', () => {
  it('drops epic, owner, start and end; fills closedAt', () => {
    const s = migrateState({
      tasks: [{ id: 'a', title: 'A', project: 'P', epic: 'E' }],
      projects: { P: { color: '#111111', description: '', owner: 'Ann', status: 'active', start: '2026-01-01', end: '2026-02-01', release: 'v1' } },
      releases: { v1: { deployDate: '', phases: [], approvals: [], rollback: '', go: '' } },
    })
    expect('epic' in s.tasks[0]).toBe(false)
    expect(s.projects.P).toEqual({ color: '#111111', description: '', status: 'active', release: 'v1' })
    expect(s.releases.v1.closedAt).toBe('')
  })
})

describe('closeRelease', () => {
  it('closes and reopens with one changelog line each', () => {
    _s.getState().replaceAll([], { releases: { v1: { ...newRelease(), deployDate: '2026-12-20' } } })
    const n = _s.getState().changelog.length
    _s.getState().closeRelease('v1', true)
    expect(_s.getState().releases.v1.closedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    _s.getState().closeRelease('v1', false)
    expect(_s.getState().releases.v1.closedAt).toBe('')
    expect(_s.getState().changelog.length).toBe(n + 2)
  })
})

import { changelogCsv } from './changelog'
import { backupJson } from './backup'
describe('changelog csv and backup', () => {
  it('quotes commas, quotes and newlines, starts with a BOM, oldest first', () => {
    const csv = changelogCsv([{ id: '2', at: '2026-12-07T10:00:00', kind: 'task', text: 'Said "hi", ok', taskId: 'x' }, { id: '1', at: '2026-12-06T09:05:00', kind: 'break', text: 'Break 5s' }], () => 'T, 1')
    expect(csv).toBe('﻿date,time,kind,text,task\r\n2026/12/06,09:05,break,Break 5s,\r\n2026/12/07,10:00,task,"Said ""hi"", ok","T, 1"\r\n')
    expect(changelogCsv([])).toBe('﻿date,time,kind,text,task\r\n')
  })
  it('backup json has no changelog', () => {
    expect(Object.keys(JSON.parse(backupJson({ tasks: [], releases: {}, projects: {}, changelog: [1] } as never)))).toEqual(['tasks', 'releases', 'projects', 'contacts', 'docs'])
  })
  it('import keeps the current changelog', () => {
    _s.getState().logChange('data', 'keep me')
    _s.getState().replaceAll([t({ id: 'z' })], { releases: {}, projects: {} })
    expect(_s.getState().changelog.some((e) => e.text === 'keep me')).toBe(true)
  })
})

import { backupStale, msToMidnight, urgentCount } from './live'
describe('always-on helpers', () => {
  it('counts ms to the next midnight', () => {
    expect(msToMidnight(new Date(2026, 11, 7, 23, 59, 0))).toBe(61_000)
    expect(msToMidnight(new Date(2026, 11, 31, 12, 0, 0))).toBe(12 * 3600_000 + 1000)
  })
  it('counts overdue and due today for the title, not done or undated', () => {
    expect(urgentCount([t({ due: '2026-12-06' }), t({ due: '2026-12-07' }), t({ due: '2026-12-08' }), t({ due: '2026-12-01', status: 'done' }), t({})], '2026-12-07')).toBe(2)
  })
  it('flags a missing or week-old backup', () => {
    const now = new Date('2026-12-07T10:00:00')
    expect(backupStale('', now)).toBe(true)
    expect(backupStale('2026-11-30T09:00:00', now)).toBe(true)
    expect(backupStale('2026-12-05T09:00:00', now)).toBe(false)
  })
})

import { reminders } from './notify'
describe('reminders and undo', () => {
  it('lists due today, overdue and a daily plan once', () => {
    const tasks = [t({ id: 'a', title: 'A', due: '2026-12-07' }), t({ id: 'b', title: 'B', due: '2026-12-06' }), t({ id: 'old', due: '2026-12-01' }), t({ id: 'c', status: 'done', due: '2026-12-06' })]
    const r = reminders(tasks, '2026-12-07', 7, [])
    expect(r.map((x) => x.key)).toEqual(['plan:2026-12-07', 'due:a:2026-12-07', 'over:b:2026-12-06']) // 'old' is only counted in the plan
    expect(reminders(tasks, '2026-12-07', 7, r.map((x) => x.key))).toEqual([])
    expect(reminders(tasks, '2026-12-08', 7, r.map((x) => x.key)).map((x) => x.key)).toContain('over:a:2026-12-07')
  })
  it('undo brings a deleted task back', () => {
    _s.getState().replaceAll([t({ id: 'u1' }), t({ id: 'u2' })])
    _s.getState().deleteMany(['u1'])
    expect(_s.getState().tasks.map((x) => x.id)).toEqual(['u2'])
    _s.getState().undoLast()
    expect(_s.getState().tasks.map((x) => x.id)).toEqual(['u1', 'u2'])
    expect(_s.getState().undo).toBeNull()
  })
})

import { groupTasks } from './groups'
describe('groupTasks', () => {
  const mk = (id: string, o: Partial<Task> = {}) => t({ id, title: id, ...o })
  const ts = [mk('a', { project: 'Zed', status: 'done', priority: 'high' }), mk('b', { project: 'Alpha', priority: 'low', due: '2026-12-08' }), mk('c', { status: 'waiting' })]
  const keys = (m: Parameters<typeof groupTasks>[1]) => groupTasks(ts, m, '2026-12-07', 3).filter((g) => g.tasks.length).map((g) => `${g.label}:${g.tasks.map((t) => t.id)}`)
  it('status groups', () => expect(keys('status')).toEqual(['Backlog:b', 'Waiting:c']))
  it('project: A-Z, no project last', () => expect(groupTasks(ts, 'project', '2026-12-07', 3).map((g) => g.label)).toEqual(['Alpha', 'Zed', 'No project']))
  it('release: groups by the project release, no release last', () => {
    const g = groupTasks(ts, 'release', '2026-12-07', 3, { Alpha: { color: '', description: '', status: 'active', release: 'R1' } })
    expect(g.map((x) => x.label)).toEqual(['R1', 'No release'])
    expect(g[1].tasks.length).toBe(2)
  })
  it('priority keeps unsorted apart and covers every task', () => {
    const g = groupTasks(ts, 'priority', '2026-12-07', 3)
    expect(g.at(-1)!.label).toBe('To sort')
    expect(g.flatMap((x) => x.tasks).length).toBe(3)
  })
  it('week mode covers every task; empty list is safe', () => {
    expect(groupTasks(ts, 'week', '2026-12-07', 3).flatMap((x) => x.tasks).length).toBe(3)
    for (const m of ['week', 'priority', 'status', 'project'] as const) expect(groupTasks([], m, '2026-12-07', 3).flatMap((x) => x.tasks)).toEqual([])
  })
})

import { groupDone } from './groups'
import { buildKpis, buildReport } from './report'
describe('v20', () => {
  const dn = (id: string, o: Partial<Task>) => t({ id, status: 'done', ...o })
  it('groupDone: newest month first, no-date last', () => {
    const g = groupDone([dn('a', { finishedAt: '2026-10-05T10:00:00' }), dn('b', { finishedAt: '2026-12-01T10:00:00' }), dn('c', {})])
    expect(g.map((x) => x.label)).toEqual(['2026/12', '2026/10', 'No date'])
  })
  it('KPIs: on-time rate, median cycle, unfinished', () => {
    const tasks = [
      dn('a', { due: '2026-03-10', startedAt: '2026-03-01T08:00:00', finishedAt: '2026-03-09T08:00:00', priority: 'high' }),
      dn('b', { due: '2026-03-10', startedAt: '2026-03-01T08:00:00', finishedAt: '2026-03-12T08:00:00' }),
      dn('c', { finishedAt: '2026-07-01T08:00:00' }),
      t({ id: 'o', due: '2026-12-01' }),
    ]
    const r = buildReport(tasks, 2026)
    const k = buildKpis(tasks, r, {}, {}, new Date('2026-12-07T12:00:00'))
    expect(k.onTimeRate).toBe(0.5)
    expect(k.medianHours).toBe(228) // 192h and 264h
    expect(k.quarters).toEqual([2, 0, 1, 0])
    expect(k.unfinished.map((u) => u.title)).toEqual(['T'])
    expect(k.overdueNow).toBe(1)
  })
  it('KPIs: empty year has no division by zero', () => {
    const k = buildKpis([], buildReport([], 2026), {}, {}, new Date('2026-12-07T12:00:00'))
    expect([k.onTimeRate, k.medianHours, k.highShare]).toEqual([null, null, null])
  })
})

import { byPerson, groupByTeam, peopleOf } from './contacts'
import { hue, initials, packRows, people as cardPeople, ringPercent } from './timeline'
describe('contacts', () => {
  const ts = [t({ id: '1', stakeholder: ' Ann ', approver: 'Bob' }), t({ id: '2', stakeholder: 'Ann', status: 'done' }), t({ id: '3', stakeholder: '' })]
  it('derives people from tasks, trimmed and deduped, with open counts', () => {
    const p = peopleOf(ts, {})
    expect(p.map((x) => [x.name, x.requested, x.approves])).toEqual([['Ann', 1, 0], ['Bob', 0, 1]])
  })
  it('keeps saved contacts that no task names, and groups by team with no team last', () => {
    const p = peopleOf(ts, { Cy: { role: '', team: 'Ops', email: '', phone: '' }, Ann: { role: '', team: 'Zed', email: '', phone: '' } })
    expect(groupByTeam(p).map((g) => [g.team, g.people.map((x) => x.name)])).toEqual([['Ops', ['Cy']], ['Zed', ['Ann']], ['', ['Bob']]])
  })
})

import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { criticalPath, isBlocked, isReady, isStale, isUrgent, quadrantOf, scheduleConflicts, hideLoneDone as hideLone } from './tasks'
import { releaseWarnings } from './releases'
import { groupTasks as gt, type GroupMode } from './groups'
import { buildKpis as kpis, buildReport as report } from './report'
import { peopleOf as people, groupByTeam as byTeam } from './contacts'
import { PALETTE } from './projects'

describe('sample data (examples/make-sample.cjs)', () => {
  const { build } = createRequire(import.meta.url)('../../examples/make-sample.cjs') as { build: (d: string) => Record<string, any> }
  const TODAY = '2026-12-08'
  const raw = build(TODAY)
  const m = migrateState(raw)
  const tasks = m.tasks as Task[]
  const by = (f: (x: Task) => boolean) => tasks.filter(f)

  it('is exactly the committed file for its date', () => {
    expect(JSON.parse(readFileSync('examples/sample-tasks.json', 'utf8'))).toEqual(JSON.parse(JSON.stringify(build(TODAY))))
  })
  it('has unique ids and keeps dependencies inside one project', () => {
    expect(new Set(tasks.map((x) => x.id)).size).toBe(tasks.length)
    for (const x of tasks) for (const d of x.dependsOn) expect(tasks.find((y) => y.id === d)!.project).toBe(x.project)
  })
  it('covers statuses, priorities, urgency and all quadrants', () => {
    for (const s of ['backlog', 'inprogress', 'waiting', 'done']) expect(by((x) => x.status === s).length).toBeGreaterThan(5)
    expect(new Set(tasks.map((x) => x.priority))).toEqual(new Set(['high', 'low', '']))
    expect(new Set(tasks.map((x) => x.urgent))).toEqual(new Set([true, false, null]))
    const q = new Set(by((x) => x.status !== 'done').map((x) => quadrantOf(x, 3, TODAY)))
    expect(q).toEqual(new Set(['q1', 'q2', 'q3', 'q4', null]))
    expect(by((x) => !!x.due && x.due < TODAY && x.status !== 'done').length).toBeGreaterThan(0)
    expect(by((x) => x.due === TODAY).length).toBeGreaterThan(0)
    expect(by((x) => !x.due && x.status !== 'done').length).toBeGreaterThan(0)
    expect(by((x) => x.status !== 'done' && isUrgent(x, 3, TODAY) && x.urgent === null).length).toBeGreaterThan(0)
  })
  it('covers stale and fresh waiting, dependencies, conflicts and chains', () => {
    const waiting = by((x) => x.status === 'waiting')
    expect(waiting.some((x) => isStale(x, 7, TODAY))).toBe(true)
    expect(waiting.some((x) => !isStale(x, 7, TODAY))).toBe(true)
    expect(by((x) => isBlocked(x, tasks)).length).toBeGreaterThan(1)
    expect(by((x) => isReady(x, tasks)).length).toBeGreaterThan(1)
    expect(scheduleConflicts(tasks).length).toBeGreaterThan(0)
    expect(criticalPath(tasks).length).toBeGreaterThanOrEqual(4)
    const shown = hideLone(tasks)
    expect(shown.some((x) => x.status === 'done' && x.dependsOn.length > 0)).toBe(true) // linked done stays
    expect(by((x) => x.status === 'done').length - shown.filter((x) => x.status === 'done').length).toBeGreaterThan(10) // lone done hidden
  })
  it('covers details: tags, links, checklists, history kinds, environments, Thai, long titles', () => {
    expect(by((x) => x.tags.length === 0).length).toBeGreaterThan(0)
    expect(by((x) => x.tags.length >= 4).length).toBeGreaterThan(0)
    expect(by((x) => x.links.some((l) => l.startsWith('javascript:'))).length).toBe(1)
    expect(by((x) => x.links.some((l) => !/^(https?:|javascript:)/.test(l))).length).toBeGreaterThan(0)
    const cl = by((x) => x.checklist.length > 0)
    expect(cl.some((x) => x.checklist.every((c) => c.done))).toBe(true)
    expect(cl.some((x) => x.checklist.some((c) => c.done) && x.checklist.some((c) => !c.done))).toBe(true)
    const kinds = new Set(tasks.flatMap((x) => x.history.map((h) => h.kind ?? 'status')))
    expect(kinds).toEqual(new Set(['status', 'decision', 'question', 'note']))
    expect(tasks.some((x) => x.history.some((h) => h.kind === 'question' && h.resolved === false))).toBe(true)
    expect(tasks.some((x) => x.history.some((h) => h.kind === 'question' && h.resolved && h.answer))).toBe(true)
    expect(new Set(tasks.map((x) => x.env))).toEqual(new Set(['', 'dev', 'staging', 'prod']))
    expect(tasks.some((x) => /[฀-๿]/.test(x.title))).toBe(true)
    expect(tasks.some((x) => x.title.length > 100)).toBe(true)
  })
  it('covers every grouping and the Done view', () => {
    const open = tasks.filter((x) => x.status !== 'done')
    for (const mode of ['week', 'priority', 'status', 'project', 'release'] as GroupMode[]) {
      const g = gt(open, mode, TODAY, 3, m.projects)
      expect(g.flatMap((x) => x.tasks).length).toBe(open.length)
      expect(g.filter((x) => x.tasks.length).length).toBeGreaterThan(2)
    }
    expect(groupDone(tasks.filter((x) => x.status === 'done')).length).toBeGreaterThan(12)
  })
  it('covers projects, releases and the yearly report across two years', () => {
    const ps = Object.values(m.projects)
    expect(new Set(ps.map((p) => p.status))).toEqual(new Set(['planned', 'active', 'done']))
    expect(PALETTE.every((c) => ps.some((p) => p.color === c))).toBe(true)
    expect(Object.keys(m.projects).filter((n) => !tasks.some((x) => x.project === n)).length).toBeGreaterThan(0) // empty project
    expect(new Set(tasks.map((x) => x.project)).size).toBeGreaterThan(Object.keys(m.projects).length - 2)
    expect(tasks.some((x) => x.project && !m.projects[x.project])).toBe(true) // not configured
    const rel = Object.values(m.releases)
    expect(new Set(rel.map((r) => r.go))).toEqual(new Set(['', 'go', 'nogo']))
    expect(rel.some((r) => r.closedAt)).toBe(true)
    expect(rel.some((r) => r.deployDate < TODAY && !r.closedAt)).toBe(true)
    expect(Object.values(m.projects).some((p) => p.release && !m.releases[p.release])).toBe(true) // release only via a project
    const relOf = (x: Task) => m.projects[x.project]?.release ?? ''
    const kinds = new Set(Object.keys(m.releases).flatMap((n) => releaseWarnings(tasks.filter((x) => relOf(x) === n), n, m.releases[n], tasks, TODAY, 7, relOf).map((w) => w.kind)))
    for (const k of ['late', 'blocked', 'uat', 'after', 'stale', 'noenv']) expect(kinds.has(k as never)).toBe(true)
    const r25 = report(tasks, 2025), r26 = report(tasks, 2026)
    expect(r25.total).toBeGreaterThan(5)
    expect(r26.total).toBeGreaterThan(10)
    expect(r26.skipped).toBeGreaterThan(0)
    expect(r26.byMonth.filter((n) => n > 0).length).toBeGreaterThan(5)
    const k = kpis(tasks, r26, m.releases, m.projects, new Date(TODAY + 'T12:00:00'))
    expect(k.onTimeRate).toBeGreaterThan(0)
    expect(k.onTimeRate).toBeLessThan(1)
    expect(k.shipped.length).toBe(1)
    expect(k.unfinished.length).toBeGreaterThan(0)
  })
  it('covers contacts: requester only, approver only, both, Thai, trimmed, unconfigured, saved-only', () => {
    const p = people(tasks, m.contacts)
    const names = p.map((x) => x.name)
    expect(names).toContain('Dev Patel') // trimmed from ' Dev Patel '
    expect(names.some((n) => /[฀-๿]/.test(n))).toBe(true)
    expect(p.some((x) => x.requested > 0 && x.approves === 0)).toBe(true)
    expect(p.some((x) => x.approves > 0 && x.requested === 0)).toBe(true)
    expect(p.some((x) => x.requested > 0 && x.approves > 0)).toBe(true)
    expect(tasks.some((x) => x.stakeholder && x.stakeholder === x.approver)).toBe(true)
    expect(p.some((x) => !x.cfg)).toBe(true)
    expect(p.find((x) => x.name === 'Gwen Park')!.requested + p.find((x) => x.name === 'Gwen Park')!.approves).toBe(0)
    const g = byTeam(p)
    expect(g.map((x) => x.team)).toEqual(['Finance', 'Ops', 'Platform', 'Product', ''])
    expect(g.filter((x) => x.people.length > 1).length).toBeGreaterThan(2)
  })
})

describe('health app sample (examples/make-health-app.cjs)', () => {
  const { build } = createRequire(import.meta.url)('../../examples/make-health-app.cjs') as { build: () => Record<string, any> }
  const TODAY = '2026-12-08'
  const m = migrateState(build())
  const tasks = m.tasks as Task[]
  const by = (f: (x: Task) => boolean) => tasks.filter(f)
  const n = (s: string) => by((x) => x.status === s).length

  it('is exactly the committed file', () => {
    expect(JSON.parse(readFileSync('examples/health-app-tasks.json', 'utf8'))).toEqual(JSON.parse(JSON.stringify(build())))
  })
  it('has unique ids, deps inside one project, and fits the Mar 2026 to Mar 2027 timeline', () => {
    expect(new Set(tasks.map((x) => x.id)).size).toBe(tasks.length)
    for (const x of tasks) for (const d of x.dependsOn) expect(tasks.find((y) => y.id === d)!.project).toBe(x.project)
    const dates = tasks.flatMap((x) => [x.createdAt, x.startedAt, x.finishedAt].filter(Boolean).map((d) => d.slice(0, 10)))
    expect(dates.sort()[0]).toBe('2026-03-02')
    expect(dates.filter((d) => d > TODAY)).toEqual([]) // nothing happened in the future
    expect(Math.max(...by((x) => !!x.due).map((x) => +x.due.slice(0, 4)))).toBeLessThanOrEqual(2027)
    expect(by((x) => x.due > '2027-03-15' && x.project !== 'Android')).toEqual([])
  })
  it('looks like month 9 of 12: mostly done, some in progress and waiting, the rest ahead', () => {
    expect(n('done')).toBeGreaterThan(n('backlog'))
    expect(n('inprogress')).toBeGreaterThan(10)
    expect(n('waiting')).toBeGreaterThan(5)
    expect(n('backlog')).toBeGreaterThan(15)
  })
  it('has slipped, stale, blocked, ready, conflicting and chained work', () => {
    expect(by((x) => !!x.due && x.due < TODAY && x.status !== 'done').length).toBeGreaterThanOrEqual(3)
    expect(by((x) => x.status === 'waiting').some((x) => isStale(x, 7, TODAY))).toBe(true)
    expect(by((x) => isBlocked(x, tasks)).length).toBeGreaterThan(1)
    expect(by((x) => isReady(x, tasks)).length).toBeGreaterThan(0)
    expect(scheduleConflicts(tasks).length).toBeGreaterThan(0)
    expect(criticalPath(tasks).length).toBeGreaterThanOrEqual(4)
    expect(tasks.some((x) => x.history.some((h) => h.kind === 'question' && h.resolved === false))).toBe(true)
  })
  it('has the release path, projects and the 2026 report', () => {
    expect(Object.keys(m.releases)).toEqual(['v0.1 Alpha', 'v0.5 Beta', 'v0.9 Public beta', 'v1.0 App Store'])
    expect(m.releases['v1.0 App Store'].deployDate).toBe('2027-03-15')
    expect(m.releases['v1.0 App Store'].phases.map((p: any) => p.name)).toContain('App Store review')
    expect(m.releases['v0.5 Beta'].phases.some((p: any) => p.start <= TODAY && TODAY <= p.end)).toBe(true) // closed beta is running today
    expect(m.releases['v0.1 Alpha'].closedAt).toBeTruthy()
    expect(new Set(Object.values(m.projects).map((p: any) => p.status))).toEqual(new Set(['done', 'active', 'planned']))
    const r = report(tasks, 2026)
    expect(r.total).toBeGreaterThan(30)
    expect(r.byMonth.filter((c) => c > 0).length).toBeGreaterThan(8)
    expect(kpis(tasks, r, m.releases, m.projects, new Date(TODAY + 'T12:00:00'))).toBeTruthy()
  })
  it('groups contacts by team and keeps one saved contact on no task', () => {
    const g = byTeam(people(tasks, m.contacts))
    expect(g.map((x) => x.team).sort()).toEqual(['Clinical', 'Compliance', 'Design', 'Engineering', 'Marketing', 'Product', 'QA'].sort())
    expect(g.find((x) => x.team === 'Marketing')!.people.some((p: any) => p.name === 'Owen Price')).toBe(true)
  })
})

describe('contact roles and related tasks', () => {
  const mk = (id: string, status: Task['status'], by = '', ap = ''): Task => ({ ...normalizeTask({ id, title: id, status } as Task), stakeholder: by, approver: ap })
  const ts2 = [mk('a', 'backlog', 'Ann'), mk('b', 'inprogress', 'Ann', 'Bob'), mk('c', 'done', 'Ann'), mk('d', 'waiting', '', ' Ann '), mk('e', 'done', 'Bob', 'Ann')]
  it('splits one persons tasks and matches the badge counts', () => {
    const w = byPerson(ts2, 'Ann')
    expect(w.requested.map((x) => x.id)).toEqual(['a', 'b'])
    expect(w.approves.map((x) => x.id)).toEqual(['d'])
    expect(w.done.map((x) => x.id)).toEqual(['c', 'e'])
    const p = peopleOf(ts2, {}).find((x) => x.name === 'Ann')!
    expect([p.requested, p.approves]).toEqual([2, 1])
  })
  it('gives contacts saved before roles existed an empty role', () => {
    const m = migrateState({ tasks: [], contacts: { Old: { team: 'Ops', email: '', phone: '' }, New: { role: 'Lead', team: '', email: '', phone: '' } } } as never)
    expect(m.contacts).toEqual({ Old: { role: '', team: 'Ops', email: '', phone: '' }, New: { role: 'Lead', team: '', email: '', phone: '' } })
  })
  it('both samples give every contact a role', () => {
    for (const f of ['sample-tasks', 'health-app-tasks']) {
      const c = JSON.parse(readFileSync(`examples/${f}.json`, 'utf8')).contacts as Record<string, { role: string }>
      for (const x of Object.values(c)) expect(x.role).toBeTruthy()
    }
  })
})

describe('timeline cards', () => {
  const mk = (o: Partial<Task>): Task => ({ ...normalizeTask({ id: 'x', title: 'x', status: 'inprogress' } as Task), ...o })
  it('packs overlapping cards into rows and reuses a freed row', () => {
    expect(packRows([{ start: 0, end: 100 }, { start: 50, end: 150 }, { start: 110, end: 200 }, { start: 160, end: 260 }], 8)).toEqual([0, 1, 0, 1])
    expect(packRows([], 8)).toEqual([])
  })
  it('ring: checklist share, else time elapsed, none for waiting and backlog, full for done', () => {
    const today = '2026-12-10'
    expect(ringPercent(mk({ checklist: [{ id: 'a', text: 'a', done: true }, { id: 'b', text: 'b', done: false }] }), today)).toBe(50)
    expect(ringPercent(mk({ startedAt: '2026-12-01T09:00:00.000Z', due: '2026-12-19' }), today)).toBe(50)
    expect(ringPercent(mk({ startedAt: '2026-12-01T09:00:00.000Z', due: '2026-12-02' }), today)).toBe(95)
    expect(ringPercent(mk({ startedAt: '2026-12-01T09:00:00.000Z' }), today)).toBeNull()
    expect(ringPercent(mk({ status: 'waiting' }), today)).toBeNull()
    expect(ringPercent(mk({ status: 'backlog' }), today)).toBeNull()
    expect(ringPercent(mk({ status: 'done' }), today)).toBe(100)
  })
  it('avatars: unique trimmed names, initials, stable hue', () => {
    expect(cardPeople(mk({ stakeholder: ' Ann Lee ', approver: 'Ann Lee' }))).toEqual(['Ann Lee'])
    expect(cardPeople(mk({}))).toEqual([])
    expect(initials('Dr. Amara Singh')).toBe('AS')
    expect(initials('Bo')).toBe('B')
    expect(hue('Ann Lee')).toBe(hue('Ann Lee'))
    expect(hue('Ann Lee')).toBeLessThan(360)
  })
})

describe('v27 duplicate and breakdown', () => {
  it('duplicates as a clean backlog task', () => {
    const src = { ...t({}), id: 'a', title: 'X', status: 'done' as const, history: [{ at: 'z', text: 'h' }], dependsOn: ['b'], finishedAt: 'f', checklist: [{ id: 'c', text: 'c', done: true }], tags: ['t'] }
    const d = duplicateTask(src)
    expect(d.id).not.toBe('a'); expect(d.title).toBe('X (copy)'); expect(d.status).toBe('backlog')
    expect(d.history).toEqual([]); expect(d.dependsOn).toEqual([]); expect(d.finishedAt).toBe('')
    expect(d.checklist[0]).toMatchObject({ text: 'c', done: false }); expect(d.checklist[0].id).not.toBe('c'); expect(d.tags).toEqual(['t'])
  })
  it('counts statuses per group', () => {
    const mk = (status: 'done' | 'waiting') => ({ ...t({}), project: 'P', status })
    const g = computeStats([mk('done'), mk('waiting'), mk('waiting')], '2026-12-08', 3).byProject[0]
    expect(g.by).toEqual({ backlog: 0, inprogress: 0, waiting: 2, done: 1 })
  })
})

import { scheduleTicks } from './releases'
describe('scheduleTicks', () => {
  it('weekly for short schedules, month starts for long ones', () => {
    expect(scheduleTicks('2027-01-25', '2027-02-12').map((k) => k.label)).toEqual(['01/25', '02/01', '02/08'])
    expect(scheduleTicks('2026-12-20', '2027-03-10').map((k) => k.label)).toEqual(['Jan 2027', 'Feb', 'Mar'])
  })
})

import { projectHealth } from './projects'
describe('projectHealth', () => {
  const NOW = '2026-12-08'
  const h = (ts: Partial<Task>[]) => { const all = ts.map((x, i) => t({ id: 'p' + i, ...x })); return projectHealth(all, all, NOW, 7) }
  it('empty, done, ok, risk, off', () => {
    expect(h([]).level).toBe('empty')
    expect(h([{ status: 'done' }]).level).toBe('done')
    expect(h([{ due: '2026-12-20' }, { status: 'done' }]).level).toBe('ok')
    expect(h([{ due: '2026-12-01' }, { due: '2027-01-01' }, { due: '2027-01-02' }, { due: '2027-01-03' }, { due: '2027-01-04' }, { due: '2027-01-05' }]).level).toBe('risk')
    expect(h([{ due: '2026-12-01' }, { due: '2026-12-02' }, { due: '2026-12-03' }, { due: '2027-01-03' }]).level).toBe('off')
    expect(h([{ due: '2026-12-01' }]).level).toBe('off') // the last due date has passed
  })
  it('counts what is due in the next 7 days', () => {
    expect(h([{ due: '2026-12-08' }, { due: '2026-12-15' }, { due: '2026-12-16' }]).dueWeek).toBe(2)
  })
})
