import { addDays, format, parseISO } from 'date-fns'
import type { Task } from './types'
import { waitingDays } from './tasks'

export type Reminder = { key: string; title: string; body: string; taskId?: string }

/**
 * What to tell the user now. Each key is shown once (keys live in settings.notified):
 * a daily plan (counts, includes everything overdue), each task due today, each task that became overdue yesterday, and each task that just passed the waiting limit.
 * Older overdue tasks are only counted in the plan, so enabling reminders never floods the screen.
 */
export function reminders(tasks: Task[], today: string, staleDays: number, notified: string[]): Reminder[] {
  const seen = new Set(notified)
  const open = tasks.filter((t) => t.status !== 'done')
  const dueToday = open.filter((t) => t.due === today)
  const overdue = open.filter((t) => t.due && t.due < today)
  const out: Reminder[] = []
  if (dueToday.length + overdue.length) out.push({ key: `plan:${today}`, title: 'Your day', body: `${dueToday.length} due today, ${overdue.length} overdue` })
  for (const t of dueToday) out.push({ key: `due:${t.id}:${today}`, title: 'Due today', body: t.title, taskId: t.id })
  const yesterday = format(addDays(parseISO(today), -1), 'yyyy-MM-dd')
  for (const t of overdue.filter((x) => x.due === yesterday)) out.push({ key: `over:${t.id}:${t.due}`, title: 'Overdue', body: t.title, taskId: t.id })
  for (const t of open) { const d = waitingDays(t, today); if (d === staleDays + 1) out.push({ key: `stale:${t.id}`, title: `Waiting ${d} days`, body: t.title, taskId: t.id }) }
  return out.filter((r) => !seen.has(r.key))
}
