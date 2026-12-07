import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { Lock, Maximize2, Minimize2, Plus } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Hint } from '@/components/ui/tooltip'
import { useT } from '@/lib/i18n'
import { inRange, isBlocked, quadrantOf, type Range } from '@/lib/tasks'
import { QUADRANTS, STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { CardBody, DueStamp, lightCard, StatusChip, TaskCard, today } from './TaskCard'

type Lane = { id: string; title: string; hint?: string; dot?: string; bg?: string; tasks: Task[] }

function LaneBox({ lane, onOpen, className }: { lane: Lane; onOpen: (t: Task) => void; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: lane.id })
  return (
    <section
      ref={setNodeRef}
      className={cn('float flex flex-col rounded-2xl border p-3 transition-colors', lane.bg ?? 'bg-secondary/50', isOver && 'border-foreground/40', className)}
    >
      <header className="mb-3 flex shrink-0 items-center gap-2 px-1 text-sm">
        {lane.dot && <span className={cn('size-2 rounded-full', lane.dot)} />}
        <h2 className="font-medium">{lane.title}</h2>
        {lane.hint && <span className="text-muted-foreground">{lane.hint}</span>}
        <Count n={lane.tasks.length} />
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1 pr-2">
        {lane.tasks.map((t) => (
          <TaskCard key={t.id} task={t} onOpen={onOpen} />
        ))}
        {lane.tasks.length === 0 && <p className="m-auto text-xs text-muted-foreground">Drop tasks here</p>}
      </div>
    </section>
  )
}

function Dnd({ children, tasks, onDrop }: { children: React.ReactNode; tasks: Task[]; onDrop: (id: string, lane: string) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [active, setActive] = useState<Task | null>(null)
  const start = (e: DragStartEvent) => setActive(tasks.find((t) => t.id === e.active.id) ?? null)
  const end = (e: DragEndEvent) => {
    setActive(null)
    if (e.over) onDrop(String(e.active.id), String(e.over.id))
  }
  return (
    <DndContext sensors={sensors} onDragStart={start} onDragEnd={end} onDragCancel={() => setActive(null)}>
      {children}
      {/* overlay renders above the scroll areas so a dragged card is never clipped */}
      <DragOverlay>{active && <CardBody task={active} className="cursor-grabbing shadow-xl" />}</DragOverlay>
    </DndContext>
  )
}

function MiniCard({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })
  const all = useStore((s) => s.tasks)
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(task)}
      className={cn('shrink-0 cursor-grab touch-none rounded-lg border border-border/60 bg-card-raised px-3 py-2 text-sm hover-lift focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none', lightCard, isDragging && 'opacity-40')}>
      <div className="line-clamp-2 font-medium">{task.title}</div>
      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
        <DueStamp task={task} />
        {isBlocked(task, all) && <Lock className="size-3.5 shrink-0" aria-label="Blocked by an open dependency" />}
        <span className="ml-auto min-w-0 truncate">{[task.project, task.env].filter(Boolean).join(' · ')}</span>
      </div>
    </div>
  )
}

function Quad({ q, tasks, focused, onOpen, onAdd, onFocus }: { q: (typeof QUADRANTS)[number]; tasks: Task[]; focused: boolean; onOpen: (t: Task) => void; onAdd: () => void; onFocus: () => void }) {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: q.id })
  return (
    <section ref={setNodeRef} aria-label={t(q.label)} className={cn('flex min-w-0 flex-col rounded-2xl border border-section p-3 transition-colors', q.bg, focused ? 'h-[30rem]' : 'h-72', isOver && 'border-foreground/50 bg-hover')}>
      <header className="mb-2 flex shrink-0 items-center gap-2 px-1 text-sm">
        <span className={cn('size-2.5 rounded-full', q.dot)} />
        <h2 className="font-medium">{t(q.hint)}</h2><Count n={tasks.length} />
        <Hint text={t('Add a task here')}><button onClick={onAdd} aria-label={t('Add a task to {label}', { label: t(q.label) })} className="ml-auto grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"><Plus className="size-4" /></button></Hint>
        <Hint text={focused ? t('Show all quadrants') : t('Focus on this quadrant')}><button onClick={onFocus} aria-label={focused ? t('Show all quadrants') : t('Focus on {label}', { label: t(q.label) })} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground">{focused ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</button></Hint>
      </header>
      <div className={cn('flex min-h-0 flex-1 gap-2 overflow-y-auto p-1 pr-2', focused ? 'grid content-start gap-2 sm:grid-cols-2 lg:grid-cols-3' : 'flex-col')}>
        {tasks.map((x) => <MiniCard key={x.id} task={x} onOpen={onOpen} />)}
        {tasks.length === 0 && <p className="m-auto text-xs text-muted-foreground">{t('Drop tasks here')}</p>}
      </div>
    </section>
  )
}

