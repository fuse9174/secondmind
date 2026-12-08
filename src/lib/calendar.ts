import { addDays, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { packRows } from './timeline'
import type { Task } from './types'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/** The 7 days (Monday first) of the week holding `d`. */
export const weekOf = (d: Date): string[] => Array.from({ length: 7 }, (_, i) => ymd(addDays(startOfWeek(d, { weekStartsOn: 1 }), i)))
/** Always 6 weeks, so the grid keeps one size. */
export const monthWeeks = (d: Date): string[][] => {
  const first = startOfWeek(startOfMonth(d), { weekStartsOn: 1 })
  return Array.from({ length: 6 }, (_, w) => weekOf(addDays(first, w * 7)))
}

/** The days a task covers: planned start to due; one day when only one of them is set; null with neither. */
export function taskRange(t: Task): { start: string; end: string } | null {
  const a = t.start || t.due, b = t.due || t.start
  if (!a || !b) return null
  return a <= b ? { start: a, end: b } : { start: b, end: a }
}

export type Seg = { task: Task; col: number; span: number; row: number; left: boolean; right: boolean }

/** Bars for one week: columns 0-6, packed into rows; `left`/`right` mark a bar that continues into the neighbouring week. */
export function weekSegments(tasks: Task[], days: string[]): Seg[] {
  const first = days[0], last = days[6]
  const cut = tasks.flatMap((task) => {
    const r = taskRange(task)
    if (!r || r.end < first || r.start > last) return []
    const col = r.start < first ? 0 : days.indexOf(r.start), end = r.end > last ? 6 : days.indexOf(r.end)
    return [{ task, col, span: end - col + 1, left: r.start < first, right: r.end > last }]
  }).sort((a, b) => a.col - b.col || b.span - a.span || a.task.title.localeCompare(b.task.title))
  const rows = packRows(cut.map((s) => ({ start: s.col, end: s.col + s.span })))
  return cut.map((s, i) => ({ ...s, row: rows[i] }))
}

/** Moves the planned dates of a task by `delta` days (only the dates it has). */
export function shiftTask(t: Task, delta: number): Partial<Task> {
  const mv = (d: string) => ymd(addDays(parseISO(d), delta))
  return { ...(t.start && { start: mv(t.start) }), ...(t.due && { due: mv(t.due) }) }
}
