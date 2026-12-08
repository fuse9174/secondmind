import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { addMonths, addWeeks, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Rocket } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { monthWeeks, shiftTask, taskRange, weekOf, weekSegments, type Seg } from '@/lib/calendar'
import { useT } from '@/lib/i18n'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { lightCard, StatusChip, today, useProjectCard } from './TaskCard'

type Mode = 'month' | 'week'
const MONTH_ROWS = 3 // bars shown per week in the month grid; the rest become "+N"
const HEAD = '1.75rem', ROW = '1.5rem'

function Cell({ day, dim, selected, onSelect }: { day: string; dim: boolean; selected: boolean; onSelect: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: day })
  return <button ref={setNodeRef} type="button" aria-label={day} onClick={onSelect} className={cn('border-l first:border-l-0 transition-colors hover:bg-hover/60 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', dim && 'bg-secondary/40', selected && 'bg-secondary', isOver && 'bg-primary/10')} />
}

function Bar({ s, days, row, onOpen }: { s: Seg; days: string[]; row: number; onOpen: (t: Task) => void }) {
  const pc = useProjectCard(s.task.project)
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({ id: `${s.task.id}|${days[0]}`, data: { task: s.task, days, col: s.col, span: s.span } })
  const done = s.task.status === 'done'
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} role="button" onClick={() => onOpen(s.task)} title={s.task.title} style={{ ...pc.style, gridColumn: `${s.col + 1} / span ${s.span}`, gridRow: row + 2, transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={cn('pointer-events-auto mx-0.5 flex min-w-0 cursor-grab touch-none items-center truncate border px-1.5 text-xs select-none hover:shadow-[var(--shadow-float)]', pc.className || 'bg-secondary', pc.className && lightCard, s.left ? 'rounded-l-none border-l-0' : 'rounded-l-md', s.right ? 'rounded-r-none border-r-0' : 'rounded-r-md', done && 'opacity-60', isDragging && 'z-30 cursor-grabbing shadow-[var(--shadow-float-lg)]')}>
      <span className={cn('truncate', done && 'line-through')}>{s.task.title}</span>
    </div>
  )
}

function WeekRow({ days, tasks, anchor, max, selected, onSelect, onOpen, deploys }: { days: string[]; tasks: Task[]; anchor: Date | null; max: number; selected: string; onSelect: (d: string) => void; onOpen: (t: Task) => void; deploys: Map<string, string[]> }) {
  const segs = useMemo(() => weekSegments(tasks, days), [tasks, days])
  const rows = segs.reduce((n, s) => Math.max(n, s.row + 1), 0)
  const shown = Math.min(rows, max)
  const more = days.map((_, c) => segs.filter((s) => s.row >= max && s.col <= c && c < s.col + s.span).length)
  const now = today()
  return (
    <div className="relative border-b last:border-b-0" style={{ minHeight: `calc(${HEAD} + ${anchor ? MONTH_ROWS + 1 : Math.max(shown, 8)} * ${ROW} + 0.5rem)` }}>
      <div className="absolute inset-0 grid grid-cols-7">
        {days.map((d) => <Cell key={d} day={d} dim={!!anchor && d.slice(0, 7) !== format(anchor, 'yyyy-MM')} selected={d === selected} onSelect={() => onSelect(d)} />)}
      </div>
      <div className="pointer-events-none relative grid grid-cols-7 content-start gap-y-0.5" style={{ gridTemplateRows: `${HEAD} repeat(${anchor ? MONTH_ROWS + 1 : Math.max(shown, 1)}, ${ROW})` }}>
        {days.map((d, c) => (
          <div key={d} style={{ gridColumn: c + 1, gridRow: 1 }} className="flex items-center justify-between px-2 text-xs">
            <span className={cn('grid h-5 min-w-5 place-items-center rounded-full font-mono', d === now ? 'bg-primary text-primary-foreground' : anchor && d.slice(0, 7) !== format(anchor, 'yyyy-MM') ? 'text-muted-foreground/60' : 'text-muted-foreground')}>{+d.slice(8)}</span>
            {deploys.get(d) && <span className="pointer-events-auto text-primary" title={deploys.get(d)!.join(', ')}><Rocket className="size-3.5" aria-label={deploys.get(d)!.join(', ')} /></span>}
          </div>
        ))}
        {segs.filter((s) => s.row < max).map((s) => <Bar key={s.task.id + days[0]} s={s} days={days} row={s.row} onOpen={onOpen} />)}
        {days.map((d, c) => more[c] > 0 && (
          <button key={d} type="button" onClick={() => onSelect(d)} style={{ gridColumn: c + 1, gridRow: max + 2 }} className="pointer-events-auto mx-0.5 truncate rounded-md px-1.5 text-left text-xs text-muted-foreground hover:bg-hover hover:text-foreground">+{more[c]}</button>
        ))}
      </div>
    </div>
  )
}

