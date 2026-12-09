import { STATUSES, type Priority, type Status, type Task } from './types'

/** The trimmed Jira issue the relay (api/jira.js) returns. */
export type JiraIssue = {
  key: string
  fields: {
    summary?: string
    status?: { name?: string; statusCategory?: { key?: string } }
    priority?: { name?: string } | null
    assignee?: { displayName?: string } | null
    duedate?: string | null
    labels?: string[]
    project?: { name?: string }
    reporter?: { displayName?: string } | null
    components?: { name?: string }[]
    fixVersions?: { name?: string }[]
    issuetype?: { name?: string } | null
    description?: unknown
    timetracking?: { originalEstimateSeconds?: number }
  }
}

export const issueUrl = (site: string, key: string) => `https://${site}/browse/${key}`

/** Plain text of an Atlassian Document Format node (Jira Cloud descriptions). */
export function adfText(n: unknown): string {
  if (typeof n === 'string') return n
  if (!n || typeof n !== 'object') return ''
  const x = n as { type?: string; text?: string; content?: unknown[] }
  if (x.type === 'text') return x.text ?? ''
  if (x.type === 'hardBreak') return '\n'
  const inner = (x.content ?? []).map(adfText).join('')
  return ['paragraph', 'heading', 'listItem', 'codeBlock'].includes(x.type ?? '') ? inner + '\n' : inner
}

/** Where a Jira field lands on a task. */
export type JiraTarget = 'assignee' | 'stakeholder' | 'approver' | 'env' | 'tag' | 'project' | 'ignore'
export const JIRA_TARGETS: { id: JiraTarget; label: string }[] = [{ id: 'assignee', label: 'Assignee' }, { id: 'stakeholder', label: 'Requested by' }, { id: 'approver', label: 'Approver' }, { id: 'env', label: 'Environment' }, { id: 'tag', label: 'Tags' }, { id: 'project', label: 'Project' }, { id: 'ignore', label: 'Ignore' }]
export type JiraSource = 'reporter' | 'assignee' | 'component' | 'fixVersion' | 'issueType' | 'labels' | 'project'
export const JIRA_SOURCES: { id: JiraSource; label: string }[] = [{ id: 'reporter', label: 'Reporter' }, { id: 'assignee', label: 'Assignee' }, { id: 'labels', label: 'Labels' }, { id: 'project', label: 'Project' }, { id: 'component', label: 'Components' }, { id: 'fixVersion', label: 'Fix versions' }, { id: 'issueType', label: 'Issue type' }]
/** status / priority: lower-case Jira name -> app value; a name not listed keeps the built-in rule. */
export type JiraMap = { status: Record<string, Status>; priority: Record<string, Priority>; targets: Record<JiraSource, JiraTarget> }
/** The defaults reproduce what the import did before mapping existed. */
export const DEFAULT_MAP: JiraMap = { status: {}, priority: {}, targets: { reporter: 'ignore', assignee: 'assignee', labels: 'tag', project: 'project', component: 'ignore', fixVersion: 'ignore', issueType: 'ignore' } }
export const resolveMap = (m?: Partial<JiraMap>): JiraMap => ({ status: m?.status ?? {}, priority: m?.priority ?? {}, targets: { ...DEFAULT_MAP.targets, ...m?.targets } })

const statusOf = (i: JiraIssue, map: JiraMap): Status => {
  const mapped = map.status[(i.fields.status?.name ?? '').toLowerCase()]
  if (mapped) return mapped
  const cat = i.fields.status?.statusCategory?.key
  if (cat === 'done') return 'done'
  if (/wait|block|hold/i.test(i.fields.status?.name ?? '')) return 'waiting'
  return cat === 'new' ? 'backlog' : cat === 'indeterminate' ? 'inprogress' : 'backlog'
}
const priorityOf = (i: JiraIssue, map: JiraMap): Priority => {
  const p = i.fields.priority?.name
  const mapped = p ? map.priority[p.toLowerCase()] : undefined
  return mapped !== undefined ? mapped : !p ? '' : /^(highest|high|critical|blocker|major)$/i.test(p) ? 'high' : 'low'
}

