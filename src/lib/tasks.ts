import { addDays, addWeeks, endOfMonth, endOfWeek, format, getDay, parse, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { STATUSES, type Quadrant, type Status, type Task } from './types'

/** True if making `id` depend on `depId` would create a loop (or a self-dependency). */
export function wouldCycle(tasks: Task[], id: string, depId: string): boolean {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const stack = [depId]
  while (stack.length) {
    const cur = stack.pop()!
    if (cur === id) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    stack.push(...(byId.get(cur)?.dependsOn ?? []))
  }
  return false
}

export const isBlocked = (t: Task, tasks: Task[]) =>
  t.status !== 'done' &&
  t.dependsOn.some((d) => {
    const dep = tasks.find((x) => x.id === d)
    return dep && dep.status !== 'done'
  })

/** Open tasks with a due date, split around `today` (yyyy-MM-dd). */
export function bucketByDue(tasks: Task[], today: string) {
  const open = tasks.filter((t) => t.due && t.status !== 'done').sort((a, b) => a.due.localeCompare(b.due))
  return {
    overdue: open.filter((t) => t.due < today),
    today: open.filter((t) => t.due === today),
    upcoming: open.filter((t) => t.due > today),
  }
}

export type Group = { name: string; total: number; done: number; by: Record<Status, number> }

const groupBy = (tasks: Task[], keys: (t: Task) => string[]): Group[] => {
  const m = new Map<string, Group>()
  for (const t of tasks)
    for (const k of keys(t)) {
      const g = m.get(k) ?? { name: k, total: 0, done: 0, by: { backlog: 0, inprogress: 0, waiting: 0, done: 0 } }
      g.total++
      g.by[t.status]++
      if (t.status === 'done') g.done++
      m.set(k, g)
    }
  return [...m.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

export function computeStats(tasks: Task[], today: string, urgentDays: number | Urgent, staleDays = 7) {
  const b = bucketByDue(tasks, today)
  const done = tasks.filter((t) => t.status === 'done').length
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = format(addDays(parseISO(today), i), 'yyyy-MM-dd')
    return { date: d, count: tasks.filter((t) => t.due === d && t.status !== 'done').length }
  })
  return {
    total: tasks.length,
    done,
    inprogress: tasks.filter((t) => t.status === 'inprogress').length,
    waiting: tasks.filter((t) => t.status === 'waiting').length,
    stale: tasks.filter((t) => isStale(t, staleDays, today)).length,
    overdue: b.overdue.length,
    today: b.today.length,
    blocked: tasks.filter((t) => isBlocked(t, tasks)).length,
    urgent: tasks.filter((t) => t.status !== 'done' && isUrgent(t, urgentDays, today)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')),
    byQuadrant: (['q1', 'q2', 'q3', 'q4'] as const).map((q) => {
      const l = tasks.filter((t) => quadrantOf(t, urgentDays, today) === q)
      return { id: q, total: l.length, done: l.filter((t) => t.status === 'done').length }
    }),
    byProject: groupBy(tasks, (t) => (t.project ? [t.project] : [])),
    byEnv: groupBy(tasks, (t) => (t.env ? [t.env] : [])),
    byTag: groupBy(tasks, (t) => t.tags),
    week,
  }
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/** Manual override wins; otherwise urgent when due within `days` of today (overdue included). */
/** The urgent window: `days` counts working days only. A bare number means every day counts (no work calendar). */
export type Urgent = { days: number; work?: number[]; holidays?: string[] }
const win = (u: number | Urgent): Urgent => (typeof u === 'number' ? { days: u } : u)
export const urgentOf = (s: { urgentDays: number; workDays?: number[]; holidays?: string[] }): Urgent => ({ days: s.urgentDays, work: s.workDays, holidays: s.holidays })
const isWork = (d: Date, u: Urgent) => (!u.work || u.work.includes(getDay(d))) && !u.holidays?.includes(ymd(d))
const MAX_SCAN = 3700

/** Working days after `from`, up to and including `to`: Thu to next Mon with a Sat-Sun weekend is 2 (Fri, Mon). Zero when `to` is not after `from`. */
export function workDaysUntil(from: string, to: string, u: number | Urgent, stopAbove = Infinity): number {
  const w = win(u)
  let n = 0, d = parseISO(from)
  for (let i = 0; i < MAX_SCAN && ymd(d) < to && n <= stopAbove; i++) { d = addDays(d, 1); if (isWork(d, w)) n++ }
  return n
}

/** The date that is `n` working days after `from` (for the default due date of a new task). */
export function addWorkDays(from: string, n: number, u: number | Urgent): string {
  const w = win(u)
  let d = parseISO(from), c = 0
  for (let i = 0; i < MAX_SCAN && c < n; i++) { d = addDays(d, 1); if (isWork(d, w)) c++ }
  return ymd(d)
}

export const isUrgent = (t: Task, days: number | Urgent, today: string) =>
  t.urgent ?? (t.due !== '' && workDaysUntil(today, t.due, days, win(days).days) <= win(days).days)

/** No priority yet but a due date: treated as Low, so it lands in Maybe later (or Low and urgent) instead of To sort. */
export function quadrantOf(t: Task, days: number | Urgent, today: string): Quadrant | null {
  const p = t.priority || (t.due ? 'low' : '')
  if (!p) return null
  const u = isUrgent(t, days, today)
  return p === 'high' ? (u ? 'q1' : 'q2') : u ? 'q3' : 'q4'
}

/** Status change with its automatic timestamps. */
export function applyStatus(t: Task, status: Status, now = new Date().toISOString()): Task {
  if (status === t.status) return t
  if (status === 'inprogress') return { ...t, status, startedAt: t.startedAt || now, waitingAt: '', finishedAt: '' }
  if (status === 'waiting') return { ...t, status, waitingAt: now, finishedAt: '' }
  if (status === 'done') return { ...t, status, startedAt: t.startedAt || now, waitingAt: '', finishedAt: now }
  return { ...t, status, startedAt: '', waitingAt: '', finishedAt: '' }
}

const label = (s: Status) => STATUSES.find((x) => x.id === s)!.label
const pri = (p: Task['priority']) => (p ? p[0].toUpperCase() + p.slice(1) : 'None')
const urg = (u: boolean | null) => (u === null ? 'Auto' : u ? 'Yes' : 'No')
const dd = (d: string) => (d ? format(parseISO(d), 'EEE, d MMM yyyy') : 'none')

/**
 * The single write path: stamps status timestamps and appends one history line per tracked change.
 * `prev` is null for a brand new task.
 */
export function commit(prev: Task | null, next: Task, now = new Date().toISOString()): Task {
  if (!prev) {
    const t = applyStatus({ ...next, status: 'backlog' }, next.status, now)
    return { ...t, createdAt: now, history: [...next.history, { at: now, text: 'Created' }] }
  }
  const t = applyStatus({ ...next, status: prev.status }, next.status, now)
  const lines: string[] = []
  if (next.status !== prev.status) lines.push(`${label(prev.status)} → ${label(next.status)}`)
  if (next.priority !== prev.priority) lines.push(`Priority ${pri(prev.priority)} → ${pri(next.priority)}`)
  if (next.urgent !== prev.urgent) lines.push(`Urgent ${urg(prev.urgent)} → ${urg(next.urgent)}`)
  if (next.due !== prev.due) lines.push(`Due ${dd(prev.due)} → ${dd(next.due)}`)
  if (next.project !== prev.project) lines.push(`Project ${prev.project || 'none'} → ${next.project || 'none'}`)
  if (next.env !== prev.env) lines.push(`Environment ${prev.env || 'none'} → ${next.env || 'none'}`)
  if (next.stakeholder !== prev.stakeholder) lines.push(`Stakeholder ${prev.stakeholder || 'none'} → ${next.stakeholder || 'none'}`)
  if (next.approver !== prev.approver) lines.push(`Approver ${prev.approver || 'none'} → ${next.approver || 'none'}`)
  if (next.assignee !== prev.assignee) lines.push(`Assignee ${prev.assignee || 'none'} → ${next.assignee || 'none'}`)
  if (next.estimate !== prev.estimate) lines.push(`Estimate ${prev.estimate === null ? 'none' : prev.estimate + 'h'} → ${next.estimate === null ? 'none' : next.estimate + 'h'}`)
  return { ...t, history: [...prev.history, ...lines.map((text) => ({ at: now, text }))] }
}

export type Range = 'all' | 'week' | 'biweekly' | 'month'

/**
 * Board filter. Open tasks match by due date, done tasks by finish date.
 * Undated tasks and overdue open tasks always show, since they still need attention.
 */
export function inRange(t: Task, range: Range, today: string): boolean {
  if (range === 'all') return true
  const now = parseISO(today)
  const start = range === 'month' ? startOfMonth(now) : startOfWeek(now, { weekStartsOn: 1 })
  const end =
    range === 'month' ? endOfMonth(now) : endOfWeek(range === 'biweekly' ? addWeeks(now, 1) : now, { weekStartsOn: 1 })
  const key = t.status === 'done' ? (t.finishedAt ? ymd(new Date(t.finishedAt)) : '') : t.due
  if (!key) return true
  if (t.status !== 'done' && key < ymd(start)) return true
  return key >= ymd(start) && key <= ymd(end)
}

/** Fills missing fields and converts the old single `quadrant` field. */
export function normalizeTask(raw: Record<string, unknown>): Task {
  const q = raw.quadrant as string | null | undefined
  const legacy = q ? { priority: q === 'q1' || q === 'q2' ? 'high' : 'low', urgent: q === 'q1' || q === 'q3' } : {}
  const t = {
    id: '', title: '', notes: '', status: 'backlog', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
    dependsOn: [], links: [], project: '', env: '', tags: [], estimate: null, assignee: '',
    ...legacy,
    ...raw,
  } as Task
  delete (t as { release?: string; epic?: string }).release // release lives on the project now
  delete (t as { epic?: string }).epic // the project plays the epic role
  delete (t as { start?: string; type?: string }).start // planned start and type were removed in v49
  delete (t as { type?: string }).type
  if (!Array.isArray(raw.history)) {
    // old cards: rebuild what the timestamps already say
    t.history = [
      ...(t.startedAt ? [{ at: t.startedAt, text: 'Backlog → In progress' }] : []),
      ...(t.finishedAt ? [{ at: t.finishedAt, text: `${label(t.status === 'done' ? 'inprogress' : t.status)} → Done` }] : []),
    ]
  }
  return t
}

/** Prefill for a new task: due just after the urgent window (in working days), project/env from the latest task that has them. */
export function defaults(tasks: Task[], urgentDays: number | Urgent, today: string): Pick<Task, 'due' | 'project' | 'env'> {
  const last = (k: 'project' | 'env') => [...tasks].reverse().find((t) => t[k])?.[k] ?? ''
  return { due: addWorkDays(today, win(urgentDays).days + 1, urgentDays), project: last('project'), env: last('env') }
}

/** Drops done tasks that have no dependency link to another listed task. */
export function hideLoneDone(tasks: Task[]): Task[] {
  const ids = new Set(tasks.map((t) => t.id))
  const linked = new Set(tasks.flatMap((t) => t.dependsOn.filter((d) => ids.has(d)).flatMap((d) => [t.id, d])))
  return tasks.filter((t) => t.status !== 'done' || linked.has(t.id))
}

/** Timeline bar as yyyy-MM-dd start/end, or null when the task has no usable date. */
export function span(t: Task, today: string): { start: string; end: string } | null {
  const day = (iso: string) => (iso.length > 10 ? ymd(new Date(iso)) : iso)
  const start = day(t.startedAt || t.createdAt || t.due || '')
  if (!start) return null
  const end = t.status === 'done' ? day(t.finishedAt || t.due || start) : [t.due, today, start].filter(Boolean).sort().at(-1)!
  return { start, end: end < start ? start : end }
}

/** Whole days a task has been in Waiting, or null when it is not waiting. */
export function waitingDays(t: Task, today: string): number | null {
  if (t.status !== 'waiting' || !t.waitingAt) return null
  return Math.max(0, Math.round((parseISO(today).getTime() - parseISO(ymd(new Date(t.waitingAt))).getTime()) / 864e5))
}

/** Waiting for more than `staleDays` days. */
export const isStale = (t: Task, staleDays: number, today: string) => (waitingDays(t, today) ?? 0) > staleDays

/** Everything that directly or indirectly depends on `id` (cycle-safe). */
export function downstream(tasks: Task[], id: string): Task[] {
  const seen = new Set<string>([id])
  const out: Task[] = []
  const stack = [id]
  while (stack.length) {
    const cur = stack.pop()!
    for (const t of tasks) if (t.dependsOn.includes(cur) && !seen.has(t.id)) { seen.add(t.id); out.push(t); stack.push(t.id) }
  }
  return out
}

/** Tasks that `id` waits on, directly or not. */
export function upstream(tasks: Task[], id: string): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const seen = new Set<string>([id])
  const out: Task[] = []
  const stack = [id]
  while (stack.length) for (const d of byId.get(stack.pop()!)?.dependsOn ?? []) { const t = byId.get(d); if (t && !seen.has(d)) { seen.add(d); out.push(t); stack.push(d) } }
  return out
}

export type LinkKind = 'jira' | 'confluence' | 'figma' | 'api' | 'github' | 'google' | 'notion' | 'miro' | 'slack' | 'microsoft' | 'link'

/** Guesses what a link points to from its URL. */
export function linkKind(url: string): LinkKind {
  const u = url.toLowerCase()
  if (/figma\.com/.test(u)) return 'figma'
  if (/notion\.(so|site)/.test(u)) return 'notion'
  if (/miro\.com/.test(u)) return 'miro'
  if (/slack\.com/.test(u)) return 'slack'
  if (/(docs|drive|sheets|slides)\.google\.com/.test(u)) return 'google'
  if (/sharepoint\.com|onedrive|office\.com|1drv\.ms/.test(u)) return 'microsoft'
  if (/github\.com|gitlab\.com|bitbucket\.org/.test(u)) return 'github'
  if (/\/wiki\b|confluence/.test(u)) return 'confluence'
  if (/atlassian\.net\/browse|jira|\/browse\/[a-z]+-\d+/.test(u)) return 'jira'
  if (/swagger|openapi|api-docs|\/docs?\b|postman/.test(u)) return 'api'
  return 'link'
}

export const checklistProgress = (t: Task) => ({ done: t.checklist.filter((c) => c.done).length, total: t.checklist.length })

export type Segment = { status: Status; from: string; to: string; ms: number }

/**
 * How long the task sat in each status, rebuilt from the "A → B" history lines `commit` writes.
 * shortcut: parses history text, a hand-edited status line breaks the clock for that task.
 */
export function statusTrail(t: Task, now = new Date().toISOString()): { segments: Segment[]; totals: Record<Status, number> } {
  const ids = Object.fromEntries(STATUSES.map((s) => [s.label, s.id])) as Record<string, Status>
  const moves = t.history.flatMap((h) => {
    const m = /^(.+) → (.+)$/.exec(h.text)
    return m && ids[m[1]] && ids[m[2]] ? [{ at: h.at, from: ids[m[1]], to: ids[m[2]] }] : []
  })
  const totals = { backlog: 0, inprogress: 0, waiting: 0, done: 0 } as Record<Status, number>
  const segments: Segment[] = []
  let cur: Status = moves[0]?.from ?? t.status
  let since = t.createdAt || t.history[0]?.at || moves[0]?.at || now
  const push = (status: Status, to: string) => {
    const ms = Math.max(0, new Date(to).getTime() - new Date(since).getTime())
    segments.push({ status, from: since, to, ms })
    totals[status] += ms
  }
  for (const m of moves) { push(cur, m.at); cur = m.to; since = m.at }
  if (cur !== 'done') push(cur, now) // Done is the end state, nothing runs after it
  return { segments, totals }
}

/** 45m, 3h 10m, 2d 4h. */
export function fmtDuration(ms: number): string {
  const m = Math.floor(ms / 6e4)
  if (m < 1) return '<1m'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`
  return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${Math.floor(h / 24)}d`
}

/** Dependencies may only point at tasks of the same project; drops the rest and counts them. */
export function pruneCross(tasks: Task[]): { tasks: Task[]; removed: number } {
  const project = new Map(tasks.map((t) => [t.id, t.project]))
  let removed = 0
  const out = tasks.map((t) => {
    const keep = t.dependsOn.filter((d) => !project.has(d) || project.get(d) === t.project)
    if (keep.length === t.dependsOn.length) return t
    removed += t.dependsOn.length - keep.length
    return { ...t, dependsOn: keep }
  })
  return { tasks: removed ? out : tasks, removed }
}

const day = (iso: string) => iso.slice(0, 10)

const byLabel = Object.fromEntries(STATUSES.map((s) => [s.label, s.id])) as Record<string, Status>
/** Status moves ("A → B") and due-date moves ("Due a → b") that `commit` wrote to the history, oldest first. */
function moves(t: Task) {
  const st: { at: string; from: Status; to: Status }[] = []
  const due: { at: string; from: string; to: string }[] = []
  const iso = (s: string) => { if (s === 'none') return ''; const d = parse(s, 'EEE, d MMM yyyy', new Date()); return Number.isNaN(d.getTime()) ? null : format(d, 'yyyy-MM-dd') }
  for (const h of t.history) {
    const m = /^(.+) → (.+)$/.exec(h.text)
    if (m && byLabel[m[1]] && byLabel[m[2]]) { st.push({ at: h.at, from: byLabel[m[1]], to: byLabel[m[2]] }); continue }
    const d = /^Due (.+) → (.+)$/.exec(h.text)
    const [f, to] = d ? [iso(d[1]), iso(d[2])] : [null, null]
    if (d && f !== null && to !== null) due.push({ at: h.at, from: f, to })
  }
  return { st, due }
}

/** Status at the end of day `d`, replayed from the history. Without status lines (imports, old data) the finish stamp decides. */
export function statusAt(t: Task, d: string): Status {
  const { st } = moves(t)
  if (!st.length) return t.status === 'done' && (!t.finishedAt || day(t.finishedAt) <= d) ? 'done' : t.status === 'done' ? 'backlog' : t.status
  const last = st.filter((m) => day(m.at) <= d).at(-1)
  return last ? last.to : st[0].from
}
/** Due date as it was at the end of day `d`; the current one when its changes were never logged. */
export function dueAt(t: Task, d: string): string {
  const { due } = moves(t)
  if (!due.length) return t.due
  const last = due.filter((m) => day(m.at) <= d).at(-1)
  return last ? last.to : due[0].from
}
/** Created by `d` and not Done on `d`. */
export const openAt = (t: Task, d: string) => day(t.createdAt) <= d && statusAt(t, d) !== 'done'
/** Open on `d` and past the due date it had then. */
export const overdueAt = (t: Task, d: string) => { const due = dueAt(t, d); return openAt(t, d) && due !== '' && due < d }
/** Moved to Done between `from` and `to` (inclusive); finish stamp when no status lines exist. */
export const doneIn = (t: Task, from: string, to: string) => {
  const { st } = moves(t)
  const within = (iso: string) => !!iso && day(iso) >= from && day(iso) <= to
  return st.length ? st.some((m) => m.to === 'done' && within(m.at)) : t.status === 'done' && within(t.finishedAt)
}

/** Per week (Monday start), oldest first, ending with the week of `today`: created, done, and open / overdue at the week's last day, or today for the running week (rebuilt from each task's history). */
export function weeklyFlow(tasks: Task[], today: string, weeks = 8) {
  return Array.from({ length: weeks }, (_, k) => {
    const start = startOfWeek(addWeeks(parseISO(today), k - (weeks - 1)), { weekStartsOn: 1 })
    const from = format(start, 'yyyy-MM-dd'), to = format(addDays(start, 6), 'yyyy-MM-dd')
    const end = to > today ? today : to // the running week is judged as of today, not its future last day
    return {
      start: from, end, label: format(start, 'MM/dd'),
      created: tasks.filter((t) => !!t.createdAt && day(t.createdAt) >= from && day(t.createdAt) <= to).length,
      done: tasks.filter((t) => doneIn(t, from, to)).length,
      open: tasks.filter((t) => openAt(t, end)).length,
      overdue: tasks.filter((t) => overdueAt(t, end)).length,
    }
  })
}

/** Longest chain of open tasks where each waits on the previous one, first to last. Empty when no open task depends on another. */
export function criticalPath(tasks: Task[]): string[] {
  const open = new Map(tasks.filter((t) => t.status !== 'done').map((t) => [t.id, t]))
  const memo = new Map<string, string[]>()
  const chain = (id: string, seen: Set<string>): string[] => {
    const hit = memo.get(id)
    if (hit) return hit
    if (seen.has(id)) return [id] // a cycle cannot be saved, this only guards hand-edited data
    seen.add(id)
    let best: string[] = []
    for (const d of open.get(id)!.dependsOn) if (open.has(d)) { const c = chain(d, seen); if (c.length > best.length) best = c }
    seen.delete(id)
    const out = [...best, id]
    memo.set(id, out)
    return out
  }
  let best: string[] = []
  for (const id of open.keys()) { const c = chain(id, new Set()); if (c.length > best.length) best = c }
  return best.length >= 2 ? best : []
}

/** Open tasks that have dependencies and all of them done: they can start now. */
export const isReady = (t: Task, all: Task[]) => t.status !== 'done' && t.dependsOn.length > 0 && !isBlocked(t, all)

/** Edges where the dependent task is due before the task it waits for, and that one is still open. */
export function scheduleConflicts(tasks: Task[]): { from: string; to: string }[] {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  return tasks.flatMap((t) => t.dependsOn.flatMap((d) => {
    const dep = byId.get(d)
    return dep && dep.status !== 'done' && dep.due && t.due && t.due < dep.due ? [{ from: d, to: t.id }] : []
  }))
}

/** Open tasks ranked by how many open tasks wait on them, directly or not. */
export function topBlockers(tasks: Task[], n = 5): { task: Task; count: number }[] {
  return tasks.filter((t) => t.status !== 'done')
    .map((t) => ({ task: t, count: downstream(tasks, t.id).filter((x) => x.status !== 'done').length }))
    .filter((x) => x.count > 0).sort((a, b) => b.count - a.count).slice(0, n)
}

/** A fresh backlog task copied from `t`: same details and checklist (unticked), no history, dates or dependencies. */
export function duplicateTask(t: Task): Task {
  return { ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, status: 'backlog', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], dependsOn: [],
    checklist: t.checklist.map((c) => ({ ...c, id: crypto.randomUUID(), done: false })), links: [...t.links], tags: [...t.tags] }
}
