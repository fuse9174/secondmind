import { useDraggable } from '@dnd-kit/core'
import { format } from 'date-fns'
import { CircleCheck, Hourglass, Inbox, Link2, Lock, Play } from 'lucide-react'
import { STATUSES } from '@/lib/types'
import { checklistProgress, isBlocked, isStale, waitingDays } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn, fd } from '@/lib/utils'
import { useSlider } from '@/lib/useSlider'
import { m } from 'motion/react'
import { SPRING } from '@/lib/utils'
import { useStore } from '@/store'
import { useT } from '@/lib/i18n'
import { tagColor } from '@/lib/tags'

export const today = () => format(new Date(), 'yyyy-MM-dd')
export const fmt = (iso: string) => format(new Date(iso), 'EEE, d MMM yyyy, HH:mm')

const STATUS_ICON = { backlog: Inbox, inprogress: Play, waiting: Hourglass, done: CircleCheck } as const

/** All four statuses as a glass capsule, icon over label; the current one is a lens that slides between them and takes the status colour. */
export function StatusSeg({ status, onChange, className }: { status: Task['status']; onChange: (s: Task['status']) => void; className?: string }) {
  const t = useT()
  const { ref, style, ready } = useSlider<HTMLDivElement>('[aria-checked=true]')
  return (
    <div ref={ref} role="radiogroup" aria-label={t('Status')} className={cn('relative grid h-12 min-w-0 grid-cols-4 rounded-2xl border bg-card/60 p-0.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] backdrop-blur-md dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]', className)}>
      <m.span aria-hidden initial={false} animate={style} transition={ready ? SPRING : { duration: 0 }} style={{ '--c': STATUSES.find((s) => s.id === status)!.hex } as React.CSSProperties} className="st-chip pointer-events-none absolute top-0 left-0 rounded-xl border shadow-sm transition-colors duration-300" />
      {STATUSES.map((s) => {
        const on = s.id === status
        const Icon = STATUS_ICON[s.id]
        return (
          <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => !on && onChange(s.id)} style={{ '--c': s.hex } as React.CSSProperties}
            className={cn('relative z-[1] flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] leading-none sm:text-[11px] transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', on ? 'seg-on' : 'text-muted-foreground hover:bg-hover')}>
            <Icon className="size-4 shrink-0" /><span className="max-w-full truncate">{t(s.label)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function StatusChip({ status }: { status: Task['status'] }) {
  const t = useT()
  const s = STATUSES.find((x) => x.id === status)!
  return (
    <span style={{ '--c': s.hex } as React.CSSProperties} className="st-chip inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium">
      <span className="size-1.5 rounded-full" style={{ background: s.hex }} />
      {t(s.label)}
    </span>
  )
}

export function DueStamp({ task }: { task: Task }) {
  if (!task.due) return null
  const overdue = task.status !== 'done' && task.due < today()
  return (
    <span className={cn('whitespace-nowrap font-mono text-xs', overdue ? 'text-destructive' : 'text-muted-foreground')}>
      {fd(task.due)}
    </span>
  )
}

export function TagChip({ tag }: { tag: string }) {
  const { hue: _, ...style } = tagColor(tag)
  return <span style={style} className="rounded-md border px-1.5 py-0.5 text-xs">#{tag}</span>
}

/** Project name in its colour, in front of a task title; long names end in an ellipsis. */
export function ProjectBadge({ project, className }: { project: string; className?: string }) {
  const color = useStore((s) => s.projects[project]?.color)
  if (!project) return null
  return (
    <span title={project} style={{ '--c': color ?? 'var(--muted-foreground)' } as React.CSSProperties}
      className={cn('st-text inline-block max-w-[7rem] shrink-0 truncate rounded-md bg-[color-mix(in_oklab,var(--c)_20%,transparent)] px-1.5 py-0.5 align-middle text-[11px] leading-none font-medium', className)}>{project}</span>
  )
}

/** Status on cards: a dot and coloured text, no pill. Tables keep StatusChip. */
export function StatusText({ status }: { status: Task['status'] }) {
  const t = useT()
  const s = STATUSES.find((x) => x.id === status)!
  return (
    <span style={{ '--c': s.hex } as React.CSSProperties} className="st-text inline-flex w-fit items-center gap-1.5 whitespace-nowrap text-xs font-medium">
      <span className="size-1.5 rounded-full" style={{ background: s.hex }} />{t(s.label)}
    </span>
  )
}

/** Dark mode cards are near-white; .on-light re-scopes the text and border tokens for them. */
export const lightCard = 'dark:bg-[#d8d8d5] dark:text-[#1c1c1e] dark:on-light'

export function CardBody({ task, className, ...rest }: { task: Task } & React.ComponentProps<'div'>) {
  const t = useT()
  const all = useStore((s) => s.tasks)
  const staleDays = useStore((s) => s.settings.staleDays)
  const { done, total } = checklistProgress(task)
  const stale = isStale(task, staleDays, today())
  const blocked = isBlocked(task, all)
  const dp = useStore((s) => s.display)
  const meta = dp.env ? task.env : ''
  const stamp =
    task.status === 'done' && task.finishedAt ? `${t('Finished')} ${fmt(task.finishedAt)}`
    : task.status === 'waiting' && task.waitingAt ? `${t('Waiting since')} ${fmt(task.waitingAt)}`
    : task.status === 'inprogress' && task.startedAt ? `${t('Started')} ${fmt(task.startedAt)}` : ''
  return (
    <div
      {...rest}
      className={cn(
        'rounded-lg border border-border/60 bg-card-raised px-3 py-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_14px_-6px_rgb(0_0_0/0.16)] hover-lift',
        lightCard,
        task.status === 'done' && 'text-muted-foreground',
        className,
      )}
    >
      <div className={cn('line-clamp-2 font-medium', task.status === 'done' && 'line-through')}><ProjectBadge project={task.project} className="mr-1.5" />{task.title}</div>
      <div className="mt-2 flex flex-wrap items-center gap-x-0 gap-y-0.5 text-xs text-muted-foreground">
        {dp.status && <span className="w-[6.5rem] shrink-0"><StatusText status={task.status} /></span>}
        {dp.due && <span className="w-32 shrink-0"><DueStamp task={task} /></span>}
        <span className="ml-auto flex min-w-0 items-center justify-end gap-1.5">
          {blocked && <Lock className="size-3.5 shrink-0" aria-label={t('Blocked by an open dependency')} />}
          {task.links.length > 0 && <Link2 className="size-3.5 shrink-0" aria-label={t('{n} links', { n: task.links.length })} />}
        </span>
      </div>
      {(meta || (dp.tags && task.tags.length > 0)) && <div className="mt-1.5 flex flex-wrap items-center gap-1">{meta && <span className="mr-1 max-w-full truncate text-xs text-muted-foreground">{meta}</span>}{dp.tags && task.tags.slice(0, 3).map((g) => <TagChip key={g} tag={g} />)}{task.tags.length > 3 && <span className="px-1 text-xs text-muted-foreground">+{task.tags.length - 3}</span>}</div>}
      {((dp.stamp && stamp) || total > 0 || stale) && (
        <div className="mt-1.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
          {dp.stamp && stamp && <span className="min-w-0 truncate">{stamp}</span>}
          {stale && <span className="shrink-0 rounded-md bg-[var(--q3-dot)]/20 px-1.5 py-0.5 text-foreground">{t('Waiting')} {waitingDays(task, today())}{t('d')}</span>}
          {total > 0 && <span className="ml-auto shrink-0">{done}/{total}</span>}
        </div>
      )}
    </div>
  )
}

/** `glide`: name the card so it animates between columns (the caller turns it off for very long columns). */
export function TaskCard({ task, onOpen, glide = true }: { task: Task; onOpen: (t: Task) => void; glide?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })
  return (
    <CardBody
      task={task} ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(task)} style={{ viewTransitionName: glide ? `t-${task.id}` : undefined }}
      className={cn('shrink-0 cursor-grab touch-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', isDragging && 'opacity-40')}
    />
  )
}
