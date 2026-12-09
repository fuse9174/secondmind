import { Check, ChevronsUpDown, Pin } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { coarse } from '@/lib/focus'
import { useT } from '@/lib/i18n'
import { Input } from './input'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

const row = 'flex h-8 items-center gap-2 truncate rounded-md px-2 text-left text-sm hover:bg-hover'

/** Search box, the existing values first, and whatever you typed as a new one. Used inside popovers. */
export function OptionList({ options, value, onPick, onClear, className, pinned = [] }: { options: string[]; value: string; onPick: (v: string) => void; onClear?: () => void; className?: string; pinned?: string[] }) {
  const t = useT()
  const [q, setQ] = useState('')
  const hits = options.filter((o) => o.toLowerCase().includes(q.toLowerCase())).slice(0, Math.max(6, pinned.length))
  const fresh = q.trim() && !options.some((o) => o.toLowerCase() === q.trim().toLowerCase())
  return (
    <form className={cn('grid w-52 gap-1', className)} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); /* portaled forms still bubble to the dialog's form */ const v = fresh ? q.trim() : hits[0]; if (v) onPick(v) }}>
      <Input autoFocus={!coarse()} className="h-8" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Search')} />
      {hits.map((o) => <button key={o} type="button" onClick={() => onPick(o)} className={cn(row, o === value && 'bg-secondary')}>{o}{pinned.includes(o) && <Pin className="ml-auto size-3 shrink-0 text-muted-foreground" />}</button>)}
      {fresh && <button type="submit" className={row}>{t('Use')} “{q.trim()}”</button>}
      {value && onClear && <button type="button" onClick={onClear} className={cn(row, 'text-muted-foreground')}>{t('Clear')}</button>}
    </form>
  )
}

/** A form field that picks from known values or takes a new one; replaces the browser's unstyled datalist. */
export function Combobox({ value, options, onChange, placeholder, id, label, className, pinned }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string; id?: string; label?: string; className?: string; pinned?: string[] }) {
  const [open, setOpen] = useState(false)
  const set = (v: string) => { onChange(v); setOpen(false) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" id={id} aria-label={label} className={cn('flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-card-raised px-3 text-left text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/10 md:text-sm', className)}>
          <span className={cn('truncate', !value && 'text-muted-foreground')}>{value || placeholder}</span>
          {value ? <Check className="size-4 shrink-0 text-muted-foreground" /> : <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2"><OptionList options={options} value={value} onPick={set} onClear={() => set('')} className="w-60" pinned={pinned} /></PopoverContent>
    </Popover>
  )
}
