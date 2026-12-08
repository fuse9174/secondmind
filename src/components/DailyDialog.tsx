import { addDays, format, parseISO } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { useState } from 'react'
import { Swap } from '@/components/ui/swap'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Section } from '@/components/ui/section'
import { dailySummary, dailyText } from '@/lib/daily'
import { useStore } from '@/store'
import { Count } from './Count'
import { today } from './TaskCard'

export const yesterday = () => format(addDays(parseISO(today()), -1), 'yyyy-MM-dd')
export const dayHeading = (day: string) => {
  const rel = day === yesterday() ? 'Yesterday' : day === today() ? 'Today' : ''
  const label = format(parseISO(day), 'EEE, d MMM yyyy')
  return rel ? `${rel} (${label})` : label
}

/** What changed on one day, in words you can paste into a stand-up message. */
export function DailyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useStore((s) => s.tasks)
  const [day, setDay] = useState(yesterday)
  const [copied, setCopied] = useState(false)
  const journal = useStore((s) => s.journal)
  const d = dailySummary(tasks, day, journal[day])
  const text = dailyText(d, dayHeading(day))
  const step = (n: number) => { setDay(format(addDays(parseISO(day), n), 'yyyy-MM-dd')); setCopied(false) }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 sm:max-w-xl">
        <DialogHeader><DialogTitle>Daily summary</DialogTitle></DialogHeader>
        <Section>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Previous day" onClick={() => step(-1)}><ChevronLeft /></Button>
            <span className="w-44 text-center text-sm" aria-live="polite">{dayHeading(day)}</span>
            <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Next day" onClick={() => step(1)}><ChevronRight /></Button>
            <Button variant="outline" className="ml-auto h-9 rounded-xl" onClick={() => { navigator.clipboard.writeText(text); setCopied(true) }}>{copied ? <Check className="pop" /> : <Copy />} <Swap value={String(copied)}>{copied ? 'Copied' : 'Copy'}</Swap></Button>
          </div>
        </Section>
        <Section title="Changes" count={d.count} className="min-h-0 flex-1 overflow-y-auto">
          {d.count === 0 && !d.journal ? <p className="text-sm text-muted-foreground">Nothing changed on this day</p> : d.groups.map((g) => (
            <div key={g.project} className="text-sm">
              <h4 className="mb-1 font-medium">{g.project}<Count n={g.lines.length} /></h4>
              <ul className="grid gap-1 pl-4">{g.lines.map((l, i) => <li key={i} className="list-disc">{l}</li>)}</ul>
            </div>
          ))}
          {d.journal && <div className="text-sm"><h4 className="mb-1 font-medium">Journal</h4><p className="whitespace-pre-wrap">{d.journal}</p></div>}
        </Section>
      </DialogContent>
    </Dialog>
  )
}