/** assignee, stakeholder, approver and env are set only when some Jira field targets them, so an unmapped field never clears what you typed. */
export type JiraFields = Pick<Task, 'title' | 'status' | 'priority' | 'due' | 'tags' | 'estimate' | 'project' | 'notes' | 'links'> & Partial<Pick<Task, 'assignee' | 'stakeholder' | 'approver' | 'env'>>
export function toFields(i: JiraIssue, site: string, mapping?: Partial<JiraMap>): JiraFields {
  const map = resolveMap(mapping), f = i.fields
  const values: Record<JiraSource, string[]> = {
    reporter: [f.reporter?.displayName ?? ''], assignee: [f.assignee?.displayName ?? ''], labels: f.labels ?? [], project: [f.project?.name ?? ''],
    component: (f.components ?? []).map((c) => c.name ?? ''), fixVersion: (f.fixVersions ?? []).map((c) => c.name ?? ''), issueType: [f.issuetype?.name ?? ''],
  }
  const out: Partial<Record<JiraTarget, string[]>> = {}
  for (const { id } of JIRA_SOURCES) { const to = map.targets[id]; if (to !== 'ignore') out[to] = [...(out[to] ?? []), ...values[id].map((v) => v.trim()).filter(Boolean)] }
  return {
    title: (i.fields.summary ?? i.key).trim(),
    status: statusOf(i, map),
    priority: priorityOf(i, map),
    ...(out.assignee && { assignee: out.assignee[0] ?? '' }),
    ...(out.stakeholder?.length && { stakeholder: out.stakeholder[0] }),
    ...(out.approver?.length && { approver: out.approver[0] }),
    ...(out.env?.length && { env: out.env[0] }),
    due: i.fields.duedate ?? '',
    tags: [...new Set((out.tag ?? []).map((l) => l.toLowerCase()))],
    project: out.project?.[0] ?? '',
    estimate: i.fields.timetracking?.originalEstimateSeconds ? Math.round((i.fields.timetracking.originalEstimateSeconds / 3600) * 10) / 10 : null,
    notes: adfText(i.fields.description).trim(),
    links: [issueUrl(site, i.key)],
  }
}

export const newTask = (): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, createdAt: '', startedAt: '', waitingAt: '', finishedAt: '',
  due: '', estimate: null, assignee: '', dependsOn: [], links: [], project: '', env: '', tags: [], stakeholder: '', approver: '', checklist: [], history: [],
})

/** One line of the review list: a new task, or an update of the task that already carries this issue link. */
export type Row = { key: string; fields: JiraFields; existing: Task | null; changes: string[] }

const label = (s: Status) => STATUSES.find((x) => x.id === s)!.label

/** What importing `issues` would do. Existing tasks are matched by the issue link; rows with nothing to change are left out and counted. */
export function planImport(tasks: Task[], issues: JiraIssue[], site: string, mapping?: Partial<JiraMap>): { rows: Row[]; same: number } {
  const rows: Row[] = []
  let same = 0
  for (const i of issues) {
    const fields = toFields(i, site, mapping)
    const existing = tasks.find((t) => t.links.includes(fields.links[0])) ?? null
    if (!existing) { rows.push({ key: i.key, fields, existing, changes: [] }); continue }
    const ch: string[] = []
    if (existing.title !== fields.title) ch.push(`Title: ${existing.title} → ${fields.title}`)
    if (existing.status !== fields.status) ch.push(`Status: ${label(existing.status)} → ${label(fields.status)}`)
    if (fields.priority && existing.priority !== fields.priority) ch.push(`Priority: ${existing.priority || 'none'} → ${fields.priority}`)
    if (fields.assignee !== undefined && existing.assignee !== fields.assignee) ch.push(`Assignee: ${existing.assignee || 'none'} → ${fields.assignee || 'none'}`)
    for (const [k, name] of [['stakeholder', 'Requested by'], ['approver', 'Approver'], ['env', 'Environment']] as const) if (fields[k] && existing[k] !== fields[k]) ch.push(`${name}: ${existing[k] || 'none'} → ${fields[k]}`)
    if (fields.due && existing.due !== fields.due) ch.push(`Due: ${existing.due || 'none'} → ${fields.due}`)
    if (fields.estimate != null && existing.estimate !== fields.estimate) ch.push(`Estimate: ${existing.estimate ?? 'none'} → ${fields.estimate}`)
    const addTags = fields.tags.filter((g) => !existing.tags.includes(g))
    if (addTags.length) ch.push(`Tags: +${addTags.join(', +')}`)
    if (ch.length) rows.push({ key: i.key, fields, existing, changes: ch }); else same++
  }
  return { rows, same }
}

/** The task as it should be saved for a row: a new one, or the existing one with only the Jira-owned fields replaced (notes, checklist, history and dependencies stay). */
export function applyRow(r: Row): Task {
  const f = r.fields
  if (!r.existing) return { ...newTask(), ...f }
  const e = r.existing
  return { ...e, title: f.title, status: f.status, assignee: f.assignee ?? e.assignee, stakeholder: f.stakeholder || e.stakeholder, approver: f.approver || e.approver, env: f.env || e.env, priority: f.priority || e.priority, due: f.due || e.due, estimate: f.estimate ?? e.estimate, tags: [...new Set([...e.tags, ...f.tags])] }
}
