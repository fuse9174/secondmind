import { laneOrder } from './timeline'
import { describe, expect, it } from 'vitest'
import { applyStatus, commit, hideLoneDone, span, waitingDays, isStale, downstream, linkKind, pruneCross, statusTrail, fmtDuration, checklistProgress, defaults, bucketByDue, computeStats, inRange, isBlocked, isUrgent, normalizeTask, quadrantOf, wouldCycle, weeklyFlow } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'backlog', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
  dependsOn: [], links: [], project: '', env: '', tags: [], estimate: null, assignee: '', ...o,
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
    [t('a', { priority: 'high', urgent: true, status: 'done', project: 'P', tags: ['x', 'y'] }),
     t('b', { priority: 'high', urgent: true, project: 'P', due: '2026-12-09', dependsOn: ['c'] }),
     t('c', { due: '2026-12-01' })],
    '2026-12-07', 3,
  )
  expect([r.total, r.done, r.overdue, r.blocked]).toEqual([3, 1, 1, 1])
  expect(r.urgent.map((x) => x.id)).toEqual(['c', 'b']) // b is manual urgent without due, sorted after dated c
  expect(r.byQuadrant[0]).toEqual({ id: 'q1', total: 2, done: 1 })
  expect(r.byProject).toMatchObject([{ name: 'P', total: 2, done: 1 }])
  expect(r.byTag.map((g) => g.name)).toEqual(['x', 'y'])
  expect(r.week[2]).toEqual({ date: '2026-12-09', count: 1 })
})

describe('urgency', () => {
  const today = '2026-12-07'
  it('auto: due within N days, overdue included, boundary inclusive', () => {
    expect(isUrgent(t('a', { due: '2026-12-10' }), 3, today)).toBe(true)
    expect(isUrgent(t('a', { due: '2026-12-11' }), 3, today)).toBe(false)
    expect(isUrgent(t('a', { due: '2026-12-01' }), 3, today)).toBe(true)
    expect(isUrgent(t('a'), 3, today)).toBe(false)
  })
  it('manual override wins both ways', () => {
    expect(isUrgent(t('a', { due: '2026-12-08', urgent: false }), 3, today)).toBe(false)
    expect(isUrgent(t('a', { urgent: true }), 3, today)).toBe(true)
  })
  it('quadrantOf combines priority and urgency; no priority and no due date = To sort', () => {
    expect(quadrantOf(t('a', { priority: 'high', due: '2026-12-08' }), 3, today)).toBe('q1')
    expect(quadrantOf(t('a', { priority: 'high' }), 3, today)).toBe('q2')
    expect(quadrantOf(t('a', { priority: 'low', due: '2026-12-08' }), 3, today)).toBe('q3')
    expect(quadrantOf(t('a', { priority: 'low' }), 3, today)).toBe('q4')
    expect(quadrantOf(t('a'), 3, today)).toBeNull()
    expect(quadrantOf(t('a', { due: '2026-12-08' }), 3, today)).toBe('q3') // no priority counts as low
    expect(quadrantOf(t('a', { due: '2027-01-30' }), 3, today)).toBe('q4')
  })
})

it('applyStatus stamps start and finish', () => {
  const a = applyStatus(t('a'), 'inprogress', 'T1')
  expect([a.startedAt, a.finishedAt]).toEqual(['T1', ''])
  const b = applyStatus(a, 'done', 'T2')
  expect([b.startedAt, b.finishedAt]).toEqual(['T1', 'T2'])
  expect(applyStatus(t('c'), 'done', 'T3').startedAt).toBe('T3')
  const c = applyStatus(b, 'inprogress', 'T4')
  expect([c.startedAt, c.finishedAt]).toEqual(['T1', ''])
  expect(applyStatus(c, 'backlog', 'T5')).toMatchObject({ startedAt: '', finishedAt: '' })
})

