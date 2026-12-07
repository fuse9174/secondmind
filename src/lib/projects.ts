import { format } from 'date-fns'
import type { ProjectConfig, Task } from './types'

/** Muted swatches: dark text (#1c1c1e) stays above 4.5:1 on a 22% tint of each. */
export const PALETTE = ['#c2410c', '#2563a8', '#a16207', '#5c7a62', '#7a4a8c', '#b4476b', '#0f766e', '#64748b', '#8a5a3c', '#4d7c0f']
export const PALETTE_NAMES = ['Clay', 'Ink', 'Ochre', 'Sage', 'Plum', 'Rose', 'Teal', 'Slate', 'Umber', 'Moss']
/** How a project colour tints a card: over the light card in light mode, over the near-white card in dark mode (see .proj-card in index.css). */
export const tint = (color: string, dark: boolean) => `color-mix(in oklab, ${color} 22%, ${dark ? '#d8d8d5' : '#f3f3f1'})`
export const PROJECT_STATUSES: { id: ProjectConfig['status']; label: string; hex: string }[] = [
  { id: 'planned', label: 'Planned', hex: '#7b8794' },
  { id: 'active', label: 'Active', hex: '#c2410c' },
  { id: 'done', label: 'Done', hex: '#059669' },
]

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
