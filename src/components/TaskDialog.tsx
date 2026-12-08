import { format, parseISO } from 'date-fns'
import { CalendarClock, CalendarDays, Flag, Folder, Megaphone, Plus, Server, Shapes, Timer, UserRound, UserRoundCheck, X, type LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { defaults, wouldCycle } from '@/lib/tasks'
import { GWT, tpl as fill } from '@/lib/templates'
import { TYPES, type Task } from '@/lib/types'
import { cn, fd } from '@/lib/utils'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Checkbox } from '@/components/ui/checkbox'
import { OptionList } from '@/components/ui/combobox'
import { ListInput } from '@/components/ui/list-input'
import { TagInput } from '@/components/ui/tag-input'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Section } from '@/components/ui/section'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { today } from './TaskCard'
import { TaskDetail } from './TaskDetail'

/** New task with the due date, project and environment already filled in. */
export const blank = (tasks: Task[], urgentDays: number): Task => ({
  id: crypto.randomUUID(), title: '', notes: '', status: 'backlog', priority: '', urgent: null, createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [], stakeholder: '', approver: '', checklist: [],
  dependsOn: [], links: [], tags: [], start: '', estimate: null, type: '', assignee: '', ...defaults(tasks, urgentDays, today()),
})

export type Editing = { task: Task; edit: boolean } | null

export function TaskDialog({ editing, onClose, onDuplicate }: { editing: Editing; onClose: () => void; onDuplicate: (t: Task) => void }) {
  return (
    <Dialog open={!!editing} onOpenChange={(o) => !o && onClose()}>
      {editing && <Body key={editing.task.id} task={editing.task} edit={editing.edit} onClose={onClose} onDuplicate={onDuplicate} />}
    </Dialog>
  )
}

function Body({ task, edit, onClose, onDuplicate }: { task: Task; edit: boolean; onClose: () => void; onDuplicate: (t: Task) => void }) {
  const [editMode, setEditMode] = useState(edit)
  const live = useStore((s) => s.tasks.find((x) => x.id === task.id))
  if (!editMode && live) return <TaskDetail task={live} onEdit={() => setEditMode(true)} onDuplicate={() => onDuplicate(live)} />
  return <Form task={live ?? task} onClose={onClose} onSaved={() => (live ? setEditMode(false) : onClose())} />
}

const SECTIONS = ['criteria', 'links', 'tags', 'depends'] as const
type Section = (typeof SECTIONS)[number]
const SECTION_LABEL: Record<Section, string> = { criteria: 'Acceptance criteria', links: 'Links', tags: 'Tags', depends: 'Depends on' }

const chipCls = 'inline-flex h-8 max-w-48 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

/** A property button that opens a small popover. Muted while empty; a function child gets `done` to close it after a choice. */
function Chip({ icon: Icon, label, value, children }: { icon: LucideIcon; label: string; value: string; children: React.ReactNode | ((done: () => void) => React.ReactNode) }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} className={cn(chipCls, !value && 'text-muted-foreground')}>
          <Icon className="size-4 shrink-0" /><span className="truncate">{value || label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">{typeof children === 'function' ? children(() => setOpen(false)) : children}</PopoverContent>
    </Popover>
  )
}

/** Known values first, or a new one; picking closes the popover. */
const Suggest = ({ value, options, onChange, done }: { value: string; options: string[]; onChange: (v: string) => void; done: () => void }) => (
  <OptionList options={options} value={value} onPick={(v) => { onChange(v); done() }} onClear={() => { onChange(''); done() }} />
)

function Group({ title, onRemove, children }: { title: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <Section title={title} action={<Button type="button" variant="ghost" size="icon" className="size-6" aria-label={`Hide ${title}`} onClick={onRemove}><X /></Button>}>
      {children}
    </Section>
  )
}

