import { Copy, Hourglass, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Hint } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Section } from '@/components/ui/section'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { releaseOf } from '@/lib/projects'
import { checklistProgress, fmtDuration, isStale, isUrgent, linkKind, urgentOf, statusTrail, waitingDays } from '@/lib/tasks'
import { STATUSES, type LogKind, type Task } from '@/lib/types'
import { cn, fd } from '@/lib/utils'
import { useT } from '@/lib/i18n'
import { useStore } from '@/store'
import { backlinks } from '@/lib/links'
import { LINKS, safe } from './linkKinds'
import { Linked } from './Linked'
import { fmt, StatusChip, StatusSeg, TagChip, today } from './TaskCard'

const KINDS: { id: LogKind; label: string }[] = [{ id: 'decision', label: 'Decision' }, { id: 'question', label: 'Question' }, { id: 'note', label: 'Note' }]
const kindTone: Record<LogKind, string> = { decision: 'bg-[var(--good)]/20', question: 'bg-[var(--q3-dot)]/20', note: 'bg-secondary' }

function Item({ label, children, wrap }: { label: string; children: React.ReactNode; wrap?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('mt-0.5 min-w-0 text-sm', !wrap && 'truncate')}>{children || <span className="text-muted-foreground">None</span>}</dd>
    </div>
  )
}

