import { format, parseISO } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { cn, fd, fdRange } from '@/lib/utils'

const iso = (d: Date) => format(d, 'yyyy-MM-dd')

/** One field for a from/to pair. First click sets the start (a one-day range), second click sets the other end and closes. */
export function RangeField({ start, end, onChange, label, className, compact }: { start: string; end: string; onChange: (start: string, end: string) => void; label: string; className?: string; compact?: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<string | null>(null) // first click, waiting for the second
  const click = (d: Date) => {
    const v = iso(d)
    if (pending === null) { setPending(v); onChange(v, v); return }
    onChange(...((pending <= v ? [pending, v] : [v, pending]) as [string, string]))
    setPending(null); setOpen(false)
  }
  const text = !start ? '' : compact ? fdRange(start, end) : `${fd(start)}${end && end !== start ? ` – ${fd(end)}` : ''}`
  const done = (v: string, e = v) => { onChange(v, e); setPending(null); setOpen(false) }
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setPending(null) }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} title={text || undefined}
          className={cn('inline-flex whitespace-nowrap h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card-raised px-3 text-left font-mono text-sm shadow-xs hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', !start && 'font-sans text-muted-foreground', className)}>
          <span className="truncate">{text || t('Pick dates')}</span><CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="range" selected={start ? { from: parseISO(start), to: end ? parseISO(end) : undefined } : undefined} defaultMonth={start ? parseISO(start) : undefined} onDayClick={click} />
        <div className="flex justify-between border-t p-2">
          <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => done(iso(new Date()))}>{t('Today')}</Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg" disabled={!start} onClick={() => done('', '')}>{t('Clear')}</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
