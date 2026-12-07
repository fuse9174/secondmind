export type Status = 'backlog' | 'inprogress' | 'done'
export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4'

export type Task = {
  id: string
  title: string
  notes: string
  status: Status
  quadrant: Quadrant | null // null = unsorted backlog lane
  due: string // yyyy-MM-dd or ''
  dependsOn: string[]
  links: string[]
  project: string
  env: string
  tags: string[]
}

export const STATUSES: { id: Status; label: string; dot: string }[] = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-muted-foreground/50' },
  { id: 'inprogress', label: 'In progress', dot: 'bg-primary' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-600' },
]

export const QUADRANTS: { id: Quadrant; label: string; hint: string; dot: string; bg: string }[] = [
  { id: 'q1', label: 'High priority · Urgent', hint: 'Do now', dot: 'bg-q1-dot', bg: 'bg-q1' },
  { id: 'q2', label: 'High priority · Not urgent', hint: 'Schedule', dot: 'bg-q2-dot', bg: 'bg-q2' },
  { id: 'q3', label: 'Low priority · Urgent', hint: 'Delegate or trim', dot: 'bg-q3-dot', bg: 'bg-q3' },
  { id: 'q4', label: 'Low priority · Not urgent', hint: 'Maybe later', dot: 'bg-q4-dot', bg: 'bg-q4' },
]
