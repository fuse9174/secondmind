import { format } from 'date-fns'
import type { Task } from './types'

export type ReportRow = {
  title: string; project: string; env: string; priority: string
  due: string; started: string; finished: string; hours: number | null; notes: string
}

const NONE = 'No project'
const day = (iso: string) => (iso ? format(new Date(iso), 'yyyy-MM-dd') : '')
/** When it counts as done: the finish stamp, else the due date. */
const doneKey = (t: Task) => (t.finishedAt ? day(t.finishedAt) : t.due)

export const reportYears = (tasks: Task[], now = new Date()) =>
  [...new Set([now.getFullYear(), ...tasks.filter((t) => t.status === 'done' && doneKey(t)).map((t) => +doneKey(t).slice(0, 4))])].sort((a, b) => b - a)

export const fmtHours = (h: number | null) => (h === null ? '' : h < 1 ? '<1 h' : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`)

/** Done tasks of one year for the manager report. Tags are deliberately left out. */
export function buildReport(tasks: Task[], year: number) {
  const done = tasks.filter((t) => t.status === 'done')
  const skipped = done.filter((t) => !doneKey(t)).length
  const rows = done
    .filter((t) => doneKey(t).startsWith(String(year)))
    .sort((a, b) => doneKey(a).localeCompare(doneKey(b)))
    .map((t): ReportRow & { key: string } => ({
      key: doneKey(t), title: t.title, project: t.project || NONE, env: t.env, priority: t.priority,
      due: t.due, started: t.startedAt, finished: t.finishedAt,
      hours: t.startedAt && t.finishedAt ? (new Date(t.finishedAt).getTime() - new Date(t.startedAt).getTime()) / 36e5 : null,
      notes: t.notes,
    }))
  const byMonth = Array.from({ length: 12 }, (_, m) => rows.filter((r) => +r.key.slice(5, 7) === m + 1).length)
  const projects = [...new Set(rows.map((r) => r.project))]
  const groups = projects.map((p) => ({ project: p, rows: rows.filter((r) => r.project === p) })).sort((a, b) => b.rows.length - a.rows.length || a.project.localeCompare(b.project))
  return { year, total: rows.length, skipped, rows, byMonth, groups }
}

export type Report = ReturnType<typeof buildReport>
