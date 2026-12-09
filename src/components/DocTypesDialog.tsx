import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useT } from '@/lib/i18n'
import { PALETTE } from '@/lib/projects'
import { OTHER_TYPE, type DocTypeDef } from '@/lib/types'
import { useStore } from '@/store'

/** Add, rename, recolour, reorder or delete doc types. Other stays: docs of a deleted type fall back to it. */
export function DocTypesDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const saved = useStore((s) => s.docTypes)
  const saveDocTypes = useStore((s) => s.saveDocTypes)
  const [list, setList] = useState<DocTypeDef[]>(saved)
  const edit = (i: number, p: Partial<DocTypeDef>) => setList((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const move = (i: number, d: number) => setList((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const save = () => { saveDocTypes(list.map((x) => ({ ...x, label: x.label.trim() })).filter((x) => x.label)); onClose() }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('Doc types')}</DialogTitle>
          <DialogDescription>{t('A type says what a link is, such as a spec or meeting notes, so you can group and filter docs by it. Rename, recolour, reorder or add your own.')}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {list.map((x, i) => (
            <li key={x.id} className="flex items-center gap-1.5">
              <button type="button" aria-label={`${t('Change colour')} ${x.label}`} title={t('Change colour')} onClick={() => edit(i, { color: PALETTE[(PALETTE.indexOf(x.color) + 1) % PALETTE.length] })} className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-hover"><span className="size-3.5 rounded-full" style={{ background: x.color }} /></button>
              <Input value={x.label} onChange={(e) => edit(i, { label: e.target.value })} aria-label={t('Type name')} className="h-8" />
              <Button type="button" variant="ghost" size="icon" className="size-8" disabled={i === 0} aria-label={t('Move up')} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" disabled={i === list.length - 1} aria-label={t('Move down')} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" disabled={x.id === OTHER_TYPE} aria-label={`${t('Delete')} ${x.label}`} onClick={() => setList((l) => l.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="outline" className="rounded-xl" onClick={() => setList((l) => [...l, { id: crypto.randomUUID().slice(0, 8), label: '', color: PALETTE[l.length % PALETTE.length] }])}><Plus />{t('Add type')}</Button>
          <Button type="button" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={save}>{t('Save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
