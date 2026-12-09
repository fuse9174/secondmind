import { format } from 'date-fns'
import { blankProject, PALETTE } from './projects'
import type { JiraMap } from './jira'
import { normalizeTask } from './tasks'
import { DOC_TYPES, OTHER_TYPE, type ChangeEntry, type Contact, type Doc, type DocTypeDef, type ProjectConfig, type ReleaseConfig, type Task } from './types'
import { tpl, type Template } from './templates'
const EMPTY_FILTER = { project: '', env: '', tag: '', release: '', assignee: '', q: '' } // same as EMPTY in store.ts (not imported: store imports this file)
import { DEFAULT_TASKS_UI, normalizeDisplay, normalizeTable, TASK_TABS, type Display, type SavedView, type TableLayout, type TasksUi } from './views'
import { normalizeDash } from './dashboard'
import { cleanPet, DEFAULT_PET, type PetState } from './pet'

export type Settings = { urgentDays: number; workDays: number[]; holidays: string[]; staleDays: number; lang: 'en' | 'th'; mapOpacity: number; lastBackup: string; notify: boolean; notified: string[]; autoBackup: boolean; jira?: { site: string; email: string; token: string; map?: Partial<JiraMap> }; awake?: boolean; sidebarMin?: boolean; projectsOpen?: boolean; releasesOpen?: boolean; viewsOpen?: boolean; clock: { x: number; y: number; min: boolean; hidden: boolean }; pet: PetState }
export const DEFAULT_SETTINGS: Settings = { urgentDays: 3, workDays: [1, 2, 3, 4, 5], holidays: [], staleDays: 7, lang: 'en', mapOpacity: 0.8, lastBackup: '', notify: false, notified: [], autoBackup: false, clock: { x: -1, y: -1, min: false, hidden: false }, pet: DEFAULT_PET }
const todayYmd = () => format(new Date(), 'yyyy-MM-dd')
/** Holidays before today can never change a result (the count looks forward from today), so they are dropped. Today stays. */
export const pruneHolidays = (list: string[], today = todayYmd()) => list.filter((h) => h >= today)