describe('inRange', () => {
  const today = '2026-12-09' // Wednesday
  const f = (o: Partial<Task>, r: Parameters<typeof inRange>[1]) => inRange(t('x', o), r, today)
  it('week is Mon-Sun, overdue and undated stay visible', () => {
    expect(f({ due: '2026-12-13' }, 'week')).toBe(true)
    expect(f({ due: '2026-12-14' }, 'week')).toBe(false)
    expect(f({ due: '2026-12-01' }, 'week')).toBe(true)
    expect(f({}, 'week')).toBe(true)
  })
  it('biweekly adds next week; month is the calendar month', () => {
    expect(f({ due: '2026-12-20' }, 'biweekly')).toBe(true)
    expect(f({ due: '2026-12-21' }, 'biweekly')).toBe(false)
    expect(f({ due: '2026-12-31' }, 'month')).toBe(true)
    expect(f({ due: '2027-01-01' }, 'month')).toBe(false)
  })
  it('done tasks match by finish date, old ones drop out', () => {
    expect(f({ status: 'done', finishedAt: '2026-12-09T12:00:00' }, 'week')).toBe(true)
    expect(f({ status: 'done', finishedAt: '2026-11-20T12:00:00' }, 'week')).toBe(false)
  })
})

it('normalizeTask converts the old quadrant field', () => {
  expect(normalizeTask({ id: 'a', quadrant: 'q2' })).toMatchObject({ priority: 'high', urgent: false, startedAt: '' })
  expect(normalizeTask({ id: 'b', quadrant: 'q3' })).toMatchObject({ priority: 'low', urgent: true })
  expect(normalizeTask({ id: 'c', quadrant: null })).toMatchObject({ priority: '', urgent: null })
})

it('defaults: due is urgent window + 1 day, project and env come from the latest task that has them', () => {
  const r = defaults([t('a', { project: 'Old', env: 'dev' }), t('b', { project: 'Payments' }), t('c')], 3, '2026-12-07')
  expect(r).toEqual({ due: '2026-12-11', project: 'Payments', env: 'dev' })
  expect(defaults([], 3, '2026-12-07')).toEqual({ due: '2026-12-11', project: '', env: '' })
})

describe('commit', () => {
  const now = '2026-12-07T10:00:00.000Z'
  it('logs Created and stamps a new task', () => {
    const n = commit(null, t('a', { status: 'waiting' }), now)
    expect(n.createdAt).toBe(now); expect(n.waitingAt).toBe(now)
    expect(n.history.map((h) => h.text)).toEqual(['Created'])
  })
  it('stamps waiting, logs it, clears it on leaving', () => {
    const a = commit(t('a', { status: 'inprogress', startedAt: 'S' }), t('a', { status: 'waiting', startedAt: 'S' }), now)
    expect([a.waitingAt, a.startedAt]).toEqual([now, 'S'])
    expect(a.history.map((h) => h.text)).toEqual(['In progress → Waiting'])
    const b = commit(a, { ...a, status: 'inprogress' }, '2026-12-08T10:00:00.000Z')
    expect(b.waitingAt).toBe('')
    expect(b.history).toHaveLength(2)
  })
  it('logs priority, urgent, due, project, env changes and nothing when unchanged', () => {
    const p = t('a')
    expect(commit(p, { ...p }, now).history).toHaveLength(0)
    const n = commit(p, { ...p, priority: 'high', urgent: true, due: '2026-12-10', project: 'P', env: 'prod' }, now)
    expect(n.history.map((h) => h.text)).toEqual(['Priority None → High', 'Urgent Auto → Yes', 'Due none → Thu, 10 Dec 2026', 'Project none → P', 'Environment none → prod'])
  })
})

it('normalizeTask adds v2 fields and rebuilds history from timestamps', () => {
  const n = normalizeTask({ id: 'a', status: 'done', startedAt: 'S', finishedAt: 'F' })
  expect([n.waitingAt, n.createdAt]).toEqual(['', ''])
  expect(n.history.map((h) => h.at)).toEqual(['S', 'F'])
  expect(normalizeTask({ id: 'b', history: [{ at: 'x', text: 'y' }] }).history).toHaveLength(1)
})

describe('hideLoneDone', () => {
  const ids = (x: Task[]) => x.map((y) => y.id)
  it('drops lone done tasks, keeps linked done ones and open ones', () => {
    const tasks = [t('lone', { status: 'done' }), t('a', { status: 'done' }), t('b', { status: 'done', dependsOn: ['a'] }), t('open')]
    expect(ids(hideLoneDone(tasks))).toEqual(['a', 'b', 'open'])
  })
  it('ignores links to tasks that are filtered out', () => {
    expect(ids(hideLoneDone([t('a', { status: 'done', dependsOn: ['gone'] })]))).toEqual([])
  })
})

