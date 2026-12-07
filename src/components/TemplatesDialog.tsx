import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Section } from '@/components/ui/section'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { Template } from '@/lib/templates'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'

const split = (s: string, sep: RegExp) => s.split(sep).map((x) => x.trim()).filter(Boolean)

/** Edit the task templates offered in the New task dialog. Changes save as you type. */
export function TemplatesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { templates, saveTemplate, removeTemplate } = useStore()
  const [sel, setSel] = useState('')
  const [tags, setTags] = useState<Record<string, string>>({}) // raw text while typing, so commas survive
  const [items, setItems] = useState<Record<string, string>>({})
  const cur = templates.find((t) => t.id === sel) ?? templates[0]
  const set = (p: Partial<Template>) => cur && saveTemplate({ ...cur, ...p })
  const add = () => {
    const id = crypto.randomUUID()
    saveTemplate({ id, label: 'New template', title: '', notes: '', checklist: [], tags: [], priority: '' })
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
                <div className="grid gap-1.5"><Label>Name</Label><Input aria-label="Name" value={cur.label} onChange={(e) => set({ label: e.target.value })} /></div>
                <div className="grid gap-1.5"><Label>Title starts with</Label><Input aria-label="Title starts with" value={cur.title} onChange={(e) => set({ title: e.target.value })} placeholder="Analyse: " /></div>
                <div className="grid gap-1.5">
                  <Label>Priority</Label>
                  <Select value={cur.priority || 'none'} onValueChange={(v) => set({ priority: v === 'none' ? '' : (v as Template['priority']) })}>
                    <SelectTrigger className="w-full" aria-label="Priority"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="none">None (Backlog)</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="low">Low</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5"><Label>Tags</Label><Input aria-label="Tags" value={tags[cur.id] ?? cur.tags.join(', ')} onChange={(e) => { setTags({ ...tags, [cur.id]: e.target.value }); set({ tags: split(e.target.value, /,/).map((x) => x.replace(/^#/, '')) }) }} placeholder="Comma separated" /></div>
              </div>
              <div className="grid gap-1.5"><Label>Notes</Label><Textarea aria-label="Notes" rows={4} value={cur.notes} onChange={(e) => set({ notes: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>Acceptance criteria</Label><Textarea aria-label="Acceptance criteria" rows={4} value={items[cur.id] ?? cur.checklist.join('\n')} onChange={(e) => { setItems({ ...items, [cur.id]: e.target.value }); set({ checklist: split(e.target.value, /\n/) }) }} placeholder="One item per line" /></div>
              <Button variant="ghost" className="justify-self-start text-destructive" onClick={() => removeTemplate(cur.id)}><Trash2 /> Delete template</Button>
            </Section>
          ) : <Section title="How templates work" className="content-start"><p className="text-sm text-muted-foreground">A template prefills a new task: the start of the title, priority, tags, notes and acceptance criteria. Choose Add template, fill it in, then pick it under Template when you create a task. There are no presets: templates are the ones you create.</p></Section>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
