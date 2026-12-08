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

const statusOf = (i: JiraIssue): Status => {
  const cat = i.fields.status?.statusCategory?.key
  if (cat === 'done') return 'done'
  if (/wait|block|hold/i.test(i.fields.status?.name ?? '')) return 'waiting'
  return cat === 'new' ? 'backlog' : cat === 'indeterminate' ? 'inprogress' : 'backlog'
}
const priorityOf = (i: JiraIssue): Priority => {
  const p = i.fields.priority?.name
  return !p ? '' : /^(highest|high|critical|blocker|major)$/i.test(p) ? 'high' : 'low'
}

export type JiraFields = Pick<Task, 'title' | 'status' | 'priority' | 'assignee' | 'due' | 'tags' | 'estimate' | 'project' | 'notes' | 'links'>
export const toFields = (i: JiraIssue, site: string): JiraFields => ({
  title: (i.fields.summary ?? i.key).trim(),
  status: statusOf(i),
  priority: priorityOf(i),
  assignee: i.fields.assignee?.displayName ?? '',
  due: i.fields.duedate ?? '',
  tags: (i.fields.labels ?? []).map((l) => l.toLowerCase()),
  estimate: i.fields.timetracking?.originalEstimateSeconds ? Math.round((i.fields.timetracking.originalEstimateSeconds / 3600) * 10) / 10 : null,
  project: i.fields.project?.name ?? '',
  notes: adfText(i.fields.description).trim(),
  links: [issueUrl(site, i.key)],
})

export const newTask = (): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, createdAt: '', startedAt: '', waitingAt: '', finishedAt: '',
  due: '', estimate: null, assignee: '', dependsOn: [], links: [], project: '', env: '', tags: [], stakeholder: '', approver: '', checklist: [], history: [],
})

/** One line of the review list: a new task, or an update of the task that already carries this issue link. */
export type Row = { key: string; fields: JiraFields; existing: Task | null; changes: string[] }

const label = (s: Status) => STATUSES.find((x) => x.id === s)!.label

/** What importing `issues` would do. Existing tasks are matched by the issue link; rows with nothing to change are left out and counted. */
export function planImport(tasks: Task[], issues: JiraIssue[], site: string): { rows: Row[]; same: number } {
  const rows: Row[] = []
  let same = 0
  for (const i of issues) {
    const fields = toFields(i, site)
    const existing = tasks.find((t) => t.links.includes(fields.links[0])) ?? null
    if (!existing) { rows.push({ key: i.key, fields, existing, changes: [] }); continue }
    const ch: string[] = []
    if (existing.title !== fields.title) ch.push(`Title: ${existing.title} → ${fields.title}`)
    if (existing.status !== fields.status) ch.push(`Status: ${label(existing.status)} → ${label(fields.status)}`)
    if (fields.priority && existing.priority !== fields.priority) ch.push(`Priority: ${existing.priority || 'none'} → ${fields.priority}`)
    if (existing.assignee !== fields.assignee) ch.push(`Assignee: ${existing.assignee || 'none'} → ${fields.assignee || 'none'}`)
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
  return { ...e, title: f.title, status: f.status, assignee: f.assignee, priority: f.priority || e.priority, due: f.due || e.due, estimate: f.estimate ?? e.estimate, tags: [...new Set([...e.tags, ...f.tags])] }
}
