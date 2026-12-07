import { describe, expect, it } from 'vitest'
import { changelogMarkdown, groupByDay } from './changelog'
import { migrateState } from './migrate'
import { blankProject, epicGroups, projectStats, releaseOf } from './projects'
import { tagColor } from './tags'
import { normalizeTask } from './tasks'
import type { Task } from './types'
import { groupByWeek } from './weeks'
import { useStore as _s } from '../store'

const t = (o: Partial<Task>): Task => normalizeTask({ id: Math.random().toString(), title: 'T', ...o })

describe('groupByWeek', () => {
  const today = '2026-12-07' // Monday
  it('puts open past-due tasks first, weeks Monday to Sunday, undated last', () => {
    const g = groupByWeek([t({ id: 'a', due: '2026-12-06' }), t({ id: 'b', due: '2026-12-06', status: 'done' }), t({ id: 'c', due: '2026-12-07' }), t({ id: 'd', due: '2026-12-13' }), t({ id: 'e', due: '2026-12-14' }), t({ id: 'f' })], today)
    expect(g.map((x) => [x.kind, x.tasks.map((y) => y.id)])).toEqual([['overdue', ['a']], ['week', ['b']], ['week', ['c', 'd']], ['week', ['e']], ['none', ['f']]])
    expect(g[2]).toMatchObject({ label: 'Dec 7 – Dec 13', current: true })
  })
  it('handles a week that crosses the year', () => {
    const g = groupByWeek([t({ due: '2027-01-01' })], '2026-12-30')
    expect(g[0].label).toBe('Dec 28 – Jan 3')
  })
})

describe('projects', () => {
  it('derives the release through the project', () => {
    const p = { A: { ...blankProject(), release: 'v2' } }
    expect(releaseOf({ project: 'A' }, p)).toBe('v2')
    expect(releaseOf({ project: 'B' }, p)).toBe('')
  })
  it('groups epics with progress and date span, no-epic last', () => {
    const g = epicGroups([t({ epic: 'B', status: 'done', due: '2026-12-02' }), t({ epic: 'B', due: '2026-12-09' }), t({ epic: '' }), t({ epic: 'A' })])
    expect(g.map((x) => [x.epic, x.done, x.tasks.length, x.start, x.end])).toEqual([['A', 0, 1, '', ''], ['B', 1, 2, '2026-12-02', '2026-12-09'], ['', 0, 1, '', '']])
    expect(projectStats([t({ status: 'done' }), t({})])).toEqual({ total: 2, done: 1, open: 1, pct: 50 })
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
    expect(changelogMarkdown(list)).toBe('# Changelog\n\n## 2026-12-07 (Mon)\n\n- 10:30 C\n- 08:00 B\n\n## 2026-12-06 (Sun)\n\n- 09:00 A\n')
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
    expect(s.settings.clock).toEqual({ x: -1, y: -1, min: false })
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