/** Month or week grid: tasks as bars from planned start to due, coloured by project; drag a bar to move it. */
export function CalendarPage({ onOpen, onCreate }: { onOpen: (t: Task) => void; onCreate: (day: string) => void }) {
  const t = useT()
  const tasks = useVisible()
  const releases = useStore((s) => s.releases)
  const patchMany = useStore((s) => s.patchMany)
  const [mode, setMode] = useState<Mode>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  const [selected, setSelected] = useState(today())
  const grab = useRef('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const weeks = useMemo(() => (mode === 'month' ? monthWeeks(anchor) : [weekOf(anchor)]), [mode, anchor])
  const deploys = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const [name, r] of Object.entries(releases)) if (r.deployDate) m.set(r.deployDate, [...(m.get(r.deployDate) ?? []), name])
    return m
  }, [releases])
  const step = (n: number) => setAnchor((a) => (mode === 'month' ? addMonths(a, n) : addWeeks(a, n)))
  const title = mode === 'month' ? format(anchor, 'MMMM yyyy') : `${format(parseISO(weeks[0][0]), 'd MMM')} – ${format(parseISO(weeks[0][6]), 'd MMM yyyy')}`
  const onDay = tasks.filter((x) => { const r = taskRange(x); return r && r.start <= selected && selected <= r.end })

  const start = (e: DragStartEvent) => {
    const d = e.active.data.current as { days: string[]; col: number; span: number }, r = e.active.rect.current.initial
    const x = (e.activatorEvent as PointerEvent).clientX
    const at = r ? Math.min(d.span - 1, Math.max(0, Math.floor((x - r.left) / (r.width / d.span)))) : 0
    grab.current = d.days[d.col + at] // the day the bar was held on, so the drop day is where that spot lands
  }
  const end = (e: DragEndEvent) => {
    const task = (e.active.data.current as { task: Task }).task
    if (!e.over) return
    const delta = differenceInCalendarDays(parseISO(String(e.over.id)), parseISO(grab.current))
    if (delta) patchMany([task.id], (x) => shiftTask(x, delta), `Moved ${delta > 0 ? '+' : ''}${delta} ${Math.abs(delta) === 1 ? 'day' : 'days'}`)
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 min-w-40 text-xl">{title}</h2>
        <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label={t('Previous')} onClick={() => step(-1)}><ChevronLeft /></Button>
        <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label={t('Next')} onClick={() => step(1)}><ChevronRight /></Button>
        <Button variant="outline" className="h-9 rounded-xl" onClick={() => { setAnchor(new Date()); setSelected(today()) }}>{t('Today')}</Button>
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="ml-auto">
          <TabsList><TabsTrigger value="month">{t('Month')}</TabsTrigger><TabsTrigger value="week">{t('Week')}</TabsTrigger></TabsList>
        </Tabs>
      </div>
      <div className="float overflow-x-auto rounded-2xl border border-section bg-card">
        <div className="min-w-[44rem]">
          <div className="grid grid-cols-7 border-b text-xs text-muted-foreground">
            {weeks[0].map((d) => <div key={d} className="px-2 py-2">{format(parseISO(d), 'EEE')}</div>)}
          </div>
          <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={start} onDragEnd={end}>
            {weeks.map((days) => <WeekRow key={days[0]} days={days} tasks={tasks} anchor={mode === 'month' ? anchor : null} max={mode === 'month' ? MONTH_ROWS : 99} selected={selected} onSelect={setSelected} onOpen={onOpen} deploys={deploys} />)}
          </DndContext>
        </div>
      </div>
      <section aria-label={t('Selected day')} className="float rounded-2xl border border-section bg-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="mr-auto text-sm font-medium">{format(parseISO(selected), 'EEEE, d MMMM yyyy')}</h3>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => onCreate(selected)}><Plus />{t('Add task')}</Button>
        </div>
        {(deploys.get(selected) ?? []).map((n) => <p key={n} className="mb-1 flex items-center gap-2 text-sm"><Rocket className="size-4 text-primary" />{t('Deploy')} {n}</p>)}
        {onDay.length === 0 ? <p className="text-sm text-muted-foreground">{t('Nothing planned on this day')}</p> : (
          <ul>
            {onDay.map((x) => (
              <li key={x.id}>
                <button onClick={() => onOpen(x)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover-row sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
                  <span className={cn('truncate', x.status === 'done' && 'text-muted-foreground line-through')}>{x.title}</span>
                  <span className="hidden truncate text-xs text-muted-foreground sm:block">{x.project}</span>
                  <StatusChip status={x.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
