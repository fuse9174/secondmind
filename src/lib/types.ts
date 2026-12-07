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

export const STATUSES: { id: Status; label: string }[] = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'inprogress', label: 'In progress' },
  { id: 'done', label: 'Done' },
]

export const QUADRANTS: { id: Quadrant; label: string; hint: string; dot: string }[] = [
  { id: 'q1', label: 'High priority · Urgent', hint: 'Do now', dot: 'bg-primary' },
  { id: 'q2', label: 'High priority · Not urgent', hint: 'Schedule', dot: 'bg-foreground' },
  { id: 'q3', label: 'Low priority · Urgent', hint: 'Delegate or trim', dot: 'bg-muted-foreground' },
  { id: 'q4', label: 'Low priority · Not urgent', hint: 'Maybe later', dot: 'bg-border' },
]
