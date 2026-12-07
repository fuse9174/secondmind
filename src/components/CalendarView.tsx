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
      <h3 className="mb-1 px-1 text-sm font-medium">{title} <span className="font-mono text-xs text-muted-foreground">{tasks.length}</span></h3>
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            <button onClick={() => onOpen(t)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-secondary">
              <span className="flex-1 truncate">{t.title}</span>
              <StatusChip status={t.status} />
              <span className="hidden truncate text-xs text-muted-foreground sm:inline">{t.project}</span>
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
    <div className="grid items-stretch gap-6 md:grid-cols-[auto_1fr]">
      <Calendar
        mode="single" selected={day} onSelect={setDay} modifiers={{ due: dueDates }}
        modifiersClassNames={{ due: 'font-semibold underline decoration-primary decoration-2 underline-offset-4' }}
        className="h-fit float rounded-2xl border bg-card [--cell-size:--spacing(10)]"
      />
      {/* agenda height follows the calendar (absolute child), so it never grows or leaves a gap */}
      <div className="float relative h-80 rounded-2xl border bg-card md:h-auto">
        <div className="absolute inset-0 grid content-start gap-4 overflow-y-auto p-4">
          {day && picked !== today() && <List title={`Due ${format(day, 'EEE, MMM d')}`} tasks={onDay} onOpen={onOpen} />}
          {day && picked !== today() && onDay.length === 0 && <p className="px-1 text-sm text-muted-foreground">Nothing due on {format(day, 'MMM d')}</p>}
          <List title="Overdue" tasks={b.overdue} onOpen={onOpen} />
          <List title="Today" tasks={b.today} onOpen={onOpen} />
          <List title="Upcoming" tasks={b.upcoming} onOpen={onOpen} />
          {!b.overdue.length && !b.today.length && !b.upcoming.length && !(day && picked !== today()) && (
            <p className="m-auto pt-24 text-sm text-muted-foreground">Nothing due</p>
          )}
        </div>
      </div>
    </div>
  )
}
