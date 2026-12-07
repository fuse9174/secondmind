import { ChevronDown, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { defaults, wouldCycle } from '@/lib/tasks'
import { GWT, TEMPLATES } from '@/lib/templates'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { today } from './TaskCard'
import { TaskDetail } from './TaskDetail'

/** New task with the due date, project and environment already filled in. */
export const blank = (tasks: Task[], urgentDays: number): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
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

export type Editing = { task: Task; edit: boolean } | null

export function TaskDialog({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  return (
    <Dialog open={!!editing} onOpenChange={(o) => !o && onClose()}>
      {editing && <Body key={editing.task.id} task={editing.task} edit={editing.edit} onClose={onClose} />}
    </Dialog>
  )
}

function Body({ task, edit, onClose }: { task: Task; edit: boolean; onClose: () => void }) {
  const [editMode, setEditMode] = useState(edit)
  const live = useStore((s) => s.tasks.find((x) => x.id === task.id))
  if (!editMode && live) return <TaskDetail task={live} onEdit={() => setEditMode(true)} />
  return <Form task={live ?? task} onClose={onClose} onSaved={() => (live ? setEditMode(false) : onClose())} />
}

function Form({ task, onClose, onSaved }: { task: Task; onClose: () => void; onSaved: () => void }) {
  const { tasks, save, remove, settings } = useStore()
  const exists = tasks.some((x) => x.id === task.id)
  const [t, setT] = useState(task)
  const [tags, setTags] = useState(task.tags.join(', '))
  const [links, setLinks] = useState(task.links.join('\n'))
  const [more, setMore] = useState(exists && !!(task.notes || task.links.length || task.tags.length || task.dependsOn.length || task.project || task.env || task.urgent !== null || task.checklist.length || task.stakeholder || task.approver))
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }))
  const others = tasks.filter((x) => x.id !== t.id)
  const [dep, setDep] = useState('')
  const pickable = others
    .filter((o) => `${o.project} ${o.title}`.toLowerCase().includes(dep.toLowerCase()) || t.dependsOn.includes(o.id))
    .sort((x, y) => x.project.localeCompare(y.project) || x.title.localeCompare(y.title))
  const people = [...new Set(tasks.flatMap((x) => [x.stakeholder, x.approver]).filter(Boolean))].sort()
  const uniq = (k: 'project' | 'env') => [...new Set(tasks.map((x) => x[k]).filter(Boolean))]
  const urgentLabel = t.urgent === null ? `Auto (${settings.urgentDays}d)` : t.urgent ? 'Urgent' : 'Not urgent'

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!t.title.trim()) return
    save({ ...t, title: t.title.trim(), checklist: t.checklist.filter((c) => c.text.trim()), tags: tags.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean), links: lines(links) })
    onSaved()
  }

  return (
    <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="px-6 pt-6 pb-3">
        <DialogTitle>{exists ? 'Edit task' : 'New task'}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-6 py-2">
          {!exists && (
            <Field label="Start from template">
              <Select value="" onValueChange={(id) => {
                const tp = TEMPLATES.find((x) => x.id === id)
                if (!tp) return
                set({ title: t.title || tp.title, notes: tp.notes, priority: tp.priority, checklist: tp.checklist.map((text) => ({ id: crypto.randomUUID(), text, done: false })) })
                setTags(tp.tags.join(', ')); setMore(true)
              }}>
                <SelectTrigger className="w-full" aria-label="Template"><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>{TEMPLATES.map((x) => <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          )}
          <Field label="Title">
            <Input autoFocus value={t.title} onChange={(e) => set({ title: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                <Field label="Environment">
                  <Input list="envs" value={t.env} onChange={(e) => set({ env: e.target.value })} />
                  <datalist id="envs">{uniq('env').map((p) => <option key={p} value={p} />)}</datalist>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Requested by">
                  <Input list="people" value={t.stakeholder} onChange={(e) => set({ stakeholder: e.target.value })} />
                </Field>
                <Field label="Approver">
                  <Input list="people" value={t.approver} onChange={(e) => set({ approver: e.target.value })} />
                </Field>
                <datalist id="people">{people.map((p) => <option key={p} value={p} />)}</datalist>
              </div>
              <Field label="Acceptance criteria">
                <div className="grid gap-1.5">
                  {t.checklist.map((c) => (
                    <div key={c.id} className="flex items-center gap-2">
                      <Checkbox checked={c.done} onCheckedChange={(v) => set({ checklist: t.checklist.map((x) => (x.id === c.id ? { ...x, done: !!v } : x)) })} aria-label="Done" />
                      <Input className="h-9" value={c.text} onChange={(e) => set({ checklist: t.checklist.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)) })} />
                      <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Remove item" onClick={() => set({ checklist: t.checklist.filter((x) => x.id !== c.id) })}><X /></Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => set({ checklist: [...t.checklist, { id: crypto.randomUUID(), text: '', done: false }] })}><Plus /> Add item</Button>
                    <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => set({ checklist: [...t.checklist, ...GWT.map((text) => ({ id: crypto.randomUUID(), text, done: false }))] })}>Given / When / Then</Button>
                  </div>
                </div>
              </Field>
              <Field label="Tags"><Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Comma separated" /></Field>
              <Field label="Notes"><Textarea rows={2} value={t.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
              <Field label="Related links"><Textarea rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="One URL per line" /></Field>
              <Field label="Depends on">
                <div className="max-h-40 overflow-y-auto rounded-xl border bg-card-raised p-1.5 text-sm shadow-xs">
                  {others.length === 0 && <p className="px-2 py-1.5 text-muted-foreground">No other tasks yet</p>}
                  {others.length > 6 && <Input value={dep} onChange={(e) => setDep(e.target.value)} placeholder="Filter" aria-label="Filter tasks" className="mb-1 h-8 rounded-lg" />}
                  {pickable.map((o) => {
                    const checked = t.dependsOn.includes(o.id)
                    const loop = !checked && wouldCycle(tasks, t.id, o.id)
                    return (
                      <label key={o.id} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-secondary', loop && 'opacity-50')}>
                        <Checkbox checked={checked} disabled={loop}
                          onCheckedChange={(c) => set({ dependsOn: c ? [...t.dependsOn, o.id] : t.dependsOn.filter((d) => d !== o.id) })} />
                        <span className="min-w-0 flex-1 truncate">{o.project && <span className="text-muted-foreground">{o.project} · </span>}{o.title}</span>
                        {loop && <span className="text-xs text-muted-foreground">Would loop</span>}
                      </label>
                    )
                  })}
                </div>
              </Field>
            </div>
          )}
        </div>
        <DialogFooter className="border-t px-6 py-4 sm:justify-between">
          {exists ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => { remove(t.id); onClose() }}>Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={exists ? onSaved : onClose}>Cancel</Button>
            <Button type="submit" className="rounded-xl bg-foreground text-background hover:bg-foreground/90">Save</Button>
          </div>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
