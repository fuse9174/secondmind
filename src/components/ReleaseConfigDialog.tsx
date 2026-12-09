import { DateField } from './DateField'
import { RangeField } from './RangeField'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Section } from '@/components/ui/section'
import { defaultPhases } from '@/lib/releases'
import { useT } from '@/lib/i18n'
import type { ReleaseConfig } from '@/lib/types'

type PhaseT = ReleaseConfig['phases'][number]

/** One period row; only the grip starts a drag, so the name and date fields stay usable. */
function PeriodRow({ p, onSet, onRemove }: { p: PhaseT; onSet: (id: string, p: Partial<PhaseT>) => void; onRemove: () => void }) {
  const t = useT()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 max-sm:grid-cols-[auto_1fr_auto] ${isDragging ? 'relative z-10 rounded-xl bg-card-raised shadow-lg' : ''}`}>
      <button type="button" {...attributes} {...listeners} aria-label={t('Drag to reorder period')} title={t('Drag to reorder period')} className="grid size-9 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing"><GripVertical className="size-4" /></button>
      <Input className="h-9" value={p.name} placeholder={t('Name, e.g. UAT')} aria-label={t('Period name')} onChange={(e) => onSet(p.id, { name: e.target.value })} />
      <RangeField compact className="w-60 max-sm:col-start-2 max-sm:w-full" start={p.start} end={p.end} label={t('Period dates')} onChange={(start, end) => onSet(p.id, { start, end })} />
      <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={t('Remove period')} onClick={onRemove}><Trash2 className="size-4" /></Button>
    </li>
  )
}

/** Deployment date and the phases before it (code freeze, UAT, anything else you name). Saved on Save. */
export function ReleaseConfigDialog({ name, value, exists, onSave, onDelete, onClose }: { name: string; value: ReleaseConfig; exists: boolean; onSave: (c: ReleaseConfig) => void; onDelete: () => void; onClose: () => void }) {
  const t = useT()
  const [c, setC] = useState(value)
  const setPhase = (id: string, p: Partial<ReleaseConfig['phases'][number]>) => setC((x) => ({ ...x, phases: x.phases.map((ph) => (ph.id === id ? { ...ph, ...p } : ph)) }))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const reorder = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    setC((x) => ({ ...x, phases: arrayMove(x.phases, x.phases.findIndex((y) => y.id === active.id), x.phases.findIndex((y) => y.id === over.id)) }))
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('Configure {name}', { name })}</DialogTitle>
          <DialogDescription>{t('Set the deployment date and the periods before it, such as code freeze or UAT.')}</DialogDescription>
        </DialogHeader>
        <Section title={t('Deployment')}>
          <label className="flex items-center justify-between gap-3 text-sm">{t('Deployment date')}
            <DateField className="w-52" value={c.deployDate} label={t('Deployment date')} onChange={(v) => setC((x) => ({ ...x, deployDate: v }))} />
          </label>
          {c.deployDate && <Button type="button" variant="ghost" size="sm" className="justify-self-start rounded-lg" onClick={() => setC((x) => ({ ...x, phases: defaultPhases(x.deployDate) }))}>{t('Suggest dates from deployment')}</Button>}
        </Section>
        <Section title={t('Periods')} count={c.phases.length} action={<Button type="button" variant="ghost" size="sm" className="h-7 rounded-lg" onClick={() => setC((x) => ({ ...x, phases: [...x.phases, { id: crypto.randomUUID(), name: '', start: '', end: '' }] }))}><Plus />{t('Add period')}</Button>}>
          <ul className="grid gap-2">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
              <SortableContext items={c.phases.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                {c.phases.map((p) => <PeriodRow key={p.id} p={p} onSet={setPhase} onRemove={() => setC((x) => ({ ...x, phases: x.phases.filter((y) => y.id !== p.id) }))} />)}
              </SortableContext>
            </DndContext>
            {c.phases.length === 0 && <li className="text-sm text-muted-foreground">{t('No periods yet.')}</li>}
          </ul>
        </Section>
        <DialogFooter className="gap-2 sm:justify-between">
          {exists ? <Button type="button" variant="outline" className="rounded-xl text-destructive hover:text-destructive" onClick={() => confirm(t('Delete the settings of {name}? Tasks keep their release.', { name })) && onDelete()}>{t('Delete settings')}</Button> : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={onClose}>{t('Cancel')}</Button>
            <Button type="button" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => onSave({ ...c, phases: c.phases.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim() })) })}>{t('Save')}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
