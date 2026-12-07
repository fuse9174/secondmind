import { describe, expect, it } from 'vitest'
import { applyStatus, commit, hideDoneGroups, span, waitingDays, isStale, downstream, linkKind, checklistProgress, defaults, bucketByDue, computeStats, inRange, isBlocked, isUrgent, normalizeTask, quadrantOf, wouldCycle } from './tasks'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'backlog', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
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
    [t('a', { priority: 'high', urgent: true, status: 'done', project: 'P', tags: ['x', 'y'] }),
     t('b', { priority: 'high', urgent: true, project: 'P', due: '2026-12-09', dependsOn: ['c'] }),
     t('c', { due: '2026-12-01' })],
    '2026-12-07', 3,
  )
  expect([r.total, r.done, r.overdue, r.blocked]).toEqual([3, 1, 1, 1])
  expect(r.urgent.map((x) => x.id)).toEqual(['c', 'b']) // b is manual urgent without due, sorted after dated c
  expect(r.byQuadrant[0]).toEqual({ id: 'q1', total: 2, done: 1 })
  expect(r.byProject).toEqual([{ name: 'P', total: 2, done: 1 }])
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
  it('quadrantOf combines priority and urgency; no priority = backlog', () => {
    expect(quadrantOf(t('a', { priority: 'high', due: '2026-12-08' }), 3, today)).toBe('q1')
    expect(quadrantOf(t('a', { priority: 'high' }), 3, today)).toBe('q2')
    expect(quadrantOf(t('a', { priority: 'low', due: '2026-12-08' }), 3, today)).toBe('q3')
    expect(quadrantOf(t('a', { priority: 'low' }), 3, today)).toBe('q4')
    expect(quadrantOf(t('a', { due: '2026-12-08' }), 3, today)).toBeNull()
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
    expect(n.history.map((h) => h.text)).toEqual(['Priority None → High', 'Urgent Auto → Yes', 'Due none → Dec 10', 'Project none → P', 'Environment none → prod'])
  })
})

it('normalizeTask adds v2 fields and rebuilds history from timestamps', () => {
  const n = normalizeTask({ id: 'a', status: 'done', startedAt: 'S', finishedAt: 'F' })
  expect([n.waitingAt, n.createdAt]).toEqual(['', ''])
  expect(n.history.map((h) => h.at)).toEqual(['S', 'F'])
  expect(normalizeTask({ id: 'b', history: [{ at: 'x', text: 'y' }] }).history).toHaveLength(1)
})

describe('hideDoneGroups', () => {
  const ids = (x: Task[]) => x.map((y) => y.id)
  it('drops lone done tasks and all-done chains', () => {
    const tasks = [t('lone', { status: 'done' }), t('a', { status: 'done' }), t('b', { status: 'done', dependsOn: ['a'] }), t('open')]
    expect(ids(hideDoneGroups(tasks))).toEqual(['open'])
  })
  it('keeps a whole chain while one task is open, including its done parent', () => {
    const tasks = [t('a', { status: 'done' }), t('b', { status: 'inprogress', dependsOn: ['a'] }), t('c', { dependsOn: ['b'] })]
    expect(ids(hideDoneGroups(tasks))).toEqual(['a', 'b', 'c'])
  })
  it('ignores links to tasks that are filtered out', () => {
    expect(ids(hideDoneGroups([t('a', { status: 'done', dependsOn: ['gone'] })]))).toEqual([])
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
