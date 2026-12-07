import { format, parseISO } from 'date-fns'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isUrgent } from '@/lib/tasks'
import { STATUSES, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'
import { fmt, StatusChip, TagChip, today } from './TaskCard'

const safe = (u: string) => /^https?:\/\//i.test(u)

function Item({ label, children, wrap }: { label: string; children: React.ReactNode; wrap?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('mt-0.5 min-w-0 text-sm', !wrap && 'truncate')}>{children || <span className="text-muted-foreground">None</span>}</dd>
    </div>
  )
}

export function TaskDetail({ task: t, onEdit }: { task: Task; onEdit: () => void }) {
  const { tasks, settings, setStatus } = useStore()
  const urgent = isUrgent(t, settings.urgentDays, today())
  const deps = t.dependsOn.map((id) => tasks.find((x) => x.id === id)).filter((x): x is Task => !!x)
  const blocks = tasks.filter((x) => x.dependsOn.includes(t.id))
  const rel = (label: string, list: Task[]) =>
    list.length > 0 && (
      <div>
        <h3 className="mb-1.5 text-xs text-muted-foreground">{label}</h3>
        <ul className="grid gap-1">
          {list.map((x) => (
            <li key={x.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{x.project && <span className="text-muted-foreground">{x.project} · </span>}{x.title}</span>
              <StatusChip status={x.status} />
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="px-6 pt-6 pb-3 pr-12">
        <DialogTitle className="text-lg leading-snug">{t.title}</DialogTitle>
        <div className="flex items-center gap-2 pt-2">
          <Select value={t.status} onValueChange={(v) => setStatus(t.id, v as Task['status'])}>
            <SelectTrigger className="h-9 w-40" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" className="ml-auto h-9 rounded-xl" onClick={onEdit}><Pencil /> Edit</Button>
        </div>
      </DialogHeader>
      <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-6 pt-2 pb-6">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Item label="Priority">{t.priority === 'high' ? 'High' : t.priority === 'low' ? 'Low' : ''}</Item>
          <Item label="Urgent">{urgent ? 'Yes' : 'No'}{t.urgent === null && ` (auto, ${settings.urgentDays}d)`}</Item>
          <Item label="Due">{t.due && format(parseISO(t.due), 'MMM d, yyyy')}</Item>
          <Item label="Project">{t.project}</Item>
          <Item label="Environment">{t.env}</Item>
          <Item label="Tags" wrap>{t.tags.length > 0 && <span className="flex flex-wrap gap-1">{t.tags.map((x) => <TagChip key={x} tag={x} />)}</span>}</Item>
          <Item label="Started">{t.startedAt && fmt(t.startedAt)}</Item>
          <Item label="Waiting since">{t.waitingAt && fmt(t.waitingAt)}</Item>
          <Item label="Finished">{t.finishedAt && fmt(t.finishedAt)}</Item>
        </dl>
        {t.notes && <p className="text-sm whitespace-pre-wrap">{t.notes}</p>}
        {t.links.length > 0 && (
          <ul className="grid gap-1 text-sm">
            {t.links.map((l) => (
              <li key={l} className="truncate">
                {safe(l) ? <a href={l} target="_blank" rel="noreferrer" className="underline underline-offset-4">{l}</a> : l}
              </li>
            ))}
          </ul>
        )}
        {rel('Depends on', deps)}
        {rel('Blocks', blocks)}
        <section>
          <h3 className="mb-2 text-sm font-medium">History</h3>
          <ol className="grid gap-3 border-l-2 border-foreground/25 pl-4">
            {[...t.history].reverse().map((h, i) => (
              <li key={i} className="relative text-sm">
                <span className={cn('absolute top-1.5 -left-[1.4rem] size-2 rounded-full', i === 0 ? 'bg-primary' : 'bg-foreground/60')} />
                {h.text}
                <div className="font-mono text-xs text-muted-foreground">{fmt(h.at)}</div>
              </li>
            ))}
            {t.history.length === 0 && <li className="text-sm text-muted-foreground">No history yet</li>}
          </ol>
        </section>
      </div>
    </DialogContent>
  )
}
