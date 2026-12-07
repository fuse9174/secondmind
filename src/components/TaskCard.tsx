import { useDraggable } from '@dnd-kit/core'
import { format, parseISO } from 'date-fns'
import { Link2, Lock } from 'lucide-react'
import { STATUSES } from '@/lib/types'
import { isBlocked } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'

export const today = () => format(new Date(), 'yyyy-MM-dd')
export const fmt = (iso: string) => format(new Date(iso), 'MMM d HH:mm')

export function StatusChip({ status }: { status: Task['status'] }) {
  const s = STATUSES.find((x) => x.id === status)!
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={cn('size-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  )
}

export function DueStamp({ task }: { task: Task }) {
  if (!task.due) return null
  const overdue = task.status !== 'done' && task.due < today()
  return (
    <span className={cn('font-mono text-xs', overdue ? 'text-destructive' : 'text-muted-foreground')}>
      {format(parseISO(task.due), 'MMM d')}
    </span>
  )
}

export function TaskCard({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const all = useStore((s) => s.tasks)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id })
  const blocked = isBlocked(task, all)
  const meta = [task.project, task.env].filter(Boolean)
  const stamp = task.status === 'done' && task.finishedAt ? `Finished ${fmt(task.finishedAt)}` : task.status === 'inprogress' && task.startedAt ? `Started ${fmt(task.startedAt)}` : ''
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(task)}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={cn(
        'cursor-grab touch-none rounded-lg border border-border/60 bg-card-raised px-3 py-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_14px_-6px_rgb(0_0_0/0.16)] transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-[0_2px_4px_rgb(0_0_0/0.08),0_14px_24px_-8px_rgb(0_0_0/0.24)]',
        'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
        isDragging && 'relative z-50 cursor-grabbing shadow-xl',
        task.status === 'done' && 'text-muted-foreground',
      )}
    >
      <div className={cn('font-medium', task.status === 'done' && 'line-through')}>{task.title}</div>
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <StatusChip status={task.status} />
        <DueStamp task={task} />
        {blocked && <Lock className="size-3.5" aria-label="Blocked by an open dependency" />}
        {task.links.length > 0 && <Link2 className="size-3.5" aria-label={`${task.links.length} links`} />}
        <span className="ml-auto truncate">{[...meta, ...task.tags.map((t) => `#${t}`)].join(' · ')}</span>
      </div>
      {stamp && <div className="mt-1.5 font-mono text-xs text-muted-foreground">{stamp}</div>}
    </div>
  )
}
