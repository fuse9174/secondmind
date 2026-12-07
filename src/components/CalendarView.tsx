import { format } from 'date-fns'
import { useState } from 'react'
import { Calendar } from '@/components/ui/calendar'
import { bucketByDue } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { useVisible } from '@/store'
import { Count } from './Count'
import { DueStamp, StatusChip, today } from './TaskCard'

function List({ title, tasks, onOpen }: { title: string; tasks: Task[]; onOpen: (t: Task) => void }) {
  if (!tasks.length) return null
  return (
    <section>
      <h3 className="mb-1 px-1 text-sm font-medium">{title}<Count n={tasks.length} /></h3>
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            <button onClick={() => onOpen(t)} className="grid w-full grid-cols-[1fr_6.5rem_3.5rem] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover-row sm:grid-cols-[1fr_6.5rem_7rem_3.5rem]">
              <span className="truncate">{t.title}</span>
              <StatusChip status={t.status} />
              <span className="hidden truncate text-xs text-muted-foreground sm:block">{t.project}</span>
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
  const load = new Map<string, number>()
  tasks.filter((t) => t.due && t.status !== 'done').forEach((t) => load.set(t.due, (load.get(t.due) ?? 0) + 1))
  const level = (n: number) => (d: Date) => { const c = load.get(format(d, 'yyyy-MM-dd')) ?? 0; return n === 4 ? c >= 4 : c === n }
  const picked = day ? format(day, 'yyyy-MM-dd') : ''
  const onDay = tasks.filter((t) => t.due === picked)
  return (
    <div className="grid items-stretch gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
      <div className="grid h-fit gap-2">
      <Calendar
        mode="single" selected={day} onSelect={setDay} modifiers={{ h1: level(1), h2: level(2), h3: level(3), h4: level(4) }}
        modifiersClassNames={{ h1: 'heat heat-1', h2: 'heat heat-2', h3: 'heat heat-3', h4: 'heat heat-4' }}
        className="h-fit float rounded-2xl border border-section bg-card [--cell-size:--spacing(10)]"
      />
      <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
        Tasks due
        {['heat-1', 'heat-2', 'heat-3', 'heat-4'].map((c, i) => <span key={c} className={`heat ${c} grid size-5 place-items-center font-mono text-[11px] text-foreground ${i > 1 ? '!text-white' : ''}`}>{i < 3 ? i + 1 : '4+'}</span>)}
      </p>
      </div>
      {/* agenda height follows the calendar (absolute child), so it never grows or leaves a gap */}
      <div className="float relative h-80 rounded-2xl border border-section bg-card md:h-auto min-w-0">
        <div className="absolute inset-0 grid content-start gap-4 overflow-x-hidden overflow-y-auto p-4">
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
