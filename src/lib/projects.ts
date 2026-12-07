import { format } from 'date-fns'
import type { ProjectConfig, Task } from './types'

/** Muted swatches: dark text (#1c1c1e) stays above 4.5:1 on a 22% tint of each. */
export const PALETTE = ['#c2410c', '#2563a8', '#a16207', '#5c7a62', '#7c3aed', '#be185d', '#0f766e', '#64748b', '#b45309', '#4d7c0f']

export const blankProject = (color = PALETTE[0]): ProjectConfig => ({ color, description: '', status: 'active', release: '' })

/** task -> project -> release */
export const releaseOf = (t: Pick<Task, 'project'>, projects: Record<string, ProjectConfig>) => projects[t.project]?.release ?? ''

/** First and last date among a project's tasks: earliest start/created/due, latest due or finish ('' when no task has a date). */
export function projectSpan(tasks: Task[]): { start: string; end: string } {
  const day = (iso: string) => (iso.length > 10 ? format(new Date(iso), 'yyyy-MM-dd') : iso)
  const dates = tasks.flatMap((t) => [t.startedAt, t.createdAt, t.due, t.status === 'done' ? t.finishedAt : ''].filter(Boolean).map(day)).sort()
  return { start: dates[0] ?? '', end: dates.at(-1) ?? '' }
}

export const projectStats = (tasks: Task[]) => {
  const done = tasks.filter((t) => t.status === 'done').length
  return { total: tasks.length, done, open: tasks.length - done, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 }
}
