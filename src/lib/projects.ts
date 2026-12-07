import type { ProjectConfig, Task } from './types'

/** Muted swatches: dark text (#1c1c1e) stays above 4.5:1 on a 22% tint of each. */
export const PALETTE = ['#c2410c', '#2563a8', '#a16207', '#5c7a62', '#7c3aed', '#be185d', '#0f766e', '#64748b', '#b45309', '#4d7c0f']

export const blankProject = (color = PALETTE[0]): ProjectConfig => ({ color, description: '', owner: '', status: 'active', start: '', end: '', release: '' })

/** task -> project -> release */
export const releaseOf = (t: Pick<Task, 'project'>, projects: Record<string, ProjectConfig>) => projects[t.project]?.release ?? ''

export type EpicGroup = { epic: string; tasks: Task[]; done: number; start: string; end: string }
/** Tasks grouped by epic ('' last). Progress is finished tasks over all tasks; dates span the tasks' due dates. */
export function epicGroups(tasks: Task[]): EpicGroup[] {
  const by = new Map<string, Task[]>()
  tasks.forEach((t) => by.set(t.epic, [...(by.get(t.epic) ?? []), t]))
  return [...by]
    .map(([epic, list]) => {
      const dates = list.map((t) => t.due).filter(Boolean).sort()
      return { epic, tasks: list, done: list.filter((t) => t.status === 'done').length, start: dates[0] ?? '', end: dates.at(-1) ?? '' }
    })
    .sort((a, b) => Number(!a.epic) - Number(!b.epic) || a.epic.localeCompare(b.epic))
}

export const projectStats = (tasks: Task[]) => {
  const done = tasks.filter((t) => t.status === 'done').length
  return { total: tasks.length, done, open: tasks.length - done, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 }
}
