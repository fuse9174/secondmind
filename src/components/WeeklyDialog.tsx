import { addDays, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Copy, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import writeExcelFile from 'write-excel-file/browser'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toMarkdown, weekly, weekStartOf } from '@/lib/weekly'
import { useStore } from '@/store'
import { today } from './TaskCard'

const TITLES = { done: 'Done', inprogress: 'In progress', waiting: 'Waiting on', next: 'Next' } as const

export function WeeklyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tasks, settings } = useStore()
  const [start, setStart] = useState(() => weekStartOf(today()))
  const w = useMemo(() => weekly(tasks, start, today(), settings.staleDays), [tasks, start, settings.staleDays])
  const step = (n: number) => setStart(format(addDays(parseISO(start), n * 7), 'yyyy-MM-dd'))
  const range = `${format(parseISO(w.start), 'MMM d')} – ${format(parseISO(w.end), 'MMM d, yyyy')}`

  const excel = async () => {
    const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
    const data = [[bold('Section'), bold('Project'), bold('Task'), bold('Requested by'), bold('Approver'), bold('Note')]]
    for (const k of Object.keys(TITLES) as (keyof typeof TITLES)[])
      w[k].forEach((r) => data.push([TITLES[k], r.task.project, r.task.title, r.task.stakeholder, r.task.approver, r.note] as never))
    await writeExcelFile([{ sheet: 'Weekly status', data: data as never, stickyRowsCount: 1, columns: [{ width: 14 }, { width: 20 }, { width: 50 }, { width: 18 }, { width: 18 }, { width: 28 }] }]).toFile(`weekly-status-${w.start}.xlsx`)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 sm:max-w-2xl">
        <DialogHeader><DialogTitle>Weekly status</DialogTitle></DialogHeader>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Previous week" onClick={() => step(-1)}><ChevronLeft /></Button>
          <span className="w-44 text-center text-sm" aria-live="polite">{range}</span>
          <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Next week" onClick={() => step(1)}><ChevronRight /></Button>
          <Button variant="outline" className="ml-auto h-9 rounded-xl" onClick={() => navigator.clipboard.writeText(toMarkdown(w))}><Copy /> Copy Markdown</Button>
          <Button variant="outline" className="h-9 rounded-xl" onClick={excel}><Download /> Excel</Button>
        </div>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto pr-2 text-sm" data-testid="weekly">
          {(Object.keys(TITLES) as (keyof typeof TITLES)[]).map((k) => (
            <section key={k}>
              <h3 className="mb-1 font-medium">{TITLES[k]} <span className="font-mono text-xs text-muted-foreground">{w[k].length}</span></h3>
              {w[k].length === 0 ? <p className="text-muted-foreground">None</p> : (
                <ul className="grid gap-1">
                  {w[k].map((r) => (
                    <li key={r.task.id} className="flex gap-2">
                      <span className="min-w-0 flex-1 truncate">{r.task.project && <span className="text-muted-foreground">{r.task.project} · </span>}{r.task.title}</span>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">{r.note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
