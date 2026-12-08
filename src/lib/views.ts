import type { Filter } from '@/store'
import type { GroupMode } from './groups'

/** What cards and table rows show. The project badge in front of a title is always shown. */
export type Display = { status: boolean; due: boolean; env: boolean; tags: boolean; stamp: boolean; priority: boolean; project: boolean; assignee: boolean; est: boolean }
export const DEFAULT_DISPLAY: Display = { status: true, due: true, env: true, tags: true, stamp: true, priority: true, project: true, assignee: true, est: true }
/** What the Display menu offers on card tabs (Matrix, Board) and, in the table's own column order, on table tabs (Table, Done). */
export const CARD_FIELDS: [keyof Display, string][] = [['status', 'Status'], ['due', 'Due date'], ['env', 'Environment'], ['tags', 'Tags'], ['stamp', 'Started and finished times']]
export const COLUMN_FIELDS: Partial<Record<string, [keyof Display, string]>> = { status: ['status', 'Status'], priority: ['priority', 'Priority'], due: ['due', 'Due date'], project: ['project', 'Project'], assignee: ['assignee', 'Assignee'], est: ['est', 'Estimate'], tags: ['tags', 'Tags'] }

/** Table columns: their order and pixel widths (the title takes the remaining width until it is resized). */
export const COLS = ['title', 'status', 'priority', 'due', 'project', 'assignee', 'est', 'tags'] as const
export type ColId = (typeof COLS)[number]
export type TableLayout = { order: ColId[]; widths: Partial<Record<ColId, number>> }
export const DEFAULT_TABLE: TableLayout = { order: [...COLS], widths: {} }
export const MIN_COL = 64
/** Old or partial stored data: unknown columns are dropped, missing ones are added at the end, bad widths are ignored. */
export function normalizeTable(t?: Partial<TableLayout>): TableLayout {
  const order = [...new Set((t?.order ?? []).filter((c): c is ColId => (COLS as readonly string[]).includes(c)))]
  const widths = Object.fromEntries(Object.entries(t?.widths ?? {}).filter(([k, v]) => (COLS as readonly string[]).includes(k) && typeof v === 'number' && v >= MIN_COL && v <= 1200)) as TableLayout['widths']
  return { order: [...order, ...COLS.filter((c) => !order.includes(c))], widths }
}

export const TASK_TABS = ['Matrix', 'Table', 'Board', 'Dependencies', 'Done'] as const
export type TasksUi = { tab: (typeof TASK_TABS)[number]; mode: GroupMode; view?: string } // view = the saved view last applied or saved
export const DEFAULT_TASKS_UI: TasksUi = { tab: 'Matrix', mode: 'week' }

export type SavedView = { id: string; name: string; tab: TasksUi['tab']; mode: GroupMode; filter: Filter; display: Display; table: TableLayout }

/** True when the current Tasks page state is exactly this view (the search box text is not part of a view). */
export const isActiveView = (v: SavedView, cur: { tasksUi: TasksUi; filter: Filter; display: Display; table: TableLayout }) =>
  v.tab === cur.tasksUi.tab && v.mode === cur.tasksUi.mode && JSON.stringify({ ...v.filter, q: '' }) === JSON.stringify({ ...cur.filter, q: '' }) && JSON.stringify(v.display) === JSON.stringify(cur.display) && JSON.stringify(v.table) === JSON.stringify(cur.table)

/** Old or partial stored data: unknown keys are dropped, missing ones come from the defaults. */
export const normalizeDisplay = (d?: Partial<Display>): Display => Object.fromEntries(Object.entries(DEFAULT_DISPLAY).map(([k, v]) => [k, typeof d?.[k as keyof Display] === 'boolean' ? d[k as keyof Display] : v])) as Display
