import { format } from 'date-fns'
import { STATUSES, type Status, type Task } from './types'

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

export type ProjectRow = { title: string; status: string; env: string; priority: string; due: string; stakeholder: string; approver: string; dependsOn: { title: string; done: boolean }[]; blocks: string[] }
export type ProjectGroup = { project: string; counts: Record<Status, number>; rows: ProjectRow[] }

/** All tasks of one project (or every project when `project` is '') with who depends on whom. Dependencies never cross projects. */
export function projectReport(tasks: Task[], project: string): { total: number; groups: ProjectGroup[] } {
  const label = (s: Status) => STATUSES.find((x) => x.id === s)!.label
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const names = [...new Set(tasks.filter((t) => !project || t.project === project).map((t) => t.project || NONE))].sort()
  const groups = names.map((name) => {
    const list = tasks.filter((t) => (t.project || NONE) === name).sort((a, b) => a.title.localeCompare(b.title))
    const counts = { backlog: 0, inprogress: 0, waiting: 0, done: 0 } as Record<Status, number>
    list.forEach((t) => counts[t.status]++)
    const rows = list.map((t): ProjectRow => ({
      title: t.title, status: label(t.status), env: t.env, priority: t.priority, due: t.due, stakeholder: t.stakeholder, approver: t.approver,
      dependsOn: t.dependsOn.flatMap((d) => (byId.has(d) ? [{ title: byId.get(d)!.title, done: byId.get(d)!.status === 'done' }] : [])),
      blocks: tasks.filter((x) => x.dependsOn.includes(t.id)).map((x) => x.title).sort(),
    }))
    return { project: name, counts, rows }
  })
  return { total: groups.reduce((n, g) => n + g.rows.length, 0), groups }
}

export function projectMarkdown(r: ReturnType<typeof projectReport>, title: string): string {
  const out = [`# ${title}`, `${r.total} tasks`]
  for (const g of r.groups) {
    out.push('', `## ${g.project} (${g.rows.length})`, STATUSES.map((s) => `${s.label} (${g.counts[s.id]})`).join(' · '), '')
    g.rows.forEach((x) => out.push(`- ${x.title} — ${x.status}${x.due ? `, due ${x.due}` : ''}${x.env ? `, ${x.env}` : ''}${x.stakeholder ? `, requested by ${x.stakeholder}` : ''}`))
    const edges = g.rows.flatMap((x) => x.dependsOn.map((d) => `- ${x.title} depends on ${d.title} (${d.done ? 'done' : 'open'})`))
    out.push('', '**Dependencies**', ...(edges.length ? edges : ['- None']))
  }
  return out.join('\n')
}
