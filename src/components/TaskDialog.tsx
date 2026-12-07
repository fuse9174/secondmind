import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { applyStatus, defaults, wouldCycle } from '@/lib/tasks'
import { STATUSES, type Status, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { fmt, today } from './TaskCard'

/** New task with the due date, project and env already filled in. */
export const blank = (tasks: Task[], urgentDays: number): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, startedAt: '', finishedAt: '',
  dependsOn: [], links: [], tags: [], ...defaults(tasks, urgentDays, today()),
})

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <Label>{label}</Label>
      {children}
    </div>
  )
}

export function TaskDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      {task && <Form key={task.id} task={task} onClose={onClose} />}
    </Dialog>
  )
}

function Form({ task, onClose }: { task: Task; onClose: () => void }) {
  const { tasks, save, remove, settings } = useStore()
  const exists = tasks.some((x) => x.id === task.id)
  const [t, setT] = useState(task)
  const [tags, setTags] = useState(task.tags.join(', '))
  const [links, setLinks] = useState(task.links.join('\n'))
  const [more, setMore] = useState(exists && !!(task.notes || task.links.length || task.tags.length || task.dependsOn.length || task.project || task.env || task.urgent !== null))
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }))
  const others = tasks.filter((x) => x.id !== t.id)
  const uniq = (k: 'project' | 'env') => [...new Set(tasks.map((x) => x[k]).filter(Boolean))]
  const urgentLabel = t.urgent === null ? `Auto (${settings.urgentDays}d)` : t.urgent ? 'Urgent' : 'Not urgent'

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!t.title.trim()) return
    save({ ...t, title: t.title.trim(), tags: tags.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean), links: lines(links) })
    onClose()
  }

  return (
    <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="px-6 pt-6 pb-3">
        <DialogTitle>{exists ? 'Edit task' : 'New task'}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-6 py-2">
          <Field label="Title">
            <Input autoFocus value={t.title} onChange={(e) => set({ title: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Status">
              <Select value={t.status} onValueChange={(v) => setT((x) => applyStatus(x, v as Status))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={t.priority || 'none'} onValueChange={(v) => set({ priority: v === 'none' ? '' : (v as Task['priority']) })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Backlog)</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Due date">
              <Input type="date" value={t.due} onChange={(e) => set({ due: e.target.value })} />
            </Field>
          </div>

          <div>
            <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
              className="flex w-full items-center gap-2 rounded-lg py-1 text-left text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none">
              <ChevronDown className={cn('size-4 transition-transform', more && 'rotate-180')} />
              <span>More details</span>
              {!more && <span className="ml-auto truncate text-xs">{[t.project, t.env, urgentLabel].filter(Boolean).join(' · ')}</span>}
            </button>
          </div>

          {more && (
            <div className="grid gap-4 pb-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Urgent">
                  <Select value={t.urgent === null ? 'auto' : t.urgent ? 'yes' : 'no'} onValueChange={(v) => set({ urgent: v === 'auto' ? null : v === 'yes' })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto ({settings.urgentDays}d)</SelectItem>
                      <SelectItem value="yes">Yes</SelectItem>
                      <SelectItem value="no">No</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Project">
                  <Input list="projects" value={t.project} onChange={(e) => set({ project: e.target.value })} />
                  <datalist id="projects">{uniq('project').map((p) => <option key={p} value={p} />)}</datalist>
                </Field>
                <Field label="Env">
                  <Input list="envs" value={t.env} onChange={(e) => set({ env: e.target.value })} />
                  <datalist id="envs">{uniq('env').map((p) => <option key={p} value={p} />)}</datalist>
                </Field>
              </div>
              <Field label="Tags"><Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Comma separated" /></Field>
              <Field label="Notes"><Textarea rows={2} value={t.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
              <Field label="Related links"><Textarea rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="One URL per line" /></Field>
              <Field label="Depends on">
                <div className="max-h-40 overflow-y-auto rounded-xl border bg-card-raised p-1.5 text-sm shadow-xs">
                  {others.length === 0 && <p className="px-2 py-1.5 text-muted-foreground">No other tasks yet</p>}
                  {others.map((o) => {
                    const checked = t.dependsOn.includes(o.id)
                    const loop = !checked && wouldCycle(tasks, t.id, o.id)
                    return (
                      <label key={o.id} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-secondary', loop && 'opacity-50')}>
                        <Checkbox checked={checked} disabled={loop}
                          onCheckedChange={(c) => set({ dependsOn: c ? [...t.dependsOn, o.id] : t.dependsOn.filter((d) => d !== o.id) })} />
                        <span className="min-w-0 flex-1 truncate">{o.title}</span>
                        {loop && <span className="text-xs text-muted-foreground">Would loop</span>}
                      </label>
                    )
                  })}
                </div>
              </Field>
              {(t.startedAt || t.finishedAt) && (
                <p className="font-mono text-xs text-muted-foreground">
                  {t.startedAt && `Started ${fmt(t.startedAt)}`}{t.startedAt && t.finishedAt && ' · '}{t.finishedAt && `Finished ${fmt(t.finishedAt)}`}
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter className="border-t px-6 py-4 sm:justify-between">
          {exists ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => { remove(t.id); onClose() }}>Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="rounded-xl bg-foreground text-background hover:bg-foreground/90">Save</Button>
          </div>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
