import { releaseOf } from './projects'
import { quadrantOf } from './tasks'
import { QUADRANTS, STATUSES, TYPES, type ProjectConfig, type Task } from './types'
import { groupByWeek } from './weeks'

export type GroupMode = 'week' | 'priority' | 'status' | 'project' | 'release' | 'assignee' | 'type'
export type Group = { key: string; label: string; current?: boolean; tasks: Task[] }

/** Labels are English keys: the table translates them. Callers pass only the tasks to show. */
export function groupTasks(tasks: Task[], mode: GroupMode, today: string, urgentDays: number, projects: Record<string, ProjectConfig> = {}): Group[] {
  if (mode === 'week') return groupByWeek(tasks, today).map((g) => ({ key: g.key, label: g.label, current: g.current, tasks: g.tasks }))
  if (mode === 'status') return STATUSES.filter((s) => s.id !== 'done').map((s) => ({ key: s.id, label: s.label, tasks: tasks.filter((t) => t.status === s.id) }))
  if (mode === 'priority')
    return [
      ...QUADRANTS.map((q) => ({ key: q.id, label: q.hint, tasks: tasks.filter((t) => quadrantOf(t, urgentDays, today) === q.id) })),
      { key: 'sort', label: 'To sort', tasks: tasks.filter((t) => !quadrantOf(t, urgentDays, today)) },
    ]
  const by = (of: (t: Task) => string, none: string): Group[] => {
    const names = [...new Set(tasks.map(of).filter(Boolean))].sort((a, b) => a.localeCompare(b))
    return [...names.map((n) => ({ key: n, label: n, tasks: tasks.filter((t) => of(t) === n) })), ...(tasks.some((t) => !of(t)) ? [{ key: '', label: none, tasks: tasks.filter((t) => !of(t)) }] : [])]
  }
  if (mode === 'type') return [...TYPES.map((x) => ({ key: x.id, label: x.label, tasks: tasks.filter((t) => t.type === x.id) })), { key: '', label: 'No type', tasks: tasks.filter((t) => !t.type) }].filter((g) => g.tasks.length)
  if (mode === 'assignee') return by((t) => t.assignee, 'Unassigned')
  return mode === 'release' ? by((t) => releaseOf(t, projects), 'No release') : by((t) => t.project, 'No project')
}

/** Done tasks grouped by the month they finished (finish stamp, else due date), newest month first. */
export function groupDone(tasks: Task[]): Group[] {
  const key = (t: Task) => (t.finishedAt || t.due || '').slice(0, 7)
  const months = [...new Set(tasks.map(key))].sort().reverse()
  return months.map((m) => ({ key: m, label: m ? m.replace('-', '/') : 'No date', tasks: tasks.filter((t) => key(t) === m).sort((a, b) => (b.finishedAt || b.due).localeCompare(a.finishedAt || a.due)) }))
}
