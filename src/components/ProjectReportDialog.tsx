import { format } from 'date-fns'
import { Copy, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import writeExcelFile from 'write-excel-file/browser'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Section } from '@/components/ui/section'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { projectMarkdown, projectReport } from '@/lib/report'
import { STATUSES } from '@/lib/types'
import { useStore } from '@/store'
import { Count } from './Count'

/** One project (or all) with its tasks and who depends on whom. */
export function ProjectReportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useStore((s) => s.tasks)
  const [project, setProject] = useState('')
  const projects = useMemo(() => [...new Set(tasks.map((t) => t.project).filter(Boolean))].sort(), [tasks])
  const r = useMemo(() => projectReport(tasks, project), [tasks, project])
  const title = `${project || 'All projects'} report, ${format(new Date(), 'EEE, d MMM yyyy')}`

  const excel = async () => {
    const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
    const summary = [[bold('Project'), bold('Tasks'), ...STATUSES.map((s) => bold(s.label))], ...r.groups.map((g) => [g.project, g.rows.length, ...STATUSES.map((s) => g.counts[s.id])])]
    const rows = [['Project', 'Task', 'Status', 'Environment', 'Priority', 'Due', 'Requested by', 'Approver', 'Depends on', 'Blocks'].map(bold),
      ...r.groups.flatMap((g) => g.rows.map((x) => [g.project, x.title, x.status, x.env || null, x.priority || null, x.due || null, x.stakeholder || null, x.approver || null, x.dependsOn.map((d) => d.title).join(', ') || null, x.blocks.join(', ') || null]))]
    const edges = [['Project', 'Task', 'Depends on', 'State'].map(bold), ...r.groups.flatMap((g) => g.rows.flatMap((x) => x.dependsOn.map((d) => [g.project, x.title, d.title, d.done ? 'done' : 'open'])))]
    await writeExcelFile([
      { sheet: 'Summary', data: summary as never, columns: [{ width: 24 }, { width: 8 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 8 }] },
      { sheet: 'Tasks', data: rows as never, stickyRowsCount: 1, columns: [{ width: 20 }, { width: 44 }, { width: 12 }, { width: 12 }, { width: 10 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 40 }, { width: 40 }] },
      { sheet: 'Dependencies', data: edges as never, stickyRowsCount: 1, columns: [{ width: 20 }, { width: 44 }, { width: 44 }, { width: 8 }] },
    ]).toFile(`project-report-${(project || 'all').toLowerCase().replace(/\W+/g, '-')}.xlsx`)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 sm:max-w-3xl">
        <DialogHeader><DialogTitle>Project report</DialogTitle></DialogHeader>
        <Section>
          <div className="flex items-center gap-2">
            <Select value={project || 'all'} onValueChange={(v) => setProject(v === 'all' ? '' : v)}>
              <SelectTrigger className="h-9 min-w-0 flex-1 sm:w-56 sm:flex-none" aria-label="Project"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" className="h-9 rounded-xl sm:ml-auto max-sm:size-9 max-sm:gap-0 max-sm:px-0" aria-label="Copy Markdown" title="Copy Markdown" onClick={() => navigator.clipboard.writeText(projectMarkdown(r, title))}><Copy /><span className="max-sm:sr-only">Copy Markdown</span></Button>
            <Button variant="outline" className="h-9 rounded-xl max-sm:size-9 max-sm:gap-0 max-sm:px-0" aria-label="Excel" title="Excel" onClick={excel}><Download /><span className="max-sm:sr-only">Excel</span></Button>
          </div>
        </Section>
        <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-3 overflow-y-auto pr-1 text-sm" data-testid="project-report">
          {r.groups.map((g) => (
            <Section key={g.project} title={<>{g.project}<Count n={g.rows.length} /></>}>
              <p className="text-xs text-muted-foreground">{STATUSES.map((s) => `${s.label} (${g.counts[s.id]})`).join(' · ')}</p>
              <ul className="grid gap-2">
                {g.rows.map((x) => (
                  <li key={x.title} className="rounded-lg border px-3 py-2">
                    <div className="flex gap-2"><span className="min-w-0 flex-1 truncate font-medium">{x.title}</span><span className="shrink-0 text-xs text-muted-foreground">{x.status}{x.due && ` · due ${x.due}`}</span></div>
                    {x.dependsOn.length > 0 && <p className="text-xs text-muted-foreground">Depends on: {x.dependsOn.map((d) => `${d.title} (${d.done ? 'done' : 'open'})`).join(', ')}</p>}
                    {x.blocks.length > 0 && <p className="text-xs text-muted-foreground">Blocks: {x.blocks.join(', ')}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          ))}
          {r.groups.length === 0 && <p className="text-muted-foreground">No tasks yet</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
