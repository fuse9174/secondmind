import { useState } from 'react'
import { applyStatus, wouldCycle } from '@/lib/tasks'
import { STATUSES, type Status, type Task } from '@/lib/types'
import { fmt } from './TaskCard'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export const blank = (): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, due: '', startedAt: '', finishedAt: '',
  dependsOn: [], links: [], project: '', env: '', tags: [],
})

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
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
  const [t, setT] = useState(task)
  const [tags, setTags] = useState(task.tags.join(', '))
  const [links, setLinks] = useState(task.links.join('\n'))
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }))
  const exists = tasks.some((x) => x.id === task.id)
  const others = tasks.filter((x) => x.id !== t.id)
  const uniq = (k: 'project' | 'env') => [...new Set(tasks.map((x) => x[k]).filter(Boolean))]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!t.title.trim()) return
    save({
      ...t,
      title: t.title.trim(),
      tags: tags.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean),
      links: lines(links),
    })
    onClose()
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{exists ? 'Edit task' : 'New task'}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Title">
          <Input autoFocus value={t.title} onChange={(e) => set({ title: e.target.value })} required />
        </Field>
        <div className="grid grid-cols-3 gap-3">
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
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Due date">
            <Input type="date" value={t.due} onChange={(e) => set({ due: e.target.value })} />
          </Field>
          <Field label="Started">
            <Input readOnly tabIndex={-1} value={t.startedAt ? fmt(t.startedAt) : ''} placeholder="On In progress" />
          </Field>
          <Field label="Finished">
            <Input readOnly tabIndex={-1} value={t.finishedAt ? fmt(t.finishedAt) : ''} placeholder="On Done" />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Project">
            <Input list="projects" value={t.project} onChange={(e) => set({ project: e.target.value })} />
            <datalist id="projects">{uniq('project').map((p) => <option key={p} value={p} />)}</datalist>
          </Field>
          <Field label="Env">
            <Input list="envs" value={t.env} onChange={(e) => set({ env: e.target.value })} placeholder="dev, staging, prod" />
            <datalist id="envs">{uniq('env').map((p) => <option key={p} value={p} />)}</datalist>
          </Field>
          <Field label="Tags">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma separated" />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea rows={2} value={t.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        <Field label="Related links">
          <Textarea rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="One URL per line" />
        </Field>
        <Field label="Depends on">
          <div className="max-h-32 overflow-y-auto rounded-md border p-2 text-sm">
            {others.length === 0 && <p className="text-muted-foreground">No other tasks yet</p>}
            {others.map((o) => {
              const blocked = !t.dependsOn.includes(o.id) && wouldCycle(tasks, t.id, o.id)
              return (
                <label key={o.id} className={`flex items-center gap-2 py-1 ${blocked ? 'opacity-40' : ''}`}>
                  <input
                    type="checkbox"
                    disabled={blocked}
                    checked={t.dependsOn.includes(o.id)}
                    onChange={(e) => set({ dependsOn: e.target.checked ? [...t.dependsOn, o.id] : t.dependsOn.filter((d) => d !== o.id) })}
                  />
                  {o.title}
                  {blocked && <span className="text-xs text-muted-foreground">(would loop)</span>}
                </label>
              )
            })}
          </div>
        </Field>
        <DialogFooter className="sm:justify-between">
          {exists ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => { remove(t.id); onClose() }}>
              Delete
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
