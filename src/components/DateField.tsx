import { format, parseISO } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { cn, fd } from '@/lib/utils'

const iso = (d: Date) => format(d, 'yyyy-MM-dd')

/** Date picker that always shows EEE, d MMM yyyy (a native date input follows the browser locale). Value is stored as yyyy-MM-dd. */
export function DateField({ value, onChange, label, min, className, placeholder }: { value: string; onChange: (v: string) => void; label: string; min?: string; className?: string; placeholder?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const pick = (v: string) => { onChange(v); setOpen(false) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label}
          className={cn('inline-flex whitespace-nowrap h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card-raised px-3 text-left font-mono text-sm shadow-xs hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', !value && 'font-sans text-muted-foreground', className)}>
          {value ? fd(value) : placeholder ?? 'Pick a date'}<CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={value ? parseISO(value) : undefined} defaultMonth={value ? parseISO(value) : undefined} disabled={min ? { before: parseISO(min) } : undefined} onSelect={(d) => pick(d ? iso(d) : '')} />
        <div className="flex justify-between border-t p-2">
          <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => pick(iso(new Date()))}>{t('Today')}</Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg" disabled={!value} onClick={() => pick('')}>{t('Clear')}</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
