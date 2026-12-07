import { useDraggable } from '@dnd-kit/core'
import { format, parseISO } from 'date-fns'
import { Link2, Lock } from 'lucide-react'
import { STATUSES } from '@/lib/types'
import { checklistProgress, isBlocked, isStale, waitingDays } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'

export const today = () => format(new Date(), 'yyyy-MM-dd')
export const fmt = (iso: string) => format(new Date(iso), 'MMM d HH:mm')

export function StatusChip({ status }: { status: Task['status'] }) {
  const s = STATUSES.find((x) => x.id === status)!
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
      <span className={cn('size-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  )
}

export function DueStamp({ task }: { task: Task }) {
  if (!task.due) return null
  const overdue = task.status !== 'done' && task.due < today()
  return (
    <span className={cn('whitespace-nowrap font-mono text-xs', overdue ? 'text-destructive' : 'text-muted-foreground')}>
      {format(parseISO(task.due), 'MMM d')}
    </span>
  )
}

export function TagChip({ tag }: { tag: string }) {
  return <span className="rounded-md border bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground">#{tag}</span>
}

/** Dark mode cards are near-white; .on-light re-scopes the text and border tokens for them. */
export const lightCard = 'dark:bg-[#e9e2d0] dark:text-[#1c1c1e] dark:on-light'

export function CardBody({ task, className, ...rest }: { task: Task } & React.ComponentProps<'div'>) {
  const all = useStore((s) => s.tasks)
  const staleDays = useStore((s) => s.settings.staleDays)
  const { done, total } = checklistProgress(task)
  const stale = isStale(task, staleDays, today())
  const blocked = isBlocked(task, all)
  const meta = [task.project, task.env, ...task.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')
  const stamp =
    task.status === 'done' && task.finishedAt ? `Finished ${fmt(task.finishedAt)}`
    : task.status === 'waiting' && task.waitingAt ? `Waiting since ${fmt(task.waitingAt)}`
    : task.status === 'inprogress' && task.startedAt ? `Started ${fmt(task.startedAt)}` : ''
  return (
    <div
      {...rest}
      className={cn(
        'rounded-lg border border-border/60 bg-card-raised px-3 py-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_14px_-6px_rgb(0_0_0/0.16)] transition-[box-shadow,border-color,opacity] hover:border-foreground/20 hover:shadow-[0_2px_4px_rgb(0_0_0/0.08),0_14px_24px_-8px_rgb(0_0_0/0.24)]',
        lightCard,
        task.status === 'done' && 'text-muted-foreground',
        className,
      )}
    >
      <div className={cn('line-clamp-2 font-medium', task.status === 'done' && 'line-through')}>{task.title}</div>
      <div className="mt-2 grid grid-cols-[6.5rem_3.25rem_1fr] items-center text-xs text-muted-foreground">
        <StatusChip status={task.status} />
        <DueStamp task={task} />
        <span className="flex min-w-0 items-center justify-end gap-1.5">
          {blocked && <Lock className="size-3.5 shrink-0" aria-label="Blocked by an open dependency" />}
          {task.links.length > 0 && <Link2 className="size-3.5 shrink-0" aria-label={`${task.links.length} links`} />}
          <span className="truncate">{meta}</span>
        </span>
      </div>
      {(stamp || total > 0 || stale) && (
        <div className="mt-1.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
          {stamp && <span className="min-w-0 truncate">{stamp}</span>}
          {stale && <span className="shrink-0 rounded-md bg-[var(--q3-dot)]/20 px-1.5 py-0.5 text-foreground">Waiting {waitingDays(task, today())}d</span>}
          {total > 0 && <span className="ml-auto shrink-0">{done}/{total}</span>}
        </div>
      )}
    </div>
  )
}

export function TaskCard({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })
  return (
    <CardBody
      task={task} ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(task)}
      className={cn('shrink-0 cursor-grab touch-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', isDragging && 'opacity-40')}
    />
  )
}