/** A 2 x 2 grid: columns are urgent / not urgent, rows are high / low priority. Add in place, focus one quadrant, or switch to a list. */
export function Matrix({ onOpen, onCreate }: { onOpen: (t: Task) => void; onCreate: (priority: 'high' | 'low', urgent: boolean) => void }) {
  const t = useT()
  const open = useVisible().filter((x) => x.status !== 'done') // done tasks leave the matrix
  const days = useStore((s) => s.settings.urgentDays)
  const patch = useStore((s) => s.patch)
  const now = today()
  const [view, setView] = useState<'matrix' | 'list'>('matrix')
  const [focus, setFocus] = useState<string | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && focus && !document.querySelector('[role=dialog]')) setFocus(null) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [focus])
  const of = (id: string) => open.filter((x) => quadrantOf(x, days, now) === id)
  const unsorted = open.filter((x) => !x.priority)
  const drop = (id: string, l: string) => {
    const q = QUADRANTS.find((x) => x.id === l)
    patch(id, q ? { priority: q.priority, urgent: q.urgent } : { priority: '', urgent: null })
  }
  const axis = 'text-xs text-muted-foreground'
  return (
    <Dnd tasks={open} onDrop={drop}>
      <div className="grid gap-3">
        <div className="flex items-center gap-2">
          <Tabs value={view} onValueChange={(v) => transition(() => setView(v as 'matrix' | 'list'))}>
            <TabsList><TabsTrigger value="matrix">{t('Matrix')}</TabsTrigger><TabsTrigger value="list">{t('List')}</TabsTrigger></TabsList>
          </Tabs>
          {focus && <button onClick={() => transition(() => setFocus(null))} className="h-8 rounded-lg border px-3 text-sm hover:bg-hover">{t('Show all quadrants')}</button>}
        </div>
        {view === 'matrix' ? (
          <>
            <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2">
              {!focus && <><span /><span className={cn(axis, 'px-1')}>{t('Urgent')}</span><span className={cn(axis, 'px-1')}>{t('Not urgent')}</span></>}
              {focus ? (
                <>
                  <span />
                  <div className="col-span-2 grid gap-3">
                    <Quad q={QUADRANTS.find((q) => q.id === focus)!} tasks={of(focus)} focused onOpen={onOpen} onAdd={() => { const q = QUADRANTS.find((x) => x.id === focus)!; onCreate(q.priority, q.urgent) }} onFocus={() => transition(() => setFocus(null))} />
                    <div className="grid grid-cols-3 gap-2">
                      {QUADRANTS.filter((q) => q.id !== focus).map((q) => (
                        <button key={q.id} onClick={() => transition(() => setFocus(q.id))} className="flex h-10 items-center gap-2 rounded-xl border border-section px-3 text-sm hover:bg-hover">
                          <span className={cn('size-2.5 rounded-full', q.dot)} />{t(q.hint)}<Count n={of(q.id).length} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                [['High priority', QUADRANTS.slice(0, 2)], ['Low priority', QUADRANTS.slice(2)]].map(([label, qs]) => (
                  <Fragment key={label as string}>
                    <span className={cn(axis, 'flex items-center justify-center [writing-mode:vertical-rl] rotate-180')}>{t(label as string)}</span>
                    {(qs as typeof QUADRANTS).map((q) => (
                      <Quad key={q.id} q={q} tasks={of(q.id)} focused={false} onOpen={onOpen} onAdd={() => onCreate(q.priority, q.urgent)} onFocus={() => transition(() => setFocus(q.id))} />
                    ))}
                  </Fragment>
                ))
              )}
            </div>
            <ToSort tasks={unsorted} onOpen={onOpen} />
          </>
        ) : (
          <div className="grid gap-4">
            {QUADRANTS.map((q) => (
              <section key={q.id}>
                <h3 className="mb-1 flex items-center gap-2 px-1 text-sm font-medium"><span className={cn('size-2.5 rounded-full', q.dot)} />{t(q.hint)} <span className="font-normal text-muted-foreground">· {t(q.label)}</span><Count n={of(q.id).length} /></h3>
                <ul className="rounded-xl border border-section">{of(q.id).map((x) => <ListRow key={x.id} task={x} onOpen={onOpen} />)}{of(q.id).length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">{t('Nothing here')}</li>}</ul>
              </section>
            ))}
            <section><h3 className="mb-1 px-1 text-sm font-medium">{t('To sort')}<Count n={unsorted.length} /></h3><ul className="rounded-xl border border-section">{unsorted.map((x) => <ListRow key={x.id} task={x} onOpen={onOpen} />)}{unsorted.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">{t('Nothing here')}</li>}</ul></section>
          </div>
        )}
      </div>
    </Dnd>
  )
}

function ListRow({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  return (
    <li className="border-b last:border-0">
      <button onClick={() => onOpen(task)} className="grid w-full grid-cols-[minmax(0,1fr)_6.5rem_3.5rem] items-center gap-3 px-3 py-2 text-left text-sm hover-row sm:grid-cols-[minmax(0,1fr)_6.5rem_7rem_3.5rem]">
        <span className="truncate">{task.title}</span><StatusChip status={task.status} />
        <span className="hidden truncate text-xs text-muted-foreground sm:block">{task.project}</span><DueStamp task={task} />
      </button>
    </li>
  )
}

/** Tasks without a priority wait here; drag one into a quadrant to sort it. */
function ToSort({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: 'none' })
  return (
    <section ref={setNodeRef} aria-label={t('To sort')} className={cn('rounded-2xl border border-dashed border-section p-3 transition-colors', isOver && 'border-foreground/50 bg-hover')}>
      <h2 className="mb-2 px-1 text-sm font-medium">{t('To sort')}<Count n={tasks.length} /> <span className="font-normal text-muted-foreground">· {t('Drag a task into a quadrant')}</span></h2>
      <div className="grid max-h-48 gap-2 overflow-y-auto p-1 [grid-template-columns:repeat(auto-fill,minmax(15rem,1fr))]">
        {tasks.map((x) => <MiniCard key={x.id} task={x} onOpen={onOpen} />)}
        {tasks.length === 0 && <p className="text-xs text-muted-foreground">{t('Everything is sorted')}</p>}
      </div>
    </section>
  )
}

const RANGES: { id: Range; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'week', label: 'This week' },
  { id: 'biweekly', label: 'Biweekly' },
  { id: 'month', label: 'This month' },
]

export function Board({ onOpen }: { onOpen: (t: Task) => void }) {
  const tt = useT()
  const [range, setRange] = useState<Range>('week')
  const setStatus = useStore((s) => s.setStatus)
  const now = today()
  const tasks = useVisible().filter((t) => inRange(t, range, now))
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-medium">{tt('Status board')}</h2>
        <Tabs value={range} onValueChange={(v) => transition(() => setRange(v as Range))}>
          <TabsList>{RANGES.map((r) => <TabsTrigger key={r.id} value={r.id}>{tt(r.label)}</TabsTrigger>)}</TabsList>
        </Tabs>
      </div>
      <Dnd tasks={tasks} onDrop={(id, l) => setStatus(id, l as Task['status'])}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((s) => (
            <LaneBox key={s.id} onOpen={onOpen} className="h-[26rem]" lane={{ id: s.id, title: tt(s.label), dot: s.dot, tasks: tasks.filter((t) => t.status === s.id) }} />
          ))}
        </div>
      </Dnd>
    </section>
  )
}
