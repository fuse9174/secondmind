import { describe, expect, it } from 'vitest'
import { canGo, daysToDeploy, defaultPhases, newRelease, phaseAt, releaseNames, releaseNotes, releaseWarnings } from './releases'
import { normalizeTask } from './tasks'
import type { Task } from './types'

const t = (o: Partial<Task>): Task => normalizeTask({ id: Math.random().toString(), title: 'T', project: 'P1', env: 'dev', ...o })
const relOf = (x: Task) => (x.project === 'P2' ? 'v2' : 'v1') // project -> release

describe('releases', () => {
  it('defaults UAT to the five days before deployment', () => {
    const p = defaultPhases('2026-12-20')
    expect(p.map((x) => [x.name, x.start, x.end])).toEqual([['Code freeze', '2026-12-14', '2026-12-14'], ['UAT', '2026-12-15', '2026-12-19']])
    expect(defaultPhases('')).toHaveLength(1)
  })
  it('counts days and finds the current phase', () => {
    const c = newRelease('2026-12-20')
    expect(daysToDeploy(c, '2026-12-08')).toBe(12)
    expect(daysToDeploy(c, '2026-12-22')).toBe(-2)
    expect(daysToDeploy(newRelease(), '2026-12-08')).toBeNull()
    expect(phaseAt(c, '2026-12-16')?.name).toBe('UAT')
    expect(phaseAt(c, '2026-12-01')).toBeNull()
  })
  it('warns about late, blocked, outside-dependency, UAT and after-deploy work, and blocks go only for the first four', () => {
    const dep = t({ id: 'x', project: 'P2', status: 'inprogress', env: 'dev' })
    const a = t({ id: 'a', status: 'backlog', due: '2026-12-01', dependsOn: ['x'] })
    const b = t({ id: 'b', status: 'inprogress', due: '2026-12-30', env: '' })
    const c = newRelease('2026-12-20')
    const w = releaseWarnings([a, b], 'v1', c, [a, b, dep], '2026-12-16', 7, relOf)
    const kinds = (id: string) => w.filter((x) => x.task.id === id).map((x) => x.kind).sort()
    expect(kinds('a')).toEqual(['blocked', 'late', 'outside', 'uat'])
    expect(kinds('b')).toEqual(['after', 'noenv'])
    expect(canGo(w)).toBe(false)
    expect(canGo(releaseWarnings([b], 'v1', c, [b], '2026-12-10', 7, relOf))).toBe(true)
  })
  it('writes markdown notes from finished tasks only', () => {
    const md = releaseNotes([t({ title: 'Ship it', status: 'done', project: 'P', tags: ['api'] }), t({ title: 'Open', status: 'backlog' })], 'v1')
    expect(md).toBe('# v1\n\n- Ship it (P) #api')
    expect(releaseNotes([], 'v2')).toContain('No finished tasks yet.')
  })
  it('orders releases by deployment date, undated last, version numbers naturally', () => {
    const rel = { 'v1.10': newRelease(''), 'v1.2': newRelease(''), v3: newRelease('2026-12-01') }
    expect(releaseNames(['v0'], rel)).toEqual(['v3', 'v0', 'v1.2', 'v1.10'])
  })
})
