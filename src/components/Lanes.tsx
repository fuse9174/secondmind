import { DndContext, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { QUADRANTS, STATUSES, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { TaskCard } from './TaskCard'

type Lane = { id: string; title: string; hint?: string; dot?: string; bg?: string; tasks: Task[] }

function LaneBox({ lane, onOpen, className }: { lane: Lane; onOpen: (t: Task) => void; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: lane.id })
  return (
    <section
      ref={setNodeRef}
      className={cn('flex min-h-40 flex-col rounded-xl border p-3 transition-colors', lane.bg ?? 'bg-secondary/50', isOver && 'border-foreground/40', className)}
    >
      <header className="mb-3 flex items-center gap-2 px-1 text-sm">
        {lane.dot && <span className={cn('size-2 rounded-full', lane.dot)} />}
        <h2 className="font-medium">{lane.title}</h2>
        {lane.hint && <span className="text-muted-foreground">{lane.hint}</span>}
        <span className="ml-auto font-mono text-xs text-muted-foreground">{lane.tasks.length}</span>
      </header>
      <div className="flex flex-1 flex-col gap-2">
        {lane.tasks.map((t) => (
          <TaskCard key={t.id} task={t} onOpen={onOpen} />
        ))}
        {lane.tasks.length === 0 && <p className="m-auto text-xs text-muted-foreground">Drop tasks here</p>}
      </div>
    </section>
  )
}

function Dnd({ children, onDrop }: { children: React.ReactNode; onDrop: (id: string, lane: string) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const end = (e: DragEndEvent) => e.over && onDrop(String(e.active.id), String(e.over.id))
  return (
    <DndContext sensors={sensors} onDragEnd={end}>
      {children}
    </DndContext>
  )
}

export function Matrix({ onOpen }: { onOpen: (t: Task) => void }) {
  const tasks = useVisible()
  const patch = useStore((s) => s.patch)
  const lane = (id: string, title: string, q: string | null, extra: Partial<Lane> = {}): Lane => ({
    id, title, tasks: tasks.filter((t) => t.quadrant === q), ...extra,
  })
  return (
    <Dnd onDrop={(id, l) => patch(id, { quadrant: l === 'none' ? null : (l as Task['quadrant']) })}>
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_18rem]">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {QUADRANTS.map((q) => (
            <LaneBox key={q.id} onOpen={onOpen} lane={lane(q.id, q.label, q.id, { hint: q.hint, dot: q.dot, bg: q.bg })} />
          ))}
        </div>
        <LaneBox onOpen={onOpen} lane={lane('none', 'Backlog', null)} />
      </div>
    </Dnd>
  )
}

export function Board({ onOpen }: { onOpen: (t: Task) => void }) {
  const tasks = useVisible()
  const patch = useStore((s) => s.patch)
  return (
    <Dnd onDrop={(id, l) => patch(id, { status: l as Task['status'] })}>
      <div className="grid gap-4 md:grid-cols-3">
        {STATUSES.map((s) => (
          <LaneBox key={s.id} onOpen={onOpen} className="min-h-60" lane={{ id: s.id, title: s.label, dot: s.dot, tasks: tasks.filter((t) => t.status === s.id) }} />
        ))}
      </div>
    </Dnd>
  )
}
