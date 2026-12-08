import { addDays, addMonths, differenceInCalendarDays, format, parseISO, startOfMonth, startOfQuarter, startOfWeek, startOfYear, endOfMonth, endOfQuarter, endOfWeek, endOfYear } from 'date-fns'
import { isBlocked, isStale } from './tasks'
import type { Task } from './types'

export type Period = { start: string; end: string } // yyyy-MM-dd, both days included
export type Span = 'week' | 'month' | 'quarter' | 'year'
const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const day = (iso: string) => (iso.length > 10 ? ymd(new Date(iso)) : iso)

/** The calendar week (Monday first), month, quarter or year holding `today`. */
export function periodFor(span: Span, today: string): Period {
  const d = parseISO(today)
  const [s, e] = { week: [startOfWeek(d, { weekStartsOn: 1 }), endOfWeek(d, { weekStartsOn: 1 })], month: [startOfMonth(d), endOfMonth(d)], quarter: [startOfQuarter(d), endOfQuarter(d)], year: [startOfYear(d), endOfYear(d)] }[span]
  return { start: ymd(s), end: ymd(e) }
}
/** The period of the same length right before `p` (whole months when `p` is one). */
export function before(p: Period): Period {
  const s = parseISO(p.start), e = parseISO(p.end)
  if (ymd(startOfMonth(s)) === p.start && ymd(endOfMonth(e)) === p.end) { const n = (e.getFullYear() - s.getFullYear()) * 12 + e.getMonth() - s.getMonth() + 1; return { start: ymd(addMonths(s, -n)), end: ymd(endOfMonth(addMonths(e, -n))) } }
  const n = differenceInCalendarDays(e, s) + 1
  return { start: ymd(addDays(s, -n)), end: ymd(addDays(s, -1)) }
}

/** The day a finished task counts for: its finish stamp, else its due date. */
export const doneDay = (t: Task) => (t.finishedAt ? day(t.finishedAt) : t.due)
const within = (d: string, p: Period) => !!d && d >= p.start && d <= p.end
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null }

/** Delivery numbers for one period. Rates are null when nothing qualifies, so the page shows a dash instead of 0%. */
export function periodKpis(tasks: Task[], p: Period) {
  const done = tasks.filter((t) => t.status === 'done' && within(doneDay(t), p))
  const timed = done.filter((t) => t.due && t.finishedAt)
  const cycle = done.flatMap((t) => (t.startedAt && t.finishedAt ? [(Date.parse(t.finishedAt) - Date.parse(t.startedAt)) / 36e5] : []))
  const hours = (l: Task[]) => l.reduce((n, t) => n + (t.estimate ?? 0), 0)
  return {
    throughput: done.length, created: tasks.filter((t) => within(day(t.createdAt), p)).length,
    onTime: timed.length ? timed.filter((t) => day(t.finishedAt) <= t.due).length / timed.length : null,
    medianHours: median(cycle), doneHours: hours(done), plannedHours: hours(tasks.filter((t) => t.status !== 'done')),
  }
}

export type Point = { date: string; scope: number; done: number }
/** Burn-up: tasks that existed (scope) and tasks finished, counted at the end of each day (each week for periods over 92 days). */
export function burnup(tasks: Task[], p: Period): Point[] {
  const days = differenceInCalendarDays(parseISO(p.end), parseISO(p.start))
  const step = days > 92 ? 7 : 1
  const made = tasks.map((t) => day(t.createdAt) || '0000')
  const fin = tasks.filter((t) => t.status === 'done').map(doneDay).filter(Boolean)
  const out: Point[] = []
  for (let i = 0; i <= days; i += step) {
    const d = ymd(addDays(parseISO(p.start), i))
    out.push({ date: d, scope: made.filter((x) => x <= d).length, done: fin.filter((x) => x <= d).length })
  }
  const last = out.at(-1)!
  if (last.date !== p.end) out.push({ date: p.end, scope: made.filter((x) => x <= p.end).length, done: fin.filter((x) => x <= p.end).length })
  return out
}

export type Load = { name: string; count: number; hours: number; unestimated: number }
/** Open work per assignee, biggest hours first; tasks with no assignee are grouped last. */
export function workload(tasks: Task[]): Load[] {
  const m = new Map<string, Load>()
  for (const t of tasks) {
    if (t.status === 'done') continue
    const l = m.get(t.assignee) ?? { name: t.assignee, count: 0, hours: 0, unestimated: 0 }
    l.count++; l.hours += t.estimate ?? 0; if (t.estimate === null) l.unestimated++
    m.set(t.assignee, l)
  }
  return [...m.values()].sort((a, b) => Number(!a.name) - Number(!b.name) || b.hours - a.hours || b.count - a.count || a.name.localeCompare(b.name))
}

export type Risks = { overdue: Task[]; blocked: Task[]; stale: Task[]; questions: { task: Task; text: string; at: string }[]; decisions: { task: Task; text: string; at: string }[] }
/** What needs attention now (overdue, blocked, long waiting, open questions) and the decisions logged in the period. */
export function risks(tasks: Task[], all: Task[], today: string, staleDays: number, p: Period): Risks {
  const open = tasks.filter((t) => t.status !== 'done')
  const log = (kind: string, keep: (h: Task['history'][number], t: Task) => boolean) => tasks.flatMap((task) => task.history.filter((h) => h.kind === kind && keep(h, task)).map((h) => ({ task, text: h.text, at: h.at }))).sort((a, b) => b.at.localeCompare(a.at))
  return {
    overdue: open.filter((t) => t.due && t.due < today).sort((a, b) => a.due.localeCompare(b.due)),
    blocked: open.filter((t) => isBlocked(t, all)), stale: open.filter((t) => isStale(t, staleDays, today)),
    questions: log('question', (h, t) => !h.resolved && t.status !== 'done'), decisions: log('decision', (h) => within(day(h.at), p)),
  }
}
