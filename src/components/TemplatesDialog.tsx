import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ListInput } from '@/components/ui/list-input'
import { TagInput } from '@/components/ui/tag-input'
import { Section } from '@/components/ui/section'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { tpl, type Template } from '@/lib/templates'
import { TYPES } from '@/lib/types'
import { Combobox } from '@/components/ui/combobox'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'

/** Edit the task templates offered in the New task dialog. Changes save as you type. */
export function TemplatesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { templates: raw, saveTemplate, removeTemplate, tasks, contacts } = useStore()
  const templates = raw.map(tpl)
  const people = [...new Set([...Object.keys(contacts), ...tasks.flatMap((x) => [x.stakeholder, x.approver, x.assignee])].filter(Boolean))].sort()
  const envs = [...new Set(tasks.map((x) => x.env).filter(Boolean))].sort()
  const [sel, setSel] = useState('')
  const cur = templates.find((t) => t.id === sel) ?? templates[0]
  const set = (p: Partial<Template>) => cur && saveTemplate({ ...cur, ...p })
  const add = () => {
    const id = crypto.randomUUID()
    saveTemplate(tpl({ id, label: 'New template' }))
    setSel(id)
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="px-6 pt-6 pb-3">
          <DialogTitle>Task templates</DialogTitle>
          <DialogDescription>Templates you create are offered under Template in the New task dialog. Changes save as you type.</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-6 pb-6 sm:grid-cols-[13rem_1fr]">
          <Section title="Templates" count={templates.length} className="content-start gap-1">
            {templates.map((t) => (
              <button key={t.id} onClick={() => setSel(t.id)} className={cn('truncate rounded-lg px-3 py-2 text-left text-sm hover:bg-hover', t.id === cur?.id && 'bg-secondary')}>{t.label || 'Untitled'}</button>
            ))}
            <Button variant="ghost" className="justify-start rounded-lg" onClick={add}><Plus /> Add template</Button>
          </Section>
          {cur ? (
            <Section key={cur.id} title="Template" className="content-start gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Name"><Input aria-label="Name" value={cur.label} onChange={(e) => set({ label: e.target.value })} /></Field>
                <Field label="Title starts with"><Input aria-label="Title starts with" value={cur.title} onChange={(e) => set({ title: e.target.value })} placeholder="Analyse: " /></Field>
                <Field label="Priority">
                  <Select value={cur.priority || 'none'} onValueChange={(v) => set({ priority: v === 'none' ? '' : (v as Template['priority']) })}>
                    <SelectTrigger className="w-full" aria-label="Priority"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="none">None (Backlog)</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="low">Low</SelectItem></SelectContent>
                  </Select>
                </Field>
                <Field label="Type">
                  <Select value={cur.type || 'none'} onValueChange={(v) => set({ type: v === 'none' ? '' : (v as Template['type']) })}>
                    <SelectTrigger className="w-full" aria-label="Type"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="none">None</SelectItem>{TYPES.map((x) => <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label="Urgent">
                  <Select value={cur.urgent === null ? 'auto' : cur.urgent ? 'yes' : 'no'} onValueChange={(v) => set({ urgent: v === 'auto' ? null : v === 'yes' })}>
                    <SelectTrigger className="w-full" aria-label="Urgent"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="auto">Auto</SelectItem><SelectItem value="yes">Urgent</SelectItem><SelectItem value="no">Not urgent</SelectItem></SelectContent>
                  </Select>
                </Field>
                <Field label="Estimate (hours)"><Input aria-label="Estimate in hours" type="number" min={0} step={0.5} value={cur.estimate ?? ''} onChange={(e) => set({ estimate: e.target.value === '' ? null : Math.max(0, +e.target.value) })} /></Field>
                <Field label="Environment"><Combobox label="Environment" value={cur.env} options={envs} onChange={(v) => set({ env: v })} /></Field>
                <Field label="Assignee"><Combobox label="Assignee" value={cur.assignee} options={people} onChange={(v) => set({ assignee: v })} /></Field>
                <Field label="Requested by"><Combobox label="Requested by" value={cur.stakeholder} options={people} onChange={(v) => set({ stakeholder: v })} /></Field>
                <Field label="Approver"><Combobox label="Approver" value={cur.approver} options={people} onChange={(v) => set({ approver: v })} /></Field>
                <Field label="Tags"><TagInput label="Tags" value={cur.tags} onChange={(v) => set({ tags: v })} placeholder="Type a tag, press Enter" /></Field>
              </div>
              <Field label="Notes"><Textarea aria-label="Notes" rows={4} value={cur.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
              <Field label="Acceptance criteria"><ListInput label="Criterion" value={cur.checklist} onChange={(v) => set({ checklist: v })} placeholder="Given … when … then …" addLabel="Add item" /></Field>
              <Button variant="ghost" className="justify-self-start text-destructive" onClick={() => removeTemplate(cur.id)}><Trash2 /> Delete template</Button>
            </Section>
          ) : <Section title="How templates work" className="content-start"><p className="text-sm text-muted-foreground">A template prefills a new task: the start of the title, priority, type, estimate, environment, people, tags, notes and acceptance criteria (never the project or dates). Choose Add template, fill it in, then pick it under Template when you create a task. There are no presets: templates are the ones you create.</p></Section>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