describe('span', () => {
  const today = '2026-12-07'
  it('is null without any date', () => expect(span(t('x'), today)).toBeNull())
  it('open task runs from start to the later of due and today', () => {
    expect(span(t('x', { startedAt: '2026-12-01T09:00:00.000Z', due: '2026-12-20' }), today)).toEqual({ start: '2026-12-01', end: '2026-12-20' })
    expect(span(t('x', { startedAt: '2026-12-01T09:00:00.000Z', due: '2026-12-03' }), today)).toEqual({ start: '2026-12-01', end: today })
  })
  it('done task ends at its finish date', () => {
    expect(span(t('x', { status: 'done', startedAt: '2026-11-01T09:00:00.000Z', finishedAt: '2026-11-09T17:00:00.000Z', due: '2026-11-30' }), today)).toEqual({ start: '2026-11-01', end: '2026-11-09' })
  })
  it('falls back to createdAt, then due', () => {
    expect(span(t('x', { createdAt: '2026-12-05T09:00:00.000Z' }), today)?.start).toBe('2026-12-05')
    expect(span(t('x', { due: '2026-12-09' }), today)).toEqual({ start: '2026-12-09', end: '2026-12-09' })
  })
})

describe('stale waiting', () => {
  const w = (iso: string) => t('w', { status: 'waiting', waitingAt: iso })
  it('counts whole days in Waiting and only for waiting tasks', () => {
    expect(waitingDays(w('2026-11-30T09:00:00.000Z'), '2026-12-07')).toBe(7)
    expect(waitingDays(t('x'), '2026-12-07')).toBeNull()
  })
  it('is stale only after more than the limit', () => {
    expect(isStale(w('2026-11-30T09:00:00.000Z'), 7, '2026-12-07')).toBe(false)
    expect(isStale(w('2026-11-29T09:00:00.000Z'), 7, '2026-12-07')).toBe(true)
  })
})

describe('downstream', () => {
  it('finds transitive dependents once, across a diamond', () => {
    const tasks = [t('a'), t('b', { dependsOn: ['a'] }), t('c', { dependsOn: ['a'] }), t('d', { dependsOn: ['b', 'c'] }), t('x')]
    expect(downstream(tasks, 'a').map((x) => x.id).sort()).toEqual(['b', 'c', 'd'])
    expect(downstream(tasks, 'd')).toEqual([])
  })
  it('survives a cycle', () => {
    const tasks = [t('a', { dependsOn: ['b'] }), t('b', { dependsOn: ['a'] })]
    expect(downstream(tasks, 'a').map((x) => x.id)).toEqual(['b'])
  })
})

describe('linkKind / checklist', () => {
  it.each([
    ['https://acme.atlassian.net/browse/PAY-12', 'jira'], ['https://acme.atlassian.net/wiki/spaces/X', 'confluence'],
    ['https://www.figma.com/file/abc', 'figma'], ['https://github.com/a/b/pull/1', 'github'],
    ['https://api.acme.com/swagger/index.html', 'api'], ['https://example.com/page', 'link'],
  ])('%s -> %s', (u, k) => expect(linkKind(u)).toBe(k))
  it('counts done items', () => expect(checklistProgress(t('x', { checklist: [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: false }] }))).toEqual({ done: 1, total: 2 }))
})

describe('commit stakeholder', () => {
  it('logs stakeholder and approver changes', () => {
    const prev = t('x')
    const next = commit(prev, { ...prev, stakeholder: 'Ana', approver: 'Bo' }, '2026-12-07T09:00:00.000Z')
    expect(next.history.map((h) => h.text)).toEqual(['Stakeholder none → Ana', 'Approver none → Bo'])
  })
})

