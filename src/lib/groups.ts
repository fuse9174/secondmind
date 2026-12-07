import { releaseOf } from './projects'
import { quadrantOf } from './tasks'
import { QUADRANTS, STATUSES, type ProjectConfig, type Task } from './types'
import { groupByWeek } from './weeks'

export type GroupMode = 'week' | 'priority' | 'status' | 'project' | 'release'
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
  return mode === 'release' ? by((t) => releaseOf(t, projects), 'No release') : by((t) => t.project, 'No project')
}
