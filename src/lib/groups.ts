import { quadrantOf } from './tasks'
import { QUADRANTS, STATUSES, type Task } from './types'
import { groupByWeek } from './weeks'

export type GroupMode = 'week' | 'priority' | 'status' | 'project'
export type Group = { key: string; label: string; current?: boolean; tasks: Task[] }

/** Labels are English keys: the table translates them. Finished tasks sort last inside a group. */
export function groupTasks(tasks: Task[], mode: GroupMode, today: string, urgentDays: number): Group[] {
  const last = (l: Task[]) => [...l].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
  if (mode === 'week') return groupByWeek(tasks, today).map((g) => ({ key: g.key, label: g.label, current: g.current, tasks: g.tasks }))
  if (mode === 'status') return STATUSES.map((s) => ({ key: s.id, label: s.label, tasks: tasks.filter((t) => t.status === s.id) }))
  if (mode === 'priority')
    return [
      ...QUADRANTS.map((q) => ({ key: q.id, label: q.hint, tasks: last(tasks.filter((t) => quadrantOf(t, urgentDays, today) === q.id)) })),
      { key: 'sort', label: 'To sort', tasks: last(tasks.filter((t) => !quadrantOf(t, urgentDays, today))) },
    ]
  const names = [...new Set(tasks.map((t) => t.project).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [...names.map((n) => ({ key: n, label: n, tasks: last(tasks.filter((t) => t.project === n)) })), ...(tasks.some((t) => !t.project) ? [{ key: '', label: 'No project', tasks: last(tasks.filter((t) => !t.project)) }] : [])]
}