function Checklist({ t }: { t: Task }) {
  const patch = useStore((s) => s.patch)
  const { done, total } = checklistProgress(t)
  if (!total) return null
  return (
    <Section title="Acceptance criteria" action={<span className="flex w-40 items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{done}/{total}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full bg-emerald-600" style={{ width: `${(done / total) * 100}%` }} /></span></span>}>
      <ul className="grid gap-1">
        {t.checklist.map((c) => (
          <li key={c.id}>
            <label className="flex items-start gap-3 rounded-lg px-1 py-1 text-sm hover:bg-hover">
              <Checkbox className="mt-0.5" checked={c.done} onCheckedChange={(v) => patch(t.id, { checklist: t.checklist.map((x) => (x.id === c.id ? { ...x, done: !!v } : x)) })} />
              <span className={cn(c.done && 'text-muted-foreground line-through')}>{c.text}</span>
            </label>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Answer({ id, index }: { id: string; index: number }) {
  const answer = useStore((s) => s.answerQuestion)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) return <button onClick={() => setOpen(true)} className="ml-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">Answer</button>
  const send = (e: React.FormEvent) => { e.preventDefault(); answer(id, index, text); setOpen(false) }
  return (
    <form onSubmit={send} className="mt-1.5 flex animate-in gap-2 duration-200 fade-in slide-in-from-top-1">
      <Input autoFocus className="h-8" value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" aria-label="Answer" />
      <Button type="submit" variant="outline" className="h-8 rounded-lg" disabled={!text.trim()}>Save</Button>
    </form>
  )
}

function LogForm({ id }: { id: string }) {
  const addLog = useStore((s) => s.addLog)
  const [kind, setKind] = useState<LogKind>('decision')
  const [text, setText] = useState('')
  const add = (e: React.FormEvent) => { e.preventDefault(); addLog(id, kind, text); setText('') }
  return (
    <form onSubmit={add} className="mb-3 flex gap-2">
      <Select value={kind} onValueChange={(v) => setKind(v as LogKind)}>
        <SelectTrigger className="h-9 w-32 shrink-0" aria-label="Entry type"><SelectValue /></SelectTrigger>
        <SelectContent>{KINDS.map((k) => <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>)}</SelectContent>
      </Select>
      <Input className="h-9" value={text} onChange={(e) => setText(e.target.value)} placeholder="Record a decision, question or note" aria-label="Log entry" />
      <Button type="submit" variant="outline" className="h-9 rounded-xl" disabled={!text.trim()}>Add</Button>
    </form>
  )
}

export function TaskDetail({ task: t, onEdit, onDuplicate, onOpen }: { task: Task; onEdit: () => void; onDuplicate: () => void; onOpen: (t: Task) => void }) {
  const tr = useT()
  const { tasks, settings, setStatus, toggleResolved, projects } = useStore()
  const release = releaseOf(t, projects)
  const now = today()
  const urgent = isUrgent(t, urgentOf(settings), now)
  const stale = isStale(t, settings.staleDays, now)
  const openQ = t.history.filter((h) => h.kind === 'question' && !h.resolved).length
  const deps = t.dependsOn.map((id) => tasks.find((x) => x.id === id)).filter((x): x is Task => !!x)
  const trail = statusTrail(t, new Date().toISOString())
  // each status-change line shows how long the task had been in the status it left
  const after: Record<string, string> = {}
  trail.segments.forEach((seg, n) => {
    const next = t.history.find((h) => h.at === seg.to && h.text.startsWith(`${STATUSES.find((x) => x.id === seg.status)!.label} → `))
    if (next && n < trail.segments.length) after[next.at + next.text] = `${fmtDuration(seg.ms)} in ${STATUSES.find((x) => x.id === seg.status)!.label}`
  })
  const back = backlinks(t, tasks)
  const blocks = tasks.filter((x) => x.dependsOn.includes(t.id))
  const rel = (label: string, list: Task[]) =>
    list.length > 0 && (
      <Section title={label} count={list.length}>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
          {list.map((x) => (
            <li key={x.id} className="flex min-w-0 items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{x.project && <span className="text-muted-foreground">{x.project} · </span>}{x.title}</span>
              <span className="shrink-0"><StatusChip status={x.status} /></span>
            </li>
          ))}
        </ul>
      </Section>
    )
  return (
    <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="px-6 pt-6 pb-3">
        <DialogTitle className="pr-8 text-lg leading-snug">{t.title}</DialogTitle>
        <div className="flex items-center gap-2 pt-2">
          <StatusSeg className="flex-1" status={t.status} onChange={(v) => setStatus(t.id, v)} />
          <ButtonGroup aria-label={tr('Task actions')}>
            <Hint text={tr('Duplicate')}><Button variant="outline" size="icon" className="h-12 w-9 sm:w-11" aria-label={tr('Duplicate')} onClick={onDuplicate}><Copy /></Button></Hint>
            <Hint text={tr('Edit')}><Button variant="outline" size="icon" className="h-12 w-9 sm:w-11" aria-label={tr('Edit')} onClick={onEdit}><Pencil /></Button></Hint>
          </ButtonGroup>
        </div>
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {stale && <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--q3-dot)]/20 px-2 py-1 text-xs"><Hourglass className="size-3.5" />Waiting {waitingDays(t, now)}d</span>}
          {openQ > 0 && <span className="rounded-md bg-[var(--q3-dot)]/20 px-2 py-1 text-xs">{openQ} open {openQ === 1 ? 'question' : 'questions'}</span>}
        </div>
      </DialogHeader>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-3 overflow-y-auto px-6 pt-2 pb-6">
        <Section title="Details"><dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Item label="Priority">{t.priority === 'high' ? 'High' : t.priority === 'low' ? 'Low' : ''}</Item>
          <Item label="Urgent">{urgent ? 'Yes' : 'No'}{t.urgent === null && ` (auto, ${settings.urgentDays}d)`}</Item>
          <Item label="Due date">{t.due && fd(t.due)}</Item>
          <Item label="Estimate">{t.estimate !== null && `${t.estimate}h`}</Item>
          <Item label="Assignee">{t.assignee}</Item>
          <Item label="Project">{t.project}</Item>
          <Item label="Environment">{t.env}</Item>
          <Item label="Release">{release}</Item>
          <Item label="Tags" wrap>{t.tags.length > 0 && <span className="flex flex-wrap gap-1">{t.tags.map((x) => <TagChip key={x} tag={x} />)}</span>}</Item>
          <Item label="Requested by">{t.stakeholder}</Item>
          <Item label="Approver">{t.approver}</Item>
          <Item label="Started">{t.startedAt && fmt(t.startedAt)}</Item>
          <Item label="Waiting since">{t.waitingAt && fmt(t.waitingAt)}</Item>
          <Item label="Finished">{t.finishedAt && fmt(t.finishedAt)}</Item>
        </dl></Section>
        {t.notes && <Section title="Notes"><Linked text={t.notes} onOpen={onOpen} /></Section>}
        {back.length > 0 && (
          <Section title="Linked from" count={back.length}><ul className="grid gap-1.5 text-sm">
            {back.map((b) => <li key={b.task.id} className="min-w-0"><button type="button" onClick={() => onOpen(b.task)} className="grid w-full min-w-0 rounded-lg px-2 py-1 text-left hover:bg-hover"><span className="truncate font-medium">{b.task.title}</span><span className="truncate text-xs text-muted-foreground">{b.snippet}</span></button></li>)}
          </ul></Section>
        )}
        <Checklist t={t} />
        {t.links.length > 0 && (
          <Section title="Links" count={t.links.length}><ul className="grid gap-1.5 text-sm">
            {t.links.map((l) => {
              const { icon: Icon, label } = LINKS[linkKind(l)]
              return (
                <li key={l} className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border bg-secondary px-1.5 py-0.5 text-xs"><Icon className="size-3.5" />{label}</span>
                  {safe(l) ? <a href={l} target="_blank" rel="noreferrer" className="truncate underline underline-offset-4">{l.replace(/^https?:\/\//i, '')}</a> : <span className="truncate">{l}</span>}
                </li>
              )
            })}
          </ul></Section>
        )}
        {rel('Depends on', deps)}
        {rel('Blocks', blocks)}
        <Section title="History" count={t.history.length}>
          <dl className="mb-3 grid grid-cols-4 gap-2" aria-label="Time in status">
            {STATUSES.map((st) => (
              <div key={st.id} className={cn('rounded-lg border px-2.5 py-1.5', st.id === t.status && 'border-foreground/40')}>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('size-1.5 rounded-full', st.dot)} />{st.label}</dt>
                <dd className="font-mono text-sm">{st.id === 'done' ? (t.status === 'done' ? 'now' : '–') : trail.totals[st.id] || st.id === t.status ? fmtDuration(trail.totals[st.id]) : '–'}</dd>
              </div>
            ))}
          </dl>
          <LogForm id={t.id} />
          <ol className="grid gap-3 border-l-2 border-foreground/25 pl-4">
            {t.history.map((h, i) => ({ h, i })).reverse().map(({ h, i }, n) => (
              <li key={i} className="relative text-sm">
                <span className={cn('absolute top-1.5 -left-[1.4rem] size-2 rounded-full', n === 0 ? 'bg-primary' : 'bg-foreground/60')} />
                {h.kind && <span className={cn('mr-2 rounded-md px-1.5 py-0.5 text-xs', kindTone[h.kind])}>{KINDS.find((k) => k.id === h.kind)!.label}</span>}
                <span className={cn(h.resolved && 'text-muted-foreground line-through')}>{h.text}</span>
                {h.kind === 'question' && !h.resolved && <Answer id={t.id} index={i} />}
                {h.kind === 'question' && h.resolved && (
                  <button onClick={() => toggleResolved(t.id, i)} className="ml-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">Reopen</button>
                )}
                {h.answer && <div className="mt-1 rounded-lg bg-secondary px-2.5 py-1.5"><span className="text-muted-foreground">A: </span>{h.answer}</div>}
                <div className="font-mono text-xs text-muted-foreground">
                  {fmt(h.at)}
                  {h.answeredAt && ` · answered after ${fmtDuration(new Date(h.answeredAt).getTime() - new Date(h.at).getTime())}`}
                  {after[h.at + h.text] && ` · after ${after[h.at + h.text]}`}
                </div>
              </li>
            ))}
            {t.history.length === 0 && <li className="text-sm text-muted-foreground">No history yet</li>}
          </ol>
        </Section>
      </div>
    </DialogContent>
  )
}
