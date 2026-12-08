import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CalendarDays, GripVertical, LayoutDashboard, Plus, RotateCcw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Hint } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DEFAULT_DASH, SPAN, WIDGETS, type WidgetId } from '@/lib/dashboard'
import { useT } from '@/lib/i18n'
import { computeStats, weeklyFlow } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { CalendarView } from './CalendarView'
import { DrillDialog, type Drill } from './dashboard/DrillDialog'
import { Widget, type Ctx } from './dashboard/Widgets'
import { today as getToday } from './TaskCard'

const FRACTION: Record<number, string> = { 3: '1/4', 4: '1/3', 6: '1/2', 8: '2/3', 12: '1' }

function Item({ id, size, sizes, onSize, onRemove, children }: { id: WidgetId; size: number; sizes: number[]; onSize: (n: number) => void; onRemove: () => void; children: React.ReactNode }) {
  const t = useT()
  const { attributes, listeners, setNodeRef, transform, transition: tr, isDragging } = useSortable({ id })
  const name = t(WIDGETS[id].name)
  return (
    <div ref={setNodeRef} style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition: tr }}
      className={cn('flex flex-col gap-1.5 rounded-2xl outline-2 outline-dashed outline-offset-2 outline-section', SPAN[size], isDragging && 'z-10 opacity-70')}>
      <div className="flex items-center gap-0.5 self-end rounded-lg border bg-popover p-0.5 shadow-sm">
        <button {...attributes} {...listeners} aria-label={t('Move {name}', { name })} className="grid size-7 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-hover active:cursor-grabbing"><GripVertical className="size-4" /></button>
        {sizes.length > 1 && sizes.slice().sort((a, b) => a - b).map((n) => (
          <button key={n} aria-pressed={n === size} aria-label={t('{name} width {w}', { name, w: FRACTION[n] })} onClick={() => onSize(n)}
            className={cn('h-7 min-w-7 rounded-md px-1.5 font-mono text-xs text-muted-foreground hover:bg-hover', n === size && 'bg-foreground text-background hover:bg-foreground')}>{FRACTION[n]}</button>
        ))}
        <button aria-label={t('Remove {name}', { name })} onClick={onRemove} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-destructive"><X className="size-4" /></button>
      </div>
      <div className="pointer-events-none min-h-0 flex-1 select-none" aria-hidden={false}>{children}</div>
    </div>
  )
}

export function Overview({ go, onOpen }: { go: Ctx['go']; onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const days = useStore((x) => x.settings.urgentDays)
  const staleDays = useStore((x) => x.settings.staleDays)
  const dash = useStore((x) => x.dash)
  const setDash = useStore((x) => x.setDash)
  const today = getToday()
  const [edit, setEdit] = useState(false)
  const [drill, setDrill] = useState<Drill>(null)
  const s = useMemo(() => computeStats(tasks, today, days, staleDays), [tasks, today, days, staleDays])
  const flow = useMemo(() => weeklyFlow(tasks, today, dash.chart.weeks), [tasks, today, dash.chart.weeks])
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const ctx: Ctx = { s, flow, today, days, staleDays, dash, setDash, go, show: (title, parts, hint) => setDrill({ title, parts, hint }) }
  const hidden = (Object.keys(WIDGETS) as WidgetId[]).filter((id) => !dash.items.some((i) => i.id === id))
  const end = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = dash.items.findIndex((i) => i.id === e.active.id), to = dash.items.findIndex((i) => i.id === e.over!.id)
    setDash({ items: arrayMove(dash.items, from, to) })
  }
  const setSize = (id: WidgetId, size: number) => setDash({ items: dash.items.map((i) => (i.id === id ? { ...i, size } : i)) })
  return (
    <div className="grid gap-8">
      <section id="calendar" className="scroll-mt-6">
        <div className="mb-3 flex items-center gap-1">
          <h2 className="text-base font-medium">{t('Calendar and upcoming')}</h2>
          <Hint text={t('Open Calendar')}><Button variant="ghost" size="icon-sm" className="rounded-full text-muted-foreground max-lg:hidden" aria-label={t('Open Calendar')} onClick={() => go('Calendar')}><CalendarDays /></Button></Hint>
        </div>
        <CalendarView onOpen={onOpen} />
      </section>

      <section aria-label={t('Dashboard')}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-medium">{t('Dashboard')}</h2>
          {edit && (
            <>
              <Popover>
                <PopoverTrigger asChild><Button variant="outline" className="h-9 rounded-xl" disabled={!hidden.length}><Plus /> {t('Add widget')}</Button></PopoverTrigger>
                <PopoverContent align="end" className="grid w-60 gap-1 p-2">
                  {hidden.map((id) => (
                    <button key={id} onClick={() => setDash({ items: [...dash.items, { id, size: WIDGETS[id].sizes[0] }] })} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-hover">{t(WIDGETS[id].name)}</button>
                  ))}
                </PopoverContent>
              </Popover>
              <Button variant="outline" className="h-9 rounded-xl" onClick={() => setDash({ items: DEFAULT_DASH.items, chart: DEFAULT_DASH.chart })}><RotateCcw /> {t('Reset layout')}</Button>
            </>
          )}
          <Button className={cn('h-9 rounded-xl', edit ? 'bg-foreground text-background hover:bg-foreground/90' : '')} variant={edit ? 'default' : 'outline'} aria-pressed={edit} onClick={() => transition(() => setEdit(!edit))}>
            <LayoutDashboard /> {edit ? t('Done') : t('Customize')}
          </Button>
        </div>
        {dash.items.length === 0 && <p className="float panel rounded-2xl border border-section p-10 text-center text-sm text-muted-foreground">{t('The dashboard is empty. Choose Customize, then Add widget.')}</p>}
        {edit ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
            <SortableContext items={dash.items.map((i) => i.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-12 gap-4">
                {dash.items.map((i) => (
                  <Item key={i.id} id={i.id} size={i.size} sizes={WIDGETS[i.id].sizes} onSize={(n) => setSize(i.id, n)} onRemove={() => setDash({ items: dash.items.filter((x) => x.id !== i.id) })}>
                    <Widget id={i.id} c={ctx} />
                  </Item>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className="grid grid-cols-12 items-stretch gap-4">
            {dash.items.map((i, k) => <div key={i.id} style={{ '--i': k } as React.CSSProperties} className={cn('rise', SPAN[i.size])}><Widget id={i.id} c={ctx} /></div>)}
          </div>
        )}
      </section>
      <DrillDialog drill={drill} onClose={() => setDrill(null)} onOpen={onOpen} />
    </div>
  )
}
