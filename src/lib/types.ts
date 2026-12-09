export type Status = 'backlog' | 'inprogress' | 'waiting' | 'done'
export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4'
export type Priority = 'high' | 'low' | ''

export type Task = {
  id: string
  title: string
  notes: string
  status: Status
  priority: Priority // '' = unsorted, shows in the Backlog lane
  urgent: boolean | null // null = auto from due date
  createdAt: string
  startedAt: string // ISO datetime, set when moved to In progress
  waitingAt: string // ISO datetime, set when moved to Waiting, cleared when it leaves
  finishedAt: string // ISO datetime, set when moved to Done
  due: string // yyyy-MM-dd or ''
  estimate: number | null // hours
  assignee: string // who does it
  dependsOn: string[]
  links: string[]
  project: string
  env: string
  tags: string[]
  stakeholder: string // who asked for it
  approver: string
  checklist: ChecklistItem[]
  history: LogEntry[]
}

export type Phase = { id: string; name: string; start: string; end: string } // yyyy-MM-dd
export type ReleaseConfig = { deployDate: string; phases: Phase[]; approvals: { id: string; label: string; done: boolean }[]; rollback: string; go: '' | 'go' | 'nogo'; closedAt: string }

export type ProjectConfig = { color: string; description: string; status: 'planned' | 'active' | 'done'; release: string; pinned?: boolean }
/** A doc type is a label that groups and filters links; the list is editable in the Docs page and stored with the data. */
export type DocType = string
export type DocTypeDef = { id: DocType; label: string; color: string }
export const OTHER_TYPE = 'other'
export const DOC_TYPES: DocTypeDef[] = [{ id: 'spec', label: 'Spec', color: '#3b82f6' }, { id: 'design', label: 'Design', color: '#8b5cf6' }, { id: 'pr', label: 'Pull request', color: '#10a37f' }, { id: 'meeting', label: 'Meeting notes', color: '#e8a317' }, { id: OTHER_TYPE, label: 'Other', color: '#64748b' }]
/** Extra facts about a URL (stored apart from the tasks, keyed by the URL); the app keeps links only, never files. */
export type Doc = { title: string; type: DocType; project: string; pinned: boolean; addedAt: string }
/** pin = order among favourites (absent = not pinned); me = the person using the app */
export type Contact = { role: string; team: string; email: string; phone: string; pin?: number; me?: boolean }
export type ChangeKind = 'contact' | 'task' | 'project' | 'release' | 'break' | 'breathe' | 'data'
export type ChangeEntry = { id: string; at: string; kind: ChangeKind; text: string; taskId?: string }

export type ChecklistItem = { id: string; text: string; done: boolean }
export type LogKind = 'decision' | 'question' | 'note'
export type LogEntry = { at: string; text: string; kind?: LogKind; resolved?: boolean; answer?: string; answeredAt?: string }

export const STATUSES: { id: Status; label: string; dot: string; hex: string }[] = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-muted-foreground/50', hex: '#7b8794' },
  { id: 'inprogress', label: 'In progress', dot: 'bg-primary', hex: '#c2410c' },
  { id: 'waiting', label: 'Waiting', dot: 'bg-q3-dot', hex: '#b7791f' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-600', hex: '#059669' },
]

export const QUADRANTS: { id: Quadrant; priority: 'high' | 'low'; urgent: boolean; label: string; hint: string; dot: string; bg: string }[] = [
  { id: 'q1', priority: 'high', urgent: true, label: 'High priority · Urgent', hint: 'Do now', dot: 'bg-q1-dot', bg: 'bg-q1' },
  { id: 'q2', priority: 'high', urgent: false, label: 'High priority · Not urgent', hint: 'Schedule', dot: 'bg-q2-dot', bg: 'bg-q2' },
  { id: 'q3', priority: 'low', urgent: true, label: 'Low priority · Urgent', hint: 'Delegate or trim', dot: 'bg-q3-dot', bg: 'bg-q3' },
  { id: 'q4', priority: 'low', urgent: false, label: 'Low priority · Not urgent', hint: 'Maybe later', dot: 'bg-q4-dot', bg: 'bg-q4' },
]
