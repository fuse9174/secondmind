import { DndContext, DragOverlay, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { inRange, quadrantOf, type Range } from '@/lib/tasks'
import { QUADRANTS, STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { CardBody, TaskCard, today } from './TaskCard'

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

export function Matrix({ onOpen }: { onOpen: (t: Task) => void }) {
  const open = useVisible().filter((t) => t.status !== 'done') // done tasks leave the matrix
  const days = useStore((s) => s.settings.urgentDays)
  const patch = useStore((s) => s.patch)
  const now = today()
  const lane = (id: string, title: string, tasks: Task[], extra: Partial<Lane> = {}): Lane => ({ id, title, tasks, ...extra })
  const drop = (id: string, l: string) => {
    const q = QUADRANTS.find((x) => x.id === l)
    patch(id, q ? { priority: q.priority, urgent: q.urgent } : { priority: '', urgent: null })
  }
  return (
    <Dnd tasks={open} onDrop={drop}>
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_18rem]">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {QUADRANTS.map((q) => (
            <LaneBox key={q.id} onOpen={onOpen} className="h-80" lane={lane(q.id, q.label, open.filter((t) => quadrantOf(t, days, now) === q.id), { hint: q.hint, dot: q.dot, bg: q.bg })} />
          ))}
        </div>
        <LaneBox onOpen={onOpen} className="h-80 lg:h-[41rem]" lane={lane('none', 'Backlog', open.filter((t) => !t.priority))} />
      </div>
    </Dnd>
  )
}

const RANGES: { id: Range; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'week', label: 'This week' },
  { id: 'biweekly', label: 'Biweekly' },
  { id: 'month', label: 'This month' },
]

export function Board({ onOpen }: { onOpen: (t: Task) => void }) {
  const [range, setRange] = useState<Range>('week')
  const setStatus = useStore((s) => s.setStatus)
  const now = today()
  const tasks = useVisible().filter((t) => inRange(t, range, now))
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-medium">Status board</h2>
        <Tabs value={range} onValueChange={(v) => transition(() => setRange(v as Range))}>
          <TabsList>{RANGES.map((r) => <TabsTrigger key={r.id} value={r.id}>{r.label}</TabsTrigger>)}</TabsList>
        </Tabs>
      </div>
      <Dnd tasks={tasks} onDrop={(id, l) => setStatus(id, l as Task['status'])}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((s) => (
            <LaneBox key={s.id} onOpen={onOpen} className="h-[26rem]" lane={{ id: s.id, title: s.label, dot: s.dot, tasks: tasks.filter((t) => t.status === s.id) }} />
          ))}
        </div>
      </Dnd>
    </section>
  )
}
