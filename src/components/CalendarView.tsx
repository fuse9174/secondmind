import { format } from 'date-fns'
import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { bucketByDue } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useVisible } from '@/store'
import { Count } from './Count'
import { DueStamp, ProjectBadge, StatusText, today } from './TaskCard'
import { useT } from '@/lib/i18n'

const DOT = { Overdue: 'bg-destructive', Today: 'bg-primary dark:bg-[var(--q2-dot)]', Upcoming: 'bg-muted-foreground/50', Due: 'bg-foreground/60' } as const

/** One task: project badge and title, status, due date. */
function Row({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  return (
    <li>
      <button onClick={() => onOpen(task)} className="grid min-h-10 w-full grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover-row sm:grid-cols-[minmax(0,1fr)_6rem_8rem]">
        <span className="truncate"><ProjectBadge project={task.project} className="mr-1.5" /><span className={cn(task.status === 'done' && 'text-muted-foreground line-through')}>{task.title}</span></span>
        <span className="hidden sm:block"><StatusText status={task.status} /></span>
        <span className="text-right"><DueStamp task={task} /></span>
      </button>
    </li>
  )
}

function List({ title, kind, tasks, onOpen }: { title: string; kind: keyof typeof DOT; tasks: Task[]; onOpen: (t: Task) => void }) {
  if (!tasks.length) return null
  return (
    <section className="border-section not-first:border-t not-first:pt-3">
      <h3 className="mb-1.5 flex items-center gap-2 rounded-lg bg-secondary/70 px-2 py-1.5 text-sm font-medium text-foreground"><span className={cn('size-2 rounded-full', DOT[kind])} />{title}<Count n={tasks.length} /></h3>
      <ul>{tasks.map((x) => <Row key={x.id} task={x} onOpen={onOpen} />)}</ul>
    </section>
  )
}

export function CalendarView({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const [day, setDay] = useState<Date | undefined>(new Date())
  const b = bucketByDue(tasks, today())
  const load = new Map<string, number>()
  tasks.filter((t) => t.due && t.status !== 'done').forEach((t) => load.set(t.due, (load.get(t.due) ?? 0) + 1))
  const level = (n: number) => (d: Date) => { const c = load.get(format(d, 'yyyy-MM-dd')) ?? 0; return n === 4 ? c >= 4 : c === n }
  const picked = day ? format(day, 'yyyy-MM-dd') : ''
  const onDay = tasks.filter((t) => t.due === picked)
  const none = !b.overdue.length && !b.today.length && !b.upcoming.length && !(day && picked !== today())
  return (
    <div className="grid items-stretch gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
      <div className="float grid h-fit gap-1 panel rounded-2xl border border-section pb-3">
        <Calendar
          mode="single" selected={day} onSelect={setDay} modifiers={{ h1: level(1), h2: level(2), h3: level(3), h4: level(4) }}
          modifiersClassNames={{ h1: 'heat heat-1', h2: 'heat heat-2', h3: 'heat heat-3', h4: 'heat heat-4' }}
          className="h-fit bg-transparent [--cell-size:--spacing(10)] max-md:w-full max-md:[--cell-size:calc((100vw-3.75rem)/7)]"
        />
        <div className="flex items-center gap-2 px-4 text-xs text-muted-foreground">
          <Button variant="ghost" size="sm" className="mr-auto h-7 rounded-lg px-2" onClick={() => setDay(new Date())}>{t('Today')}</Button>
          {t('Fewer tasks')}{['heat-1', 'heat-2', 'heat-3', 'heat-4'].map((k) => <span key={k} className={cn('heat size-3', k)} />)}{t('More')}
        </div>
      </div>
      {/* agenda height follows the calendar (absolute child), so it never grows or leaves a gap */}
      <div className="float relative h-80 min-w-0 panel rounded-2xl border border-section md:h-auto">
        <div className="absolute inset-0 grid content-start gap-4 overflow-x-hidden overflow-y-auto p-3">
          {day && picked !== today() && <List title={`${t('Due')} ${format(day, 'EEE, d MMM yyyy')}`} kind="Due" tasks={onDay} onOpen={onOpen} />}
          {day && picked !== today() && onDay.length === 0 && <p className="px-2 text-sm text-muted-foreground">{t('Nothing due on {d}', { d: format(day, 'MMM d') })}</p>}
          <List title={t('Overdue')} kind="Overdue" tasks={b.overdue} onOpen={onOpen} />
          <List title={t('Today')} kind="Today" tasks={b.today} onOpen={onOpen} />
          <List title={t('Upcoming')} kind="Upcoming" tasks={b.upcoming} onOpen={onOpen} />
          {none && <p className="m-auto flex items-center gap-2 pt-24 text-sm text-muted-foreground"><CircleCheck className="size-4" />{t('Nothing due')}</p>}
        </div>
      </div>
    </div>
  )
}
