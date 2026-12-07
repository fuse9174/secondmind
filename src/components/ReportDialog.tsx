import { format } from 'date-fns'
import { Download, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import writeExcelFile from 'write-excel-file/browser'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buildReport, fmtHours, reportYears, type Report } from '@/lib/report'
import { useStore } from '@/store'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const d = (iso: string) => (iso ? format(new Date(iso), 'MMM d, yyyy') : '')

async function downloadExcel(r: Report) {
  const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
  const dateCell = (iso: string, fmt: string) => (iso ? { type: Date, value: new Date(iso), format: fmt } : null)
  const summary = [
    [bold(`Completed tasks ${r.year}`)],
    ['Generated', format(new Date(), 'yyyy-MM-dd')],
    ['Total completed', r.total],
    [],
    [bold('Month'), bold('Completed')],
    ...MONTHS.map((m, i) => [m, r.byMonth[i]]),
    [],
    [bold('Project'), bold('Completed'), bold('Share')],
    ...r.groups.map((g) => [g.project, g.rows.length, `${Math.round((g.rows.length / Math.max(1, r.total)) * 100)}%`]),
  ]
  const head = ['Project', 'Task', 'Environment', 'Priority', 'Due', 'Started', 'Finished', 'Hours', 'Notes'].map(bold)
  const tasks = [
    head,
    ...r.groups.flatMap((g) => g.rows).map((x) => [
      x.project, x.title, x.env || null, x.priority || null, dateCell(x.due, 'yyyy-mm-dd'),
      dateCell(x.started, 'yyyy-mm-dd hh:mm'), dateCell(x.finished, 'yyyy-mm-dd hh:mm'),
      x.hours === null ? null : Math.round(x.hours * 10) / 10, x.notes || null,
    ]),
  ]
  await writeExcelFile([
    { sheet: 'Summary', data: summary as never, columns: [{ width: 22 }, { width: 14 }, { width: 10 }] },
    { sheet: 'Completed tasks', data: tasks as never, stickyRowsCount: 1,
      columns: [{ width: 20 }, { width: 44 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 8 }, { width: 50 }] },
  ]).toFile(`completed-tasks-${r.year}.xlsx`)
}

function Summary({ r }: { r: Report }) {
  return (
    <div className="grid gap-5 text-sm">
      <div>
        <p className="text-2xl tracking-tight">{r.total} tasks completed in {r.year}</p>
        <p className="text-xs text-muted-foreground">Generated {format(new Date(), 'MMM d, yyyy')}{r.skipped > 0 && ` · ${r.skipped} done without any date left out`}</p>
      </div>
      <table className="w-full border-collapse text-xs">
        <thead><tr>{MONTHS.map((m) => <th key={m} className="border-b px-1 py-1 text-left font-normal text-muted-foreground">{m}</th>)}</tr></thead>
        <tbody><tr>{r.byMonth.map((n, i) => <td key={i} className="px-1 py-1 font-mono">{n}</td>)}</tr></tbody>
      </table>
      {r.groups.length === 0 && <p className="text-muted-foreground">No completed tasks in {r.year}.</p>}
      {r.groups.map((g) => (
        <section key={g.project} className="break-inside-avoid">
          <h3 className="mb-1 font-medium">{g.project} <span className="font-mono text-xs text-muted-foreground">{g.rows.length}</span></h3>
          <table className="w-full table-fixed border-collapse text-xs">
            <colgroup>{['26%', '8%', '8%', '11%', '11%', '11%', '7%', '18%'].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
            <thead>
              <tr className="text-left text-muted-foreground">
                {['Task', 'Environment', 'Priority', 'Due', 'Started', 'Finished', 'Time', 'Notes'].map((h) => <th key={h} className="border-b px-1 py-1 font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {g.rows.map((x, i) => (
                <tr key={i} className="align-top">
                  <td className="border-b px-1 py-1.5">{x.title}</td>
                  <td className="border-b px-1 py-1.5">{x.env}</td>
                  <td className="border-b px-1 py-1.5">{x.priority}</td>
                  <td className="border-b px-1 py-1.5 font-mono">{x.due && d(x.due)}</td>
                  <td className="border-b px-1 py-1.5 font-mono">{d(x.started)}</td>
                  <td className="border-b px-1 py-1.5 font-mono">{d(x.finished)}</td>
                  <td className="border-b px-1 py-1.5 font-mono">{fmtHours(x.hours)}</td>
                  <td className="border-b px-1 py-1.5">{x.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  )
}

export function ReportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useStore((s) => s.tasks)
  const years = useMemo(() => reportYears(tasks), [tasks])
  const [year, setYear] = useState(new Date().getFullYear())
  const r = useMemo(() => buildReport(tasks, year), [tasks, year])
  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="px-6 pt-6 pb-3"><DialogTitle>Yearly report</DialogTitle></DialogHeader>
          <div className="flex flex-wrap items-center gap-2 border-b px-6 pb-4">
            <Select value={String(year)} onValueChange={(v) => setYear(+v)}>
              <SelectTrigger className="w-28" aria-label="Year"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" className="rounded-xl" onClick={() => window.print()}><Printer /> Print or save PDF</Button>
              <Button className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => downloadExcel(r)}><Download /> Download Excel</Button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5"><Summary r={r} /></div>
        </DialogContent>
      </Dialog>
      {open && <div id="report" className="hidden p-8 text-black"><Summary r={r} /></div>}
    </>
  )
}
