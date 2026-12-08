import { useDraggable } from '@dnd-kit/core'
import { format } from 'date-fns'
import { Link2, Lock } from 'lucide-react'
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
export const fmt = (iso: string) => format(new Date(iso), 'yyyy/MM/dd HH:mm')

/** All four statuses as one-click options; the current one is a tinted pill. */
export function StatusSeg({ status, onChange }: { status: Task['status']; onChange: (s: Task['status']) => void }) {
  const t = useT()
  const { ref, style, ready } = useSlider<HTMLDivElement>('[aria-checked=true]')
  return (
    <div ref={ref} role="radiogroup" aria-label={t('Status')} className="relative inline-flex flex-wrap gap-0.5 rounded-xl border p-0.5">
      {/* one tinted pill slides to the chosen status and takes its colour */}
      <m.span aria-hidden initial={false} animate={style} transition={ready ? SPRING : { duration: 0 }} style={{ '--c': STATUSES.find((s) => s.id === status)!.hex } as React.CSSProperties} className="st-chip pointer-events-none absolute top-0 left-0 rounded-lg border transition-colors duration-300" />
      {STATUSES.map((s) => {
        const on = s.id === status
        return (
          <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => !on && onChange(s.id)} style={{ '--c': s.hex } as React.CSSProperties}
            className={cn('relative z-[1] inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-3 text-sm transition-colors', on ? 'seg-on' : 'text-muted-foreground hover:bg-hover')}>
            <span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}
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

/** Cards of a configured project take its colour: a tint, plus a left stripe unless the card has its own (diagram nodes). */
export function useProjectCard(project: string, stripe = true) {
  const color = useStore((s) => s.projects[project]?.color)
  return color ? { className: stripe ? 'proj-card' : 'proj-bg', style: { '--pc': color } as React.CSSProperties } : { className: '', style: undefined }
}

/** Dark mode cards are near-white; .on-light re-scopes the text and border tokens for them. */
export const lightCard = 'dark:bg-[#d8d8d5] dark:text-[#1c1c1e] dark:on-light'

export function CardBody({ task, className, ...rest }: { task: Task } & React.ComponentProps<'div'>) {
  const t = useT()
  const pc = useProjectCard(task.project)
  const all = useStore((s) => s.tasks)
  const staleDays = useStore((s) => s.settings.staleDays)
  const { done, total } = checklistProgress(task)
  const stale = isStale(task, staleDays, today())
  const blocked = isBlocked(task, all)
  const meta = [task.project, task.env].filter(Boolean).join(' · ')
  const stamp =
    task.status === 'done' && task.finishedAt ? `${t('Finished')} ${fmt(task.finishedAt)}`
    : task.status === 'waiting' && task.waitingAt ? `${t('Waiting since')} ${fmt(task.waitingAt)}`
    : task.status === 'inprogress' && task.startedAt ? `${t('Started')} ${fmt(task.startedAt)}` : ''
  return (
    <div
      {...rest}
      style={{ ...pc.style, ...rest.style }}
      className={cn(
        'rounded-lg border border-border/60 bg-card-raised px-3 py-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_14px_-6px_rgb(0_0_0/0.16)] hover-lift',
        lightCard,
        pc.className,
        task.status === 'done' && 'text-muted-foreground',
        className,
      )}
    >
      <div className={cn('line-clamp-2 font-medium', task.status === 'done' && 'line-through')}>{task.title}</div>
      <div className="mt-2 grid grid-cols-[6.5rem_5.5rem_1fr] items-center text-xs text-muted-foreground">
        <StatusChip status={task.status} />
        <DueStamp task={task} />
        <span className="flex min-w-0 items-center justify-end gap-1.5">
          {blocked && <Lock className="size-3.5 shrink-0" aria-label={t('Blocked by an open dependency')} />}
          {task.links.length > 0 && <Link2 className="size-3.5 shrink-0" aria-label={t('{n} links', { n: task.links.length })} />}
        </span>
      </div>
      {(meta || task.tags.length > 0) && <div className="mt-1.5 flex flex-wrap items-center gap-1">{meta && <span className="mr-1 max-w-full truncate text-xs text-muted-foreground">{meta}</span>}{task.tags.slice(0, 3).map((g) => <TagChip key={g} tag={g} />)}{task.tags.length > 3 && <span className="px-1 text-xs text-muted-foreground">+{task.tags.length - 3}</span>}</div>}
      {(stamp || total > 0 || stale) && (
        <div className="mt-1.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
          {stamp && <span className="min-w-0 truncate">{stamp}</span>}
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