/** Stored work days and holidays, or the defaults when missing or damaged (at least one work day is always kept). */
function workCalendar(s?: Partial<Settings>) {
  const days = Array.isArray(s?.workDays) ? [...new Set(s.workDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []
  const holidays = Array.isArray(s?.holidays) ? pruneHolidays([...new Set(s.holidays.filter((h) => typeof h === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h)))].sort()) : []
  return { workDays: days.length ? days : DEFAULT_SETTINGS.workDays, holidays }
}
const OLD_TEMPLATES: Record<string, string> = { analysis: 'Feature analysis', uat: 'UAT support', incident: 'Incident review', followup: 'Meeting follow-up' }
const OLD_APPROVALS = 'Product owner|QA sign-off|Security'

type Raw = Record<string, unknown> & { tasks?: Record<string, unknown>[]; settings?: object; releases?: Record<string, ReleaseConfig>; projects?: Record<string, ProjectConfig>; contacts?: Record<string, Contact>; templates?: Template[]; display?: Partial<Display>; table?: Partial<TableLayout>; pinnedReleases?: unknown[]; views?: Partial<SavedView>[]; tasksUi?: Partial<TasksUi>; journal?: Record<string, unknown>; changelog?: ChangeEntry[]; docs?: Record<string, Partial<Doc>>; docTypes?: Partial<DocTypeDef>[] }

/** Brings stored state (any older version) up to date: release moves from tasks to projects, preset templates and sign-offs go away. */
export function migrateState(raw: unknown) {
  const s = (raw ?? {}) as Raw
  const rawTasks = s.tasks ?? []
  // doc types: keep valid stored ones, always keep Other so a doc has somewhere to fall back to
  const stored = (s.docTypes ?? []).filter((x): x is DocTypeDef => !!x && typeof x.id === 'string' && typeof x.label === 'string' && x.id !== '')
  const docTypes: DocTypeDef[] = stored.length ? [...stored.map((x) => ({ id: x.id, label: x.label, color: x.color || '#64748b' })), ...(stored.some((x) => x.id === OTHER_TYPE) ? [] : DOC_TYPES.slice(-1))] : DOC_TYPES
  // owner, start and end are gone: a project's dates come from its tasks
  const projects: Record<string, ProjectConfig> = Object.fromEntries(Object.entries(s.projects ?? {}).map(([k, { color, description, status, release, pinned }]) => [k, { color, description, status, release, ...(pinned && { pinned: true }) }]))
  for (const t of rawTasks) {
    const rel = t.release, p = t.project
    if (typeof rel === 'string' && rel && typeof p === 'string' && p && !projects[p]?.release)
      projects[p] = { ...(projects[p] ?? blankProject(PALETTE[Object.keys(projects).length % PALETTE.length])), release: rel }
  }
  const releases = Object.fromEntries(Object.entries(s.releases ?? {}).map(([k, r]) => [k, { ...(r.approvals?.length === 3 && r.approvals.map((a) => a.label).join('|') === OLD_APPROVALS && r.approvals.every((a) => !a.done) ? { ...r, approvals: [] } : r), closedAt: r.closedAt ?? '' }]))
  return {
    ...s,
    tasks: rawTasks.map((t) => normalizeTask(t)),
    settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}), ...workCalendar(s.settings as Partial<Settings> | undefined), clock: { ...DEFAULT_SETTINGS.clock, ...((s.settings as Partial<Settings> | undefined)?.clock ?? {}) }, pet: cleanPet((s.settings as Partial<Settings> | undefined)?.pet) },
    dash: normalizeDash(s.dash),
    releases, projects, contacts: Object.fromEntries(Object.entries(s.contacts ?? {}).map(([n, c]) => [n, { ...c, role: c.role ?? '' }])),
    templates: (s.templates ?? []).filter((t) => OLD_TEMPLATES[t.id] !== t.label).map(tpl),
    display: normalizeDisplay(s.display),
    table: normalizeTable(s.table),
    pinnedReleases: (s.pinnedReleases ?? []).filter((x): x is string => typeof x === 'string'),
    views: (s.views ?? []).filter((v) => v.id && v.name).map((v) => ({ id: v.id!, name: v.name!, tab: TASK_TABS.includes(v.tab!) ? v.tab! : DEFAULT_TASKS_UI.tab, mode: v.mode ?? DEFAULT_TASKS_UI.mode, filter: { ...EMPTY_FILTER, ...v.filter, q: '' }, display: normalizeDisplay(v.display), table: normalizeTable(v.table) })) as SavedView[],
    tasksUi: { tab: TASK_TABS.includes(s.tasksUi?.tab as never) ? s.tasksUi!.tab! : DEFAULT_TASKS_UI.tab, mode: s.tasksUi?.mode ?? DEFAULT_TASKS_UI.mode, ...(s.tasksUi?.view && { view: s.tasksUi.view }) },
    journal: Object.fromEntries(Object.entries(s.journal ?? {}).filter(([, v]) => typeof v === 'string' && v.trim())),
    notes: s.notes ?? [], notesSeenAt: s.notesSeenAt ?? '',
    changelog: s.changelog ?? [],
    docTypes,
    docs: Object.fromEntries(Object.entries(s.docs ?? {}).map(([url, d]) => [url, { title: d.title ?? '', type: docTypes.some((x) => x.id === d.type) ? d.type! : OTHER_TYPE, project: d.project ?? '', pinned: !!d.pinned, addedAt: d.addedAt ?? '' }])),
  } as { tasks: Task[]; settings: Settings; dash: ReturnType<typeof normalizeDash>; releases: Record<string, ReleaseConfig>; projects: Record<string, ProjectConfig>; contacts: Record<string, Contact>; templates: Template[]; display: Display; table: TableLayout; pinnedReleases: string[]; views: SavedView[]; tasksUi: TasksUi; journal: Record<string, string>; notes: unknown[]; notesSeenAt: string; changelog: ChangeEntry[]; docs: Record<string, Doc>; docTypes: DocTypeDef[] }
}