describe('statusTrail / fmtDuration', () => {
  const h = (at: string, text: string) => ({ at, text })
  const base = { ...normalizeTask({ id: 'a' }), createdAt: '2026-01-01T00:00:00Z' }
  it('adds up time per status, re-entering counts twice', () => {
    const t = { ...base, status: 'waiting' as const, history: [h('2026-01-01T00:00:00Z', 'Created'), h('2026-01-02T00:00:00Z', 'Backlog → In progress'), h('2026-01-04T00:00:00Z', 'In progress → Waiting'), h('2026-01-05T00:00:00Z', 'Waiting → In progress'), h('2026-01-06T00:00:00Z', 'In progress → Waiting')] }
    const { segments, totals } = statusTrail(t, '2026-01-08T00:00:00Z')
    expect(segments).toHaveLength(5)
    expect(totals).toEqual({ backlog: 864e5, inprogress: 3 * 864e5, waiting: 3 * 864e5, done: 0 })
  })
  it('stops the clock at Done and ignores other lines', () => {
    const t = { ...base, status: 'done' as const, history: [h('2026-01-01T00:00:00Z', 'Created'), h('2026-01-02T00:00:00Z', 'Priority none → High'), h('2026-01-03T00:00:00Z', 'Backlog → Done')] }
    const { totals } = statusTrail(t, '2026-02-01T00:00:00Z')
    expect(totals).toEqual({ backlog: 2 * 864e5, inprogress: 0, waiting: 0, done: 0 })
  })
  it('falls back to history without createdAt and to the current status without moves', () => {
    const t = { ...base, createdAt: '', status: 'inprogress' as const, history: [h('2026-01-01T00:00:00Z', 'Created')] }
    expect(statusTrail(t, '2026-01-01T03:00:00Z').totals.inprogress).toBe(3 * 36e5)
  })
  it.each([[0, '<1m'], [45 * 6e4, '45m'], [190 * 6e4, '3h 10m'], [3 * 36e5, '3h'], [100 * 36e5, '4d 4h'], [48 * 36e5, '2d']])('%s -> %s', (ms, out) => expect(fmtDuration(ms)).toBe(out))
  it.each([['https://www.notion.so/x', 'notion'], ['https://miro.com/app/board/1', 'miro'], ['https://docs.google.com/d/1', 'google'], ['https://acme.slack.com/archives/C1', 'slack'], ['https://acme.sharepoint.com/s', 'microsoft']])('%s -> %s', (u, k) => expect(linkKind(u)).toBe(k))
})

describe('pruneCross', () => {
  const t = (id: string, project: string, dependsOn: string[] = []) => ({ ...normalizeTask({ id, title: id, project }), dependsOn })
  it('keeps same-project and empty-project links, drops cross-project ones', () => {
    const r = pruneCross([t('a', 'P'), t('b', 'P', ['a']), t('c', 'Q', ['a', 'b']), t('d', '', ['e']), t('e', '')])
    expect(r.removed).toBe(2)
    expect(r.tasks.find((x) => x.id === 'c')!.dependsOn).toEqual([])
    expect(r.tasks.find((x) => x.id === 'b')!.dependsOn).toEqual(['a'])
    expect(r.tasks.find((x) => x.id === 'd')!.dependsOn).toEqual(['e'])
  })
  it('returns the same array when nothing changes', () => { const l = [t('a', 'P'), t('b', 'P', ['a'])]; expect(pruneCross(l).tasks).toBe(l) })
})

