import { format } from 'date-fns'
import { Download, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import writeExcelFile from 'write-excel-file/browser'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buildKpis, buildReport, fmtHours, reportYears, type Kpis, type Report } from '@/lib/report'
import { Textarea } from '@/components/ui/textarea'
import { useStore } from '@/store'
import { Count } from './Count'

const EMPTY: Record<string, string> = {}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const REVIEW = ['Goals and outcomes', 'Collaboration', 'Learning and growth', 'Goals for next year']
const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n * 100)}%`)
const d = (iso: string) => (iso ? format(new Date(iso), 'yyyy/MM/dd') : '')

async function downloadExcel(r: Report, k: Kpis, notes: Record<string, string>) {
  const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
  const dateCell = (iso: string, fmt: string) => (iso ? { type: Date, value: new Date(iso), format: fmt } : null)
  const summary = [
    [bold(`Completed tasks ${r.year}`)],
    ['Generated', format(new Date(), 'yyyy/MM/dd')],
    ['Total completed', r.total],
    ['On-time rate', pct(k.onTimeRate)], ['Median cycle time', fmtHours(k.medianHours)], ['Average cycle time', fmtHours(k.avgHours)],
    ['High-priority share', pct(k.highShare)], ['Average per month', Math.round(k.perMonth * 10) / 10], ['Created in year', k.created],
    ['Open now', k.openNow], ['Overdue now', k.overdueNow], ['Releases shipped', k.shipped.map((x) => x.name).join(', ') || null],
    [],
    [bold('Quarter'), bold('Completed')],
    ...k.quarters.map((n, i) => [`Q${i + 1}`, n]),
    [],
    [bold('Month'), bold('Completed')],
    ...MONTHS.map((m, i) => [m, r.byMonth[i]]),
    [],
    [bold('Project'), bold('Completed'), bold('Share')],
    ...r.groups.map((g) => [g.project, g.rows.length, `${Math.round((g.rows.length / Math.max(1, r.total)) * 100)}%`]),
    [],
    [bold('Left unfinished (due this year)'), bold('Project'), bold('Due')],
    ...k.unfinished.map((u) => [u.title, u.project || null, u.due]),
    [],
    [bold('Review notes')],
    ...REVIEW.map((f, i) => [f, notes[`${r.year}:${i}`] || null]),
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
    { sheet: 'Summary', data: summary as never, columns: [{ width: 34 }, { width: 24 }, { width: 12 }] },
    { sheet: 'Completed tasks', data: tasks as never, stickyRowsCount: 1,
      columns: [{ width: 20 }, { width: 44 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 8 }, { width: 50 }] },
  ]).toFile(`completed-tasks-${r.year}.xlsx`)
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-xl border px-3 py-2"><p className="text-xs text-muted-foreground">{label}</p><p className="font-mono text-lg tabular-nums">{value}</p>{hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}</div>
}

function Summary({ r, k, notes, onNote }: { r: Report; k: Kpis; notes: Record<string, string>; onNote?: (i: number, v: string) => void }) {
  return (
    <div className="grid gap-5 text-sm">
      <div>
        <p className="text-2xl tracking-tight">{r.total} tasks completed in {r.year}</p>
        <p className="text-xs text-muted-foreground">Generated {format(new Date(), 'yyyy/MM/dd')}{r.skipped > 0 && ` · ${r.skipped} done without any date left out`}</p>
      </div>
      <section aria-label="Key numbers" className="break-inside-avoid">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Completed" value={String(r.total)} hint={`${k.created} created · ${k.perMonth.toFixed(1)} per month`} />
          <Stat label="On time" value={pct(k.onTimeRate)} hint={k.onTimeN ? `of ${k.onTimeN} with a due date` : 'no due dates'} />
          <Stat label="Cycle time (median)" value={fmtHours(k.medianHours) || '–'} hint={k.avgHours === null ? undefined : `average ${fmtHours(k.avgHours)}`} />
          <Stat label="High priority" value={pct(k.highShare)} hint="share of completed work" />
          <Stat label="Q1 · Q2 · Q3 · Q4" value={k.quarters.join(' · ')} hint={k.busiest >= 0 ? `busiest month ${MONTHS[k.busiest]}` : undefined} />
          <Stat label="Open now" value={String(k.openNow)} hint={`${k.overdueNow} overdue`} />
          <Stat label="Releases shipped" value={String(k.shipped.length)} hint={k.shipped.map((x) => x.name).join(', ') || undefined} />
        </div>
      </section>
      <table className="w-full border-collapse text-xs">
        <thead><tr>{MONTHS.map((m) => <th key={m} className="border-b px-1 py-1 text-left font-normal text-muted-foreground">{m}</th>)}</tr></thead>
        <tbody><tr>{r.byMonth.map((n, i) => <td key={i} className="px-1 py-1 font-mono">{n}</td>)}</tr></tbody>
      </table>
      {k.highlights.length > 0 && (
        <section className="break-inside-avoid"><h3 className="mb-1 font-medium">Highlights</h3>
          <ul className="grid gap-1 text-xs">{k.highlights.map((h, i) => <li key={i}><span className="font-medium">{h.title}</span>{h.project && <span className="text-muted-foreground"> · {h.project}</span>}{h.notes && <span className="block text-muted-foreground">{h.notes}</span>}</li>)}</ul>
        </section>
      )}
      {k.unfinished.length > 0 && (
        <section className="break-inside-avoid"><h3 className="mb-1 font-medium">Left unfinished<Count n={k.unfinished.length} /></h3>
          <ul className="grid gap-0.5 text-xs">{k.unfinished.map((u, i) => <li key={i} className="flex gap-2"><span className="font-mono text-muted-foreground">{d(u.due)}</span><span>{u.title}</span>{u.project && <span className="text-muted-foreground">· {u.project}</span>}</li>)}</ul>
        </section>
      )}
      <section className="break-inside-avoid"><h3 className="mb-1 font-medium">Review notes</h3>
        <div className="grid gap-3">{REVIEW.map((f, i) => (
          <div key={f} className="grid gap-1"><span className="text-xs text-muted-foreground">{f}</span>
            {onNote ? <Textarea rows={2} aria-label={f} value={notes[`${r.year}:${i}`] ?? ''} onChange={(e) => onNote(i, e.target.value)} /> : <p className="min-h-4 whitespace-pre-wrap text-xs">{notes[`${r.year}:${i}`]}</p>}
          </div>
        ))}</div>
      </section>
      {r.groups.length === 0 && <p className="text-muted-foreground">No completed tasks in {r.year}.</p>}
      {r.groups.map((g) => (
        <section key={g.project} className="break-inside-avoid">
          <h3 className="mb-1 font-medium">{g.project}<Count n={g.rows.length} /></h3>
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
  const releases = useStore((s) => s.releases)
  const projects = useStore((s) => s.projects)
  const k = useMemo(() => buildKpis(tasks, r, releases, projects), [tasks, r, releases, projects])
  const notes = useStore((s) => s.settings.review) ?? EMPTY
  const setSettings = useStore((s) => s.setSettings)
  const onNote = (i: number, v: string) => setSettings({ review: { ...notes, [`${year}:${i}`]: v } })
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
              <Button className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => downloadExcel(r, k, notes)}><Download /> Download Excel</Button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5"><Summary r={r} k={k} notes={notes} onNote={onNote} /></div>
        </DialogContent>
      </Dialog>
      {open && <div id="report" className="hidden p-8 text-black"><Summary r={r} k={k} notes={notes} /></div>}
    </>
  )
}
