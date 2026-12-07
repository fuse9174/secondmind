import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { isStale, waitingDays } from './tasks'
import type { Task } from './types'

export type WeeklyRow = { task: Task; note: string }
export type Weekly = { start: string; end: string; done: WeeklyRow[]; inprogress: WeeklyRow[]; waiting: WeeklyRow[]; next: WeeklyRow[] }

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
export const weekStartOf = (day: string) => ymd(startOfWeek(parseISO(day), { weekStartsOn: 1 }))

/**
 * Status report for the Monday-based week starting at `start`.
 * Done = finished inside the week. In progress / Waiting = open right now. Next = overdue plus due in the 7 days after the week.
 */
export function weekly(tasks: Task[], start: string, today: string, staleDays = 7): Weekly {
  const end = ymd(addDays(parseISO(start), 6))
  const nextEnd = ymd(addDays(parseISO(start), 13))
  const row = (task: Task, note = ''): WeeklyRow => ({ task, note })
  const byTitle = (a: WeeklyRow, b: WeeklyRow) => a.task.project.localeCompare(b.task.project) || a.task.title.localeCompare(b.task.title)
  const open = tasks.filter((t) => t.status !== 'done')
  return {
    start, end,
    done: tasks.filter((t) => t.status === 'done' && t.finishedAt && ymd(new Date(t.finishedAt)) >= start && ymd(new Date(t.finishedAt)) <= end).map((t) => row(t, `finished ${ymd(new Date(t.finishedAt)).slice(5)}`)).sort(byTitle),
    inprogress: open.filter((t) => t.status === 'inprogress').map((t) => row(t, t.due ? `due ${t.due.slice(5)}` : '')).sort(byTitle),
    waiting: open.filter((t) => t.status === 'waiting').map((t) => row(t, [t.stakeholder && `on ${t.stakeholder}`, `${waitingDays(t, today) ?? 0}d`, isStale(t, staleDays, today) && 'stale'].filter(Boolean).join(', '))).sort(byTitle),
    next: open.filter((t) => t.due && t.due <= nextEnd && t.status !== 'waiting').map((t) => row(t, t.due < today ? `overdue since ${t.due.slice(5)}` : `due ${t.due.slice(5)}`)).sort(byTitle),
  }
}

const SECTIONS: [keyof Pick<Weekly, 'done' | 'inprogress' | 'waiting' | 'next'>, string][] = [['done', 'Done'], ['inprogress', 'In progress'], ['waiting', 'Waiting on'], ['next', 'Next']]

export function toMarkdown(w: Weekly): string {
  const out = [`# Weekly status ${w.start} to ${w.end}`]
  for (const [key, title] of SECTIONS) {
    out.push('', `## ${title} (${w[key].length})`)
    if (!w[key].length) { out.push('- None'); continue }
    const projects = [...new Set(w[key].map((r) => r.task.project || 'No project'))]
    for (const p of projects) {
      out.push(`**${p}**`)
      w[key].filter((r) => (r.task.project || 'No project') === p).forEach((r) => out.push(`- ${r.task.title}${r.note ? ` (${r.note})` : ''}`))
    }
  }
  return out.join('\n')
}