describe('weeklyFlow', () => {
  const t = (createdAt: string, finishedAt = '', status: 'done' | 'backlog' = 'backlog') => ({ ...normalizeTask({ id: createdAt + finishedAt, title: 'x' }), createdAt, finishedAt, status })
  it('buckets created and done per Monday-start week, oldest first', () => {
    // 2026-12-07 is a Monday
    const f = weeklyFlow([t('2026-12-07T09:00:00Z'), t('2026-12-01T09:00:00Z', '2026-12-08T10:00:00Z', 'done'), t('2026-10-01T00:00:00Z')], '2026-12-09', 3)
    expect(f.map((w) => w.start)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
    expect(f.map((w) => w.created)).toEqual([0, 1, 1])
    expect(f.map((w) => w.done)).toEqual([0, 0, 1])
  })
  it('returns zeros for empty weeks', () => {
    expect(weeklyFlow([], '2026-12-09', 2).every((w) => w.created === 0 && w.done === 0)).toBe(true)
  })
})

import { criticalPath, isReady, scheduleConflicts, topBlockers } from './tasks'
describe('dependency helpers', () => {
  const mk = (id: string, dependsOn: string[] = [], o: Partial<Task> = {}): Task => ({ ...normalizeTask({ id, title: id }), dependsOn, ...o })
  const g = [mk('a'), mk('b', ['a']), mk('c', ['b']), mk('d', ['a']), mk('z', [], { status: 'done' }), mk('e', ['z'])]
  it('finds the longest open chain', () => { expect(criticalPath(g)).toEqual(['a', 'b', 'c']) })
  it('ignores finished tasks and returns nothing without a chain', () => {
    expect(criticalPath([mk('a'), mk('b', [], { status: 'done' })])).toEqual([])
    expect(criticalPath(g.map((t) => (t.id === 'a' ? { ...t, status: 'done' as const } : t)))).toEqual(['b', 'c'])
  })
  it('marks tasks ready when every dependency is done', () => {
    expect(isReady(g[5], g)).toBe(true) // e waits only on done z
    expect(isReady(g[1], g)).toBe(false) // b waits on open a
    expect(isReady(g[0], g)).toBe(false) // no dependencies
  })
  it('flags a task due before what it waits for', () => {
    const c = [mk('a', [], { due: '2026-12-20' }), mk('b', ['a'], { due: '2026-12-10' }), mk('c', ['a'], { due: '2026-12-25' })]
    expect(scheduleConflicts(c)).toEqual([{ from: 'a', to: 'b' }])
  })
  it('ranks blockers by open downstream work', () => {
    const r = topBlockers(g)
    expect(r[0].task.id).toBe('a'); expect(r[0].count).toBe(3)
    expect(r.map((x) => x.task.id)).toEqual(['a', 'b'])
  })
})

import { upstream } from './tasks'
describe('upstream', () => {
  it('lists what a task waits on, directly or not', () => {
    const mk = (id: string, dependsOn: string[] = []): Task => ({ ...normalizeTask({ id, title: id }), dependsOn })
    expect(upstream([mk('a'), mk('b', ['a']), mk('c', ['b'])], 'c').map((t) => t.id).sort()).toEqual(['a', 'b'])
    expect(upstream([mk('a')], 'a')).toEqual([])
  })
})

describe('laneOrder', () => {
  it('puts the none lane last', () => {
    expect(laneOrder(['No project', 'Alpha', 'Zed'], 'No project')).toEqual(['Alpha', 'Zed', 'No project'])
  })
})

import { dueAt, openAt, overdueAt, statusAt } from './tasks'
describe('history-based flow', () => {
  const task = (o: Partial<Task>): Task => ({ ...normalizeTask({ id: 'h', title: 'x' }), createdAt: '2026-11-02T09:00:00Z', ...o })
  const reopened = task({
    status: 'inprogress', startedAt: '2026-11-03T00:00:00Z',
    history: [{ at: '2026-11-02T09:00:00Z', text: 'Created' }, { at: '2026-11-10T09:00:00Z', text: 'Backlog → Done' }, { at: '2026-11-24T09:00:00Z', text: 'Done → In progress' }],
  })
  it('a task done and later reopened was not open while it was done', () => {
    expect(statusAt(reopened, '2026-11-15')).toBe('done')
    expect(openAt(reopened, '2026-11-15')).toBe(false)
    expect(openAt(reopened, '2026-11-08')).toBe(true)
    expect(openAt(reopened, '2026-11-30')).toBe(true)
  })
  it('counts the week it entered Done even though it is open now', () => {
    const f = weeklyFlow([reopened], '2026-11-30', 4)
    expect(f.map((w) => w.done)).toEqual([1, 0, 0, 0]) // weeks of 11/09 ... 11/30, oldest first
  })
  it('overdue uses the due date it had then', () => {
    const moved = task({ due: '2026-12-20', history: [{ at: '2026-11-02T09:00:00Z', text: 'Created' }, { at: '2026-11-20T09:00:00Z', text: 'Due Fri, 13 Nov 2026 → Sun, 20 Dec 2026' }] })
    expect(dueAt(moved, '2026-11-15')).toBe('2026-11-13')
    expect(overdueAt(moved, '2026-11-15')).toBe(true)
    expect(overdueAt(moved, '2026-11-25')).toBe(false)
  })
  it('falls back to the current values without history lines', () => {
    const imported = task({ due: '2026-11-05', status: 'backlog' })
    expect(overdueAt(imported, '2026-11-10')).toBe(true)
    expect(dueAt(imported, '2026-11-01')).toBe('2026-11-05')
  })
})

describe('running week balance', () => {
  it('the current week uses today, so its overdue matches the Overdue card', () => {
    const t = [normalizeTask({ id: 'x', title: 'x', status: 'inprogress', due: '2026-12-12', createdAt: '2026-11-01T00:00:00.000Z' })]
    const w = weeklyFlow(t, '2026-12-09', 2)
    expect(w[1].end).toBe('2026-12-09')
    expect(w[1].overdue).toBe(0)
    expect(overdueAt(t[0], '2026-12-13')).toBe(true)
  })
})
