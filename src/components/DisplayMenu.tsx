import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { transition } from '@/lib/utils'
import { CARD_FIELDS, COLUMN_FIELDS, DEFAULT_DISPLAY, DEFAULT_TABLE, isActiveView } from '@/lib/views'
import { useStore } from '@/store'

/** Which fields cards and table rows show, and a place to save the page as a named view. */
export function DisplayMenu() {
  const t = useT()
  const { display, setDisplay, table, setTable, views, tasksUi, filter, saveView, updateView } = useStore()
  const [name, setName] = useState('')
  const asTable = tasksUi.tab === 'Table' || tasksUi.tab === 'Done'
  const fields = asTable ? table.order.map((c) => COLUMN_FIELDS[c]).filter((f): f is [keyof typeof display, string] => !!f) : CARD_FIELDS
  const cur = views.find((v) => v.id === tasksUi.view)
  const dirty = !!cur && !isActiveView(cur, { tasksUi, filter, display, table })
  const changed = JSON.stringify(display) !== JSON.stringify(DEFAULT_DISPLAY) || JSON.stringify(table) !== JSON.stringify(DEFAULT_TABLE)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="float h-9 rounded-xl bg-card" aria-label={t('Display')}><SlidersHorizontal />{t('Display')}{changed && <span className="size-1.5 rounded-full bg-primary" aria-hidden />}</Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-72 gap-3">
        <div className="grid gap-1">
          <p className="mb-1 text-xs text-muted-foreground">{t(asTable ? 'Table columns' : 'Fields on cards')}</p>
          {fields.map(([k, label]) => (
            <label key={k} className="flex h-8 cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox checked={display[k]} onCheckedChange={(v) => transition(() => setDisplay({ [k]: v === true }))} aria-label={t(label)} />{t(label)}
            </label>
          ))}
        </div>
        <form className="grid gap-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { saveView(name); setName('') } }}>
          <p className="text-xs text-muted-foreground">{t('A view keeps the tab, Group by, filters and these options')}</p>
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('View name')} aria-label={t('View name')} className="h-8" maxLength={40} />
            <Button type="submit" size="sm" className="h-8 rounded-lg bg-foreground text-background hover:bg-foreground/90" disabled={!name.trim()}>{t('Save')}</Button>
          </div>
          {dirty && <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => updateView(cur!.id)}>{t('Update view')} “{cur!.name}”</Button>}
          {changed && <Button type="button" variant="ghost" size="sm" className="h-8 justify-self-start rounded-lg" onClick={() => transition(() => { setDisplay(DEFAULT_DISPLAY); setTable(DEFAULT_TABLE) })}>{t('Reset display and columns')}</Button>}
        </form>
      </PopoverContent>
    </Popover>
  )
}
