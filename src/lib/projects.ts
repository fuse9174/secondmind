import { addDays, format, parseISO } from 'date-fns'
import { isBlocked, isStale } from './tasks'
import type { ProjectConfig, Task } from './types'

/** Clean mid-tone swatches that read on both themes; dark text (#1c1c1e) stays above 4.5:1 on a 22% tint of each. */
export const PALETTE = ['#f0603a', '#e8a317', '#65b32e', '#10a37f', '#0ea5c6', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#64748b']
export const PALETTE_NAMES = ['Coral', 'Amber', 'Lime', 'Emerald', 'Cyan', 'Blue', 'Indigo', 'Violet', 'Pink', 'Slate']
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

export type Health = { level: 'empty' | 'done' | 'ok' | 'risk' | 'off'; overdue: number; blocked: number; stale: number; dueWeek: number }

/** A rule of thumb, not a forecast: off track when overdue work piles up (3, or a fifth of what is open) or the last due date has passed; at risk with any overdue, blocked or long-waiting task. */
export function projectHealth(tasks: Task[], all: Task[], now: string, staleDays: number): Health {
  const open = tasks.filter((t) => t.status !== 'done')
  const overdue = open.filter((t) => t.due && t.due < now).length
  const blocked = open.filter((t) => isBlocked(t, all)).length
  const stale = open.filter((t) => isStale(t, staleDays, now)).length
  const week = format(addDays(parseISO(now), 7), 'yyyy-MM-dd')
  const dueWeek = open.filter((t) => t.due && t.due >= now && t.due <= week).length
  const last = tasks.map((t) => t.due).filter(Boolean).sort().at(-1)
  const level = !tasks.length ? 'empty' : !open.length ? 'done' : overdue >= Math.max(3, open.length * 0.2) || (!!last && last < now) ? 'off' : overdue || blocked || stale ? 'risk' : 'ok'
  return { level, overdue, blocked, stale, dueWeek }
}

/** Projects with the newest activity first (latest created, started, waiting, finished or history entry among their tasks). Tasks with no project are left out. */
export function recentProjects(tasks: Task[], n: number): string[] {
  const last = new Map<string, string>()
  for (const t of tasks) {
    if (!t.project) continue
    const at = [t.createdAt, t.startedAt, t.waitingAt, t.finishedAt, ...t.history.map((h) => h.at)].filter(Boolean).sort().at(-1) ?? ''
    if (at >= (last.get(t.project) ?? '')) last.set(t.project, at)
  }
  return [...last].sort((a, b) => b[1].localeCompare(a[1]) || a[0].localeCompare(b[0])).slice(0, n).map(([p]) => p)
}

/** Sidebar shortcuts: the pinned projects only, A–Z. */
export const sidebarProjects = (projects: Record<string, ProjectConfig>): string[] => Object.keys(projects).filter((p) => projects[p].pinned).sort((a, b) => a.localeCompare(b))