function Form({ task, onClose, onSaved }: { task: Task; onClose: () => void; onSaved: () => void }) {
  const { tasks, save, remove, settings, templates } = useStore()
  const [t, setT] = useState(task)
  const exists = tasks.some((x) => x.id === t.id) // t.id changes after Create more, so the form goes back to a new task
  const [tags, setTags] = useState(task.tags)
  const [links, setLinks] = useState(task.links)
  const [shown, setShown] = useState<Section[]>(() => SECTIONS.filter((k) => ({
    criteria: task.checklist.length > 0, links: task.links.length > 0, tags: task.tags.length > 0,
    depends: task.dependsOn.length > 0,
  })[k]))
  const [more, setMore] = useState(false) // "Create more"
  const title = useRef<HTMLInputElement>(null)
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }))
  const show = (k: Section) => setShown((x) => (x.includes(k) ? x : [...x, k]))
  const hide = (k: Section) => setShown((x) => x.filter((y) => y !== k))
  const others = tasks.filter((x) => x.id !== t.id && x.project === t.project) // dependencies stay inside one project
  const [dep, setDep] = useState('')
  const pickable = others
    .filter((o) => `${o.project} ${o.title}`.toLowerCase().includes(dep.toLowerCase()) || t.dependsOn.includes(o.id))
    .sort((x, y) => x.project.localeCompare(y.project) || x.title.localeCompare(y.title))
  const contacts = useStore((s) => s.contacts)
  const people = [...new Set([...Object.keys(contacts), ...tasks.flatMap((x) => [x.stakeholder, x.approver, x.assignee])].filter(Boolean))].sort()
  const projectCfg = useStore((s) => s.projects)
  const uniq = (k: 'project' | 'env') => [...new Set([...(k === 'project' ? Object.keys(projectCfg) : []), ...tasks.map((x) => x[k])].filter(Boolean))].sort()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!t.title.trim()) return
    save({ ...t, title: t.title.trim(), checklist: t.checklist.filter((c) => c.text.trim()), tags, links: links.map((l) => l.trim()).filter(Boolean) })
    if (exists) return onSaved()
    if (!more) return onClose()
    // Create more: keep where the next task belongs, clear what is specific to this one
    setT({ ...blank(useStore.getState().tasks, settings.urgentDays), project: t.project, env: t.env, priority: t.priority, due: t.due, start: t.start, type: t.type, assignee: t.assignee })
    setLinks([]); setTags([]); setShown((x) => x.filter((k) => k === 'tags')); setDep('')
    title.current?.focus()
  }
  const tpl = templates.length > 0 && !exists
  const apply = (id: string) => {
    const found = templates.find((x) => x.id === id)
    if (!found) return
    const tp = fill(found)
    set({ title: t.title || tp.title, notes: tp.notes, priority: tp.priority, type: tp.type, estimate: tp.estimate, assignee: tp.assignee, stakeholder: tp.stakeholder, approver: tp.approver, env: tp.env, urgent: tp.urgent, checklist: tp.checklist.filter(Boolean).map((text) => ({ id: crypto.randomUUID(), text, done: false })) })
    setTags(tp.tags)
    setShown((x) => [...new Set<Section>([...x, ...(tp.checklist.length ? ['criteria' as const] : []), ...(tp.tags.length ? ['tags' as const] : [])])])
  }
  const urgentLabel = t.urgent === null ? `Auto (${settings.urgentDays}d)` : t.urgent ? 'Urgent' : 'Not urgent'

  return (
    <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="flex-row items-center gap-3 px-6 pt-5 pb-1 pr-12">
        <DialogTitle className="text-sm font-medium text-muted-foreground">{exists ? 'Edit task' : 'New task'}</DialogTitle>
        {tpl && (
          <Select value="" onValueChange={apply}>
            <SelectTrigger size="sm" className="h-7 gap-1.5 rounded-md border-0 bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:bg-hover" aria-label="Template"><SelectValue placeholder="Template" /></SelectTrigger>
            <SelectContent>{templates.map((x) => <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>)}</SelectContent>
          </Select>
        )}
      </DialogHeader>
      <form onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.requestSubmit() } }} className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-6 py-2">
          <Section className="gap-0 p-3">
          <Input ref={title} autoFocus aria-label="Title" placeholder="Task title" value={t.title} onChange={(e) => set({ title: e.target.value })} required
            className="h-auto rounded-none border-0 bg-transparent px-0 py-1 text-xl shadow-none focus-visible:ring-0 md:text-xl" />
          <Textarea aria-label="Notes" placeholder="Add notes" rows={2} value={t.notes} onChange={(e) => set({ notes: e.target.value })}
            className="min-h-0 resize-none rounded-none border-0 bg-transparent px-0 py-1 shadow-none focus-visible:ring-0" />
          </Section>

          <Section title="Details" className="gap-2.5">
            <div className="grid gap-1.5 sm:grid-cols-[6rem_1fr] sm:items-center"><span className="text-xs text-muted-foreground">Schedule</span><div className="flex flex-wrap gap-2">
            <Chip icon={CalendarClock} label="Start date" value={fd(t.start)}>
              <Calendar mode="single" selected={t.start ? parseISO(t.start) : undefined} defaultMonth={t.start ? parseISO(t.start) : t.due ? parseISO(t.due) : undefined} disabled={t.due ? { after: parseISO(t.due) } : undefined} onSelect={(d) => set({ start: d ? format(d, 'yyyy-MM-dd') : '' })} />
              {t.start && <div className="mt-1 border-t pt-2"><Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => set({ start: '' })}>Clear</Button></div>}
            </Chip>
            <Chip icon={CalendarDays} label="Due date" value={fd(t.due)}>
              <Calendar mode="single" selected={t.due ? parseISO(t.due) : undefined} defaultMonth={t.due ? parseISO(t.due) : t.start ? parseISO(t.start) : undefined} disabled={t.start ? { before: parseISO(t.start) } : undefined} onSelect={(d) => set({ due: d ? format(d, 'yyyy-MM-dd') : '' })} />
              <div className="mt-1 flex items-center gap-2 border-t pt-2">
                <Select value={t.urgent === null ? 'auto' : t.urgent ? 'yes' : 'no'} onValueChange={(v) => set({ urgent: v === 'auto' ? null : v === 'yes' })}>
                  <SelectTrigger size="sm" className="h-8 flex-1" aria-label="Urgent"><SelectValue>{urgentLabel}</SelectValue></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto ({settings.urgentDays}d)</SelectItem>
                    <SelectItem value="yes">Urgent</SelectItem>
                    <SelectItem value="no">Not urgent</SelectItem>
                  </SelectContent>
                </Select>
                {t.due && <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => set({ due: '' })}>Clear</Button>}
              </div>
            </Chip>
            <Chip icon={Timer} label="Estimate" value={t.estimate === null ? '' : `${t.estimate}h`}>
              <label className="flex w-40 items-center gap-2 text-sm">
                <Input autoFocus type="number" min={0} step={0.5} className="h-8" aria-label="Estimate in hours" value={t.estimate ?? ''} onChange={(e) => set({ estimate: e.target.value === '' ? null : Math.max(0, +e.target.value) })} />hours
              </label>
            </Chip>
            </div></div>
            <div className="grid gap-1.5 sm:grid-cols-[6rem_1fr] sm:items-center"><span className="text-xs text-muted-foreground">Classification</span><div className="flex flex-wrap gap-2">
            <Chip icon={Flag} label="Priority" value={t.priority === 'high' ? 'High' : t.priority === 'low' ? 'Low' : ''}>
              <div className="grid w-36 gap-1">
                {([['high', 'High'], ['low', 'Low'], ['', 'None (Backlog)']] as const).map(([v, l]) => (
                  <button key={l} type="button" onClick={() => set({ priority: v })} className={cn('rounded-md px-2 py-1 text-left text-sm hover:bg-hover', t.priority === v && 'bg-secondary')}>{l}</button>
                ))}
              </div>
            </Chip>
            <Chip icon={Shapes} label="Type" value={TYPES.find((x) => x.id === t.type)?.label ?? ''}>
              <div className="grid w-36 gap-1">
                {[...TYPES, { id: '' as const, label: 'None' }].map((x) => (
                  <button key={x.label} type="button" onClick={() => set({ type: x.id })} className={cn('rounded-md px-2 py-1 text-left text-sm hover:bg-hover', t.type === x.id && 'bg-secondary')}>{x.label}</button>
                ))}
              </div>
            </Chip>
            <Chip icon={Folder} label="Project" value={t.project}>{(done) => <Suggest done={done} value={t.project} options={uniq('project')} onChange={(v) => set({ project: v, dependsOn: t.dependsOn.filter((id) => (tasks.find((x) => x.id === id)?.project ?? v) === v) })} />}</Chip>
            <Chip icon={Server} label="Environment" value={t.env}>{(done) => <Suggest done={done} value={t.env} options={uniq('env')} onChange={(v) => set({ env: v })} />}</Chip>
            </div></div>
            <div className="grid gap-1.5 sm:grid-cols-[6rem_1fr] sm:items-center"><span className="text-xs text-muted-foreground">People</span><div className="flex flex-wrap gap-2">
            <Chip icon={UserRound} label="Assignee" value={t.assignee}>{(done) => <Suggest done={done} value={t.assignee} options={people} onChange={(v) => set({ assignee: v })} />}</Chip>
            <Chip icon={Megaphone} label="Requested by" value={t.stakeholder}>{(done) => <Suggest done={done} value={t.stakeholder} options={people} onChange={(v) => set({ stakeholder: v })} />}</Chip>
            <Chip icon={UserRoundCheck} label="Approver" value={t.approver}>{(done) => <Suggest done={done} value={t.approver} options={people} onChange={(v) => set({ approver: v })} />}</Chip>
            </div></div>
          </Section>

          {shown.includes('criteria') && (
            <Group title="Acceptance criteria" onRemove={() => hide('criteria')}>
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
            </Group>
          )}
          {shown.includes('links') && (
            <Group title="Links" onRemove={() => hide('links')}>
              <ListInput label="Link" value={links} onChange={setLinks} placeholder="https://" addLabel="Add link" />
            </Group>
          )}
          {shown.includes('tags') && (
            <Group title="Tags" onRemove={() => hide('tags')}>
              <TagInput label="Tags" value={tags} onChange={setTags} suggestions={[...new Set(tasks.flatMap((x) => x.tags))]} placeholder="Type a tag, press Enter" />
            </Group>
          )}
          {shown.includes('depends') && (
            <Group title="Depends on" onRemove={() => hide('depends')}>
              <div className="max-h-40 overflow-y-auto text-sm">
                {others.length === 0 && <p className="px-2 py-1.5 text-muted-foreground">No other tasks in {t.project ? `project ${t.project}` : 'this project'} yet. Dependencies stay inside one project.</p>}
                {others.length > 6 && <Input value={dep} onChange={(e) => setDep(e.target.value)} placeholder="Filter" aria-label="Filter tasks" className="mb-1 h-8" />}
                {pickable.map((o) => {
                  const checked = t.dependsOn.includes(o.id)
                  const loop = !checked && wouldCycle(tasks, t.id, o.id)
                  return (
                    <label key={o.id} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-hover', loop && 'opacity-50')}>
                      <Checkbox checked={checked} disabled={loop}
                        onCheckedChange={(c) => set({ dependsOn: c ? [...t.dependsOn, o.id] : t.dependsOn.filter((d) => d !== o.id) })} />
                      <span className="min-w-0 flex-1 truncate">{o.project && <span className="text-muted-foreground">{o.project} · </span>}{o.title}</span>
                      {loop && <span className="text-xs text-muted-foreground">Would loop</span>}
                    </label>
                  )
                })}
              </div>
            </Group>
          )}

          {SECTIONS.some((k) => !shown.includes(k)) && (
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1 pb-1">
              <span className="mr-1 text-xs text-muted-foreground">Add</span>
              {SECTIONS.filter((k) => !shown.includes(k)).map((k) => (
                <Button key={k} type="button" variant="ghost" size="sm" className="h-7 rounded-md px-2 text-xs text-muted-foreground" onClick={() => show(k)}><Plus />{SECTION_LABEL[k]}</Button>
              ))}
            </div>
          )}
        </div>
        <DialogFooter className="items-center border-t px-6 py-3 sm:justify-between">
          {exists ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => { remove(t.id); onClose() }}>Delete</Button>
          ) : (
            <label className="flex items-center gap-2 text-sm text-muted-foreground"><Checkbox checked={more} onCheckedChange={(v) => setMore(!!v)} />Create more</label>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="rounded-xl" onClick={exists ? onSaved : onClose}>Cancel</Button>
            <Button type="submit" className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{exists ? 'Save' : 'Create'}</Button>
          </div>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
