import { addDays, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Copy, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import writeExcelFile from 'write-excel-file/browser'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { fdRange } from '@/lib/utils'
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
  const range = `${format(parseISO(w.start), 'EEE, d MMM yyyy')} – ${format(parseISO(w.end), 'EEE, d MMM yyyy')}`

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
        <Section><div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Previous week" onClick={() => step(-1)}><ChevronLeft /></Button>
          <span className="min-w-0 flex-1 whitespace-nowrap text-center text-sm sm:flex-none" aria-live="polite"><span className="max-sm:hidden">{range}</span><span className="sm:hidden">{fdRange(w.start, w.end)}</span></span>
          <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label="Next week" onClick={() => step(1)}><ChevronRight /></Button>
          <Button variant="outline" className="h-9 rounded-xl sm:ml-auto max-sm:size-9 max-sm:gap-0 max-sm:px-0" aria-label="Copy Markdown" title="Copy Markdown" onClick={() => navigator.clipboard.writeText(toMarkdown(w))}><Copy /><span className="max-sm:sr-only">Copy Markdown</span></Button>
          <Button variant="outline" className="h-9 rounded-xl max-sm:size-9 max-sm:gap-0 max-sm:px-0" aria-label="Excel" title="Excel" onClick={excel}><Download /><span className="max-sm:sr-only">Excel</span></Button>
        </div></Section>
        <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-3 overflow-y-auto pr-2 text-sm" data-testid="weekly">
          {(Object.keys(TITLES) as (keyof typeof TITLES)[]).map((k) => (
            <Section key={k} title={TITLES[k]} count={w[k].length}>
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
            </Section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
