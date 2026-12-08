import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import type { Task } from './types'

export type WeekGroup = { key: string; label: string; kind: 'overdue' | 'week' | 'none'; current: boolean; tasks: Task[] }

const mon = (d: string) => format(startOfWeek(parseISO(d), { weekStartsOn: 1 }), 'yyyy-MM-dd')

/** Open tasks past their due date, then one group per Monday-to-Sunday week by due date, then tasks without one. Finished tasks stay in their week. */
export function groupByWeek(tasks: Task[], today: string): WeekGroup[] {
  const sorted = [...tasks].sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.title.localeCompare(b.title))
  const overdue = sorted.filter((t) => t.due && t.due < today && t.status !== 'done')
  const none = sorted.filter((t) => !t.due)
  const weeks = new Map<string, Task[]>()
  sorted.filter((t) => t.due && !(t.due < today && t.status !== 'done')).forEach((t) => weeks.set(mon(t.due), [...(weeks.get(mon(t.due)) ?? []), t]))
  const thisWeek = mon(today)
  return [
    ...(overdue.length ? [{ key: 'overdue', label: 'Overdue', kind: 'overdue' as const, current: false, tasks: overdue }] : []),
    ...[...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([k, list]) => ({
      key: k, label: `${format(parseISO(k), 'EEE, d MMM yyyy')} – ${format(addDays(parseISO(k), 6), 'EEE, d MMM yyyy')}`, kind: 'week' as const, current: k === thisWeek, tasks: list,
    })),
    ...(none.length ? [{ key: 'none', label: 'No due date', kind: 'none' as const, current: false, tasks: none }] : []),
  ]
}
