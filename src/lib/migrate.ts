import { blankProject, PALETTE } from './projects'
import { normalizeTask } from './tasks'
import type { ChangeEntry, ProjectConfig, ReleaseConfig, Task } from './types'
import type { Template } from './templates'
import { normalizeDash } from './dashboard'

export type Settings = { urgentDays: number; staleDays: number; lang: 'en' | 'th'; mapOpacity: number; lastBackup: string; clock: { x: number; y: number; min: boolean } }
export const DEFAULT_SETTINGS: Settings = { urgentDays: 3, staleDays: 7, lang: 'en', mapOpacity: 0.8, lastBackup: '', clock: { x: -1, y: -1, min: false } }
const OLD_TEMPLATES: Record<string, string> = { analysis: 'Feature analysis', uat: 'UAT support', incident: 'Incident review', followup: 'Meeting follow-up' }
const OLD_APPROVALS = 'Product owner|QA sign-off|Security'

type Raw = Record<string, unknown> & { tasks?: Record<string, unknown>[]; settings?: object; releases?: Record<string, ReleaseConfig>; projects?: Record<string, ProjectConfig>; templates?: Template[]; changelog?: ChangeEntry[] }

/** Brings stored state (any older version) up to date: release moves from tasks to projects, preset templates and sign-offs go away. */
export function migrateState(raw: unknown) {
  const s = (raw ?? {}) as Raw
  const rawTasks = s.tasks ?? []
  const projects: Record<string, ProjectConfig> = { ...(s.projects ?? {}) }
  for (const t of rawTasks) {
    const rel = t.release, p = t.project
    if (typeof rel === 'string' && rel && typeof p === 'string' && p && !projects[p]?.release)
      projects[p] = { ...(projects[p] ?? blankProject(PALETTE[Object.keys(projects).length % PALETTE.length])), release: rel }
  }
  const releases = Object.fromEntries(Object.entries(s.releases ?? {}).map(([k, r]) => [k, r.approvals?.length === 3 && r.approvals.map((a) => a.label).join('|') === OLD_APPROVALS && r.approvals.every((a) => !a.done) ? { ...r, approvals: [] } : r]))
  return {
    ...s,
    tasks: rawTasks.map((t) => normalizeTask(t)),
    settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) },
    dash: normalizeDash(s.dash),
    releases, projects,
    templates: (s.templates ?? []).filter((t) => OLD_TEMPLATES[t.id] !== t.label),
    notes: s.notes ?? [], notesSeenAt: s.notesSeenAt ?? '',
    changelog: s.changelog ?? [],
  } as { tasks: Task[]; settings: Settings; dash: ReturnType<typeof normalizeDash>; releases: Record<string, ReleaseConfig>; projects: Record<string, ProjectConfig>; templates: Template[]; notes: unknown[]; notesSeenAt: string; changelog: ChangeEntry[] }
}
