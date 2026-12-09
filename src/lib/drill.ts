import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { bucketByDue, doneIn, isBlocked, isUrgent, openAt, overdueAt, quadrantOf, type Urgent } from './tasks'
import type { Task } from './types'

export type DrillCtx = { today: string; urgentDays: number | Urgent }

const open = (t: Task) => t.status !== 'done'
const weekOf = (start: string) => ({ from: start, to: format(addDays(parseISO(start), 6), 'yyyy-MM-dd') })
const within = (iso: string, w: { from: string; to: string }) => !!iso && iso.slice(0, 10) >= w.from && iso.slice(0, 10) <= w.to

/**
 * The tasks behind a dashboard number. Keys: open, overdue, today, inprogress, waiting, blocked, urgent,
 * doneWeek, q:<q1..q4>, due:<yyyy-MM-dd>, project:<name>, env:<name>, tag:<name>, created:<weekStart>, done:<weekStart>, openat:<date>, overdueat:<date> (end-of-week balances),
 * One place for these rules, so a count and its list cannot disagree.
 */
export function drill(key: string, tasks: Task[], { today, urgentDays }: DrillCtx): Task[] {
  const [kind, arg = ''] = [key.slice(0, key.indexOf(':') < 0 ? key.length : key.indexOf(':')), key.includes(':') ? key.slice(key.indexOf(':') + 1) : '']
  switch (kind) {
    case 'open': return tasks.filter(open)
    case 'overdue': return bucketByDue(tasks, today).overdue
    case 'today': return bucketByDue(tasks, today).today
    case 'inprogress': return tasks.filter((t) => t.status === 'inprogress')
    case 'waiting': return tasks.filter((t) => t.status === 'waiting')
    case 'blocked': return tasks.filter((t) => isBlocked(t, tasks))
    case 'urgent': return tasks.filter((t) => open(t) && isUrgent(t, urgentDays, today))
    case 'doneWeek': return tasks.filter((t) => t.status === 'done' && within(t.finishedAt, weekOf(format(startOfWeek(parseISO(today), { weekStartsOn: 1 }), 'yyyy-MM-dd'))))
    case 'q': return tasks.filter((t) => open(t) && quadrantOf(t, urgentDays, today) === arg)
    case 'due': return tasks.filter((t) => open(t) && t.due === arg)
    case 'project': return tasks.filter((t) => t.project === arg)
    case 'env': return tasks.filter((t) => t.env === arg)
    case 'tag': return tasks.filter((t) => t.tags.includes(arg))
    case 'created': return tasks.filter((t) => within(t.createdAt, weekOf(arg)))
    case 'done': return tasks.filter((t) => doneIn(t, weekOf(arg).from, weekOf(arg).to))
    case 'openat': return tasks.filter((t) => openAt(t, arg))
    case 'overdueat': return tasks.filter((t) => overdueAt(t, arg))
    default: return []
  }
}
