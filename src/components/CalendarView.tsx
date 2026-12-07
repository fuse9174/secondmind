import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { Calendar } from '@/components/ui/calendar'
import { bucketByDue } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { useVisible } from '@/store'
import { DueStamp, StatusChip, today } from './TaskCard'

function List({ title, tasks, onOpen }: { title: string; tasks: Task[]; onOpen: (t: Task) => void }) {
  if (!tasks.length) return null
  return (
    <section>
      <h3 className="mb-2 text-sm font-medium">{title} <span className="font-mono text-xs text-muted-foreground">{tasks.length}</span></h3>
      <ul className="float divide-y overflow-hidden rounded-2xl border bg-card">
        {tasks.map((t) => (
          <li key={t.id}>
            <button onClick={() => onOpen(t)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-secondary">
              <span className="flex-1 truncate">{t.title}</span>
              <StatusChip status={t.status} />
              <span className="truncate text-xs text-muted-foreground">{t.project}</span>
              <DueStamp task={t} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function CalendarView({ onOpen }: { onOpen: (t: Task) => void }) {
  const tasks = useVisible()
  const [day, setDay] = useState<Date | undefined>(new Date())
  const b = bucketByDue(tasks, today())
  const dueDates = tasks.filter((t) => t.due && t.status !== 'done').map((t) => parseISO(t.due))
  const picked = day ? format(day, 'yyyy-MM-dd') : ''
  const onDay = tasks.filter((t) => t.due === picked)
  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      <Calendar
        mode="single" selected={day} onSelect={setDay} modifiers={{ due: dueDates }}
        modifiersClassNames={{ due: 'font-semibold underline decoration-primary decoration-2 underline-offset-4' }}
        className="h-fit float rounded-2xl border bg-card [--cell-size:--spacing(10)]"
      />
      <div className="grid content-start gap-5">
        {day && picked !== today() && <List title={`Due ${format(day, 'EEE, MMM d')}`} tasks={onDay} onOpen={onOpen} />}
        {day && picked !== today() && onDay.length === 0 && <p className="text-sm text-muted-foreground">Nothing due on {format(day, 'MMM d')}</p>}
        <List title="Overdue" tasks={b.overdue} onOpen={onOpen} />
        <List title="Today" tasks={b.today} onOpen={onOpen} />
        <List title="Upcoming" tasks={b.upcoming} onOpen={onOpen} />
      </div>
    </div>
  )
}
