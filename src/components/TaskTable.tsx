import { ChevronDown, ExternalLink, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Swap } from '@/components/ui/swap'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/lib/i18n'
import { releaseOf } from '@/lib/projects'
import { checklistProgress, quadrantOf } from '@/lib/tasks'
import { QUADRANTS, STATUSES, TYPES, type Status, type Task } from '@/lib/types'
import { cn, fd, transition } from '@/lib/utils'
import { useStore } from '@/store'
import { Count } from './Count'
import { DateField } from './DateField'
import { safe } from './linkKinds'
import { DueStamp, fmt, StatusChip, TagChip, today } from './TaskCard'

export type TableGroup = { key: string; label: string; current?: boolean; tasks: Task[] }

/** Jira-style side panel: the brief view of one task, edited in place. */
function Panel({ id, onClose, onOpen }: { id: string; onClose: () => void; onOpen: (t: Task) => void }) {
  const t = useT()
  const task = useStore((s) => s.tasks.find((x) => x.id === id))
  const patch = useStore((s) => s.patch)
  const setStatus = useStore((s) => s.setStatus)
  const projects = useStore((s) => s.projects)
  const all = useStore((s) => s.tasks)
  const contacts = useStore((s) => s.contacts)
  if (!task) return null
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort()
  const people = uniq([...Object.keys(contacts), ...all.flatMap((x) => [x.stakeholder, x.approver, x.assignee])])
  const pick = (key: 'assignee' | 'stakeholder' | 'approver' | 'env', options: string[]) => <Combobox className="h-8" label={t(key === 'env' ? 'Environment' : key === 'stakeholder' ? 'Stakeholder' : key === 'assignee' ? 'Assignee' : 'Approver')} value={task[key]} options={options} onChange={(v) => patch(task.id, { [key]: v })} placeholder="—" />
  const { done, total } = checklistProgress(task)
  const row = (label: string, v: React.ReactNode) => <div className="grid grid-cols-[6rem_1fr] items-center gap-2 text-sm"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="min-w-0">{v || <span className="text-muted-foreground">—</span>}</dd></div>
  return (
    <aside aria-label={t('Task details')} className="float animate-in rounded-2xl border border-section bg-card p-4 duration-200 fade-in slide-in-from-right-2 max-lg:fixed max-lg:inset-x-2 max-lg:bottom-2 max-lg:z-40 max-lg:max-h-[70vh] max-lg:overflow-y-auto lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:w-96 lg:shrink-0 lg:overflow-y-auto">
      <div className="mb-3 flex items-start gap-2">
        <h3 className="min-w-0 flex-1 text-base font-medium">{task.title}</h3>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={t('Close')} onClick={onClose}><X className="size-4" /></Button>
      </div>
      <dl className="grid gap-2.5">
        {row(t('Status'), (
          <Select value={task.status} onValueChange={(v) => setStatus(task.id, v as Status)}>
            <SelectTrigger size="sm" className="h-8 w-full" aria-label={t('Status')}><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}</span></SelectItem>)}</SelectContent>
          </Select>
        ))}
        {row(t('Priority'), (
          <Select value={task.priority || 'none'} onValueChange={(v) => patch(task.id, { priority: v === 'none' ? '' : (v as Task['priority']) })}>
            <SelectTrigger size="sm" className="h-8 w-full" aria-label={t('Priority')}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="high">{t('High')}</SelectItem><SelectItem value="low">{t('Low')}</SelectItem><SelectItem value="none">{t('None')}</SelectItem></SelectContent>
          </Select>
        ))}
        {row(t('Start'), <DateField className="h-8" label={t('Start')} value={task.start} onChange={(v) => patch(task.id, { start: v })} />)}
        {row(t('Due'), <DateField className="h-8" label={t('Due')} value={task.due} onChange={(v) => patch(task.id, { due: v })} />)}
        {row(t('Type'), (
          <Select value={task.type || 'none'} onValueChange={(v) => patch(task.id, { type: v === 'none' ? '' : (v as Task['type']) })}>
            <SelectTrigger size="sm" className="h-8 w-full" aria-label={t('Type')}><SelectValue /></SelectTrigger>
            <SelectContent>{TYPES.map((x) => <SelectItem key={x.id} value={x.id}>{t(x.label)}</SelectItem>)}<SelectItem value="none">{t('None')}</SelectItem></SelectContent>
          </Select>
        ))}
        {row(t('Estimate'), <Input type="number" min={0} step={0.5} className="h-8 font-mono" aria-label={t('Estimate in hours')} placeholder="—" value={task.estimate ?? ''} onChange={(e) => patch(task.id, { estimate: e.target.value === '' ? null : Math.max(0, +e.target.value) })} />)}
        {row(t('Assignee'), pick('assignee', people))}
        {row(t('Project'), <Combobox className="h-8" label={t('Project')} value={task.project} options={uniq([...Object.keys(projects), ...all.map((x) => x.project)])} placeholder="—" onChange={(v) => patch(task.id, { project: v, dependsOn: task.dependsOn.filter((id) => (all.find((x) => x.id === id)?.project ?? v) === v) })} />)}
        {row(t('Release'), releaseOf(task, projects))}
        {row(t('Environment'), pick('env', uniq(all.map((x) => x.env))))}
        {row(t('Stakeholder'), pick('stakeholder', people))}
        {row(t('Approver'), pick('approver', people))}
        {row(t('Tags'), task.tags.length > 0 && <span className="flex flex-wrap gap-1">{task.tags.map((g) => <TagChip key={g} tag={g} />)}</span>)}
        {row(t('Criteria'), total > 0 && <span className="font-mono text-xs">{done}/{total}</span>)}
      </dl>
      {task.notes && <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{task.notes}</p>}
      {task.links.length > 0 && (
        <ul className="mt-3 grid gap-1 text-sm">{task.links.slice(0, 5).map((l) => <li key={l} className="truncate">{safe(l) ? <a className="underline underline-offset-4" href={l} target="_blank" rel="noreferrer">{l.replace(/^https?:\/\//i, '')}</a> : l}</li>)}</ul>
      )}
      {task.history.length > 0 && (
        <ul className="mt-3 grid gap-1 border-t pt-3 text-xs text-muted-foreground">{task.history.slice(-3).reverse().map((h, i) => <li key={i} className="flex gap-2"><span className="shrink-0 font-mono">{fmt(h.at)}</span><span className="min-w-0 truncate">{h.text}</span></li>)}</ul>
      )}
      <Button variant="outline" className="mt-4 w-full rounded-xl" onClick={() => onOpen(task)}><ExternalLink />{t('Open full details')}</Button>
    </aside>
  )
}

function BulkBar({ ids, clear }: { ids: string[]; clear: () => void }) {
  const t = useT()
  const { patchMany, deleteMany, projects, tasks } = useStore()
  const names = useMemo(() => [...new Set([...Object.keys(projects), ...tasks.map((x) => x.project)].filter(Boolean))].sort(), [projects, tasks])
  const [tag, setTag] = useState('')
  const n = ids.length
  const sel = 'h-8 w-36'
  return (
    <div role="toolbar" aria-label={t('Bulk actions')} className="float fixed inset-x-4 bottom-4 z-40 flex flex-wrap lg:left-[504px] items-center gap-2 rounded-2xl border border-section bg-card-raised p-2 shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-200 motion-reduce:animate-none">
      <span className="px-2 text-sm font-medium"><Swap value={n}>{t('{n} selected', { n })}</Swap></span>
      <Select value="" onValueChange={(v) => patchMany(ids, { status: v as Status }, `${t('Status')} → ${t(STATUSES.find((s) => s.id === v)!.label)}`)}>
        <SelectTrigger className={sel} aria-label={t('Set status')}><SelectValue placeholder={t('Set status')} /></SelectTrigger>
        <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}</span></SelectItem>)}</SelectContent>
      </Select>
      <Select value="" onValueChange={(v) => patchMany(ids, { priority: v === 'none' ? '' : (v as 'high' | 'low') }, `${t('Priority')} → ${t(v === 'high' ? 'High' : v === 'low' ? 'Low' : 'None')}`)}>
        <SelectTrigger className={sel} aria-label={t('Set priority')}><SelectValue placeholder={t('Set priority')} /></SelectTrigger>
        <SelectContent><SelectItem value="high">{t('High')}</SelectItem><SelectItem value="low">{t('Low')}</SelectItem><SelectItem value="none">{t('None')}</SelectItem></SelectContent>
      </Select>
      <DateField className="h-8 w-36" label={t('Set due date')} placeholder={t('Set due date')} value="" onChange={(v) => v && patchMany(ids, { due: v }, `${t('Due')} → ${fd(v)}`)} />
      <Select value="" onValueChange={(v) => patchMany(ids, (x) => ({ project: v === '-' ? '' : v, dependsOn: x.dependsOn }), `${t('Project')} → ${v === '-' ? t('None') : v}`)}>
        <SelectTrigger className={sel} aria-label={t('Set project')}><SelectValue placeholder={t('Set project')} /></SelectTrigger>
        <SelectContent><SelectItem value="-">{t('None')}</SelectItem>{names.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
      </Select>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const g = tag.trim().replace(/^#/, ''); if (g) { patchMany(ids, (x) => ({ tags: x.tags.includes(g) ? x.tags : [...x.tags, g] }), `${t('Add tag')} #${g}`); setTag('') } }}>
        <Input className="h-8 w-28" value={tag} onChange={(e) => setTag(e.target.value)} placeholder={t('Add tag')} aria-label={t('Add tag')} />
      </form>
      <Button variant="ghost" size="sm" className="h-8 rounded-lg text-destructive hover:text-destructive" onClick={() => { if (confirm(t('Delete {n} tasks?', { n }))) { deleteMany(ids); clear() } }}><Trash2 />{t('Delete')}</Button>
      <Button variant="ghost" size="sm" className="ml-auto h-8 rounded-lg" onClick={clear}>{t('Clear selection')}</Button>
    </div>
  )
}

/** Grouped task table with row selection (shift-click ranges), bulk actions and, optionally, a side panel. */
export function TaskTable({ groups, onOpen, panel, empty }: { groups: TableGroup[]; onOpen: (t: Task) => void; panel?: boolean; empty?: string }) {
  const t = useT()
  const urgentDays = useStore((s) => s.settings.urgentDays)
  const projects = useStore((s) => s.projects)
  const now = today()
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [active, setActive] = useState<string | null>(null)
  const last = useRef<string | null>(null)
  const order = useMemo(() => groups.filter((g) => !closed.has(g.key)).flatMap((g) => g.tasks.map((x) => x.id)), [groups, closed])
  const live = useMemo(() => new Set(groups.flatMap((g) => g.tasks.map((x) => x.id))), [groups])
  const ids = [...sel].filter((id) => live.has(id)) // tasks that left the table (deleted, filtered out) drop out of the selection

  useEffect(() => {
    if (!active) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role=dialog]')) setActive(null) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [active])

  const toggle = (id: string, range: boolean) =>
    setSel((s) => {
      const n = new Set(s)
      if (range && last.current && order.includes(last.current)) {
        const [a, b] = [order.indexOf(last.current), order.indexOf(id)].sort((x, y) => x - y)
        const on = !s.has(id)
        order.slice(a, b + 1).forEach((x) => (on ? n.add(x) : n.delete(x)))
      } else n.has(id) ? n.delete(id) : n.add(id)
      last.current = id
      return n
    })
  const toggleGroup = (g: TableGroup) => setSel((s) => { const n = new Set(s); const all = g.tasks.every((x) => n.has(x.id)); g.tasks.forEach((x) => (all ? n.delete(x.id) : n.add(x.id))); return n })
  const open = (x: Task) => (panel ? setActive(x.id) : onOpen(x))
  const th = 'px-3 py-2 text-left text-xs font-normal text-muted-foreground'
  const total = groups.reduce((n, g) => n + g.tasks.length, 0)
  const allSel = total > 0 && ids.length === total

  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <div className="float overflow-x-auto rounded-2xl border border-section bg-card">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="border-b">
                <th className="w-10 px-3 py-2"><Checkbox className="rounded-[4px] border-2 border-foreground/50" aria-label={t('Select all')} checked={allSel ? true : ids.length > 0 ? 'indeterminate' : false} onCheckedChange={() => setSel(allSel ? new Set() : new Set(order))} /></th>
                <th className={cn(th, 'w-[38%] min-w-[12rem]')}>{t('Title')}</th><th className={cn(th, 'w-28')}>{t('Status')}</th><th className={cn(th, 'w-36 max-md:hidden')}>{t('Priority')}</th>
                <th className={cn(th, 'w-20')}>{t('Due')}</th><th className={cn(th, 'w-36 max-lg:hidden')}>{t('Project')}</th><th className={cn(th, 'w-32 max-xl:hidden')}>{t('Assignee')}</th><th className={cn(th, 'w-16 text-right max-2xl:hidden')}>{t('Est.')}</th><th className={cn(th, 'max-xl:hidden')}>{t('Tags')}</th>
              </tr>
            </thead>
            {groups.map((g) => {
              const all = g.tasks.length > 0 && g.tasks.every((x) => sel.has(x.id))
              const some = !all && g.tasks.some((x) => sel.has(x.id))
              return (
                <tbody key={g.key}>
                  <tr className="border-b bg-secondary/60">
                    <td className="px-3 py-1.5"><Checkbox className="rounded-[4px] border-2 border-foreground/50" aria-label={`${t('Select all')} ${t(g.label)}`} checked={all ? true : some ? 'indeterminate' : false} onCheckedChange={() => toggleGroup(g)} /></td>
                    <td colSpan={8} className="py-1.5">
                      <button onClick={() => transition(() => setClosed((c) => { const n = new Set(c); n.has(g.key) ? n.delete(g.key) : n.add(g.key); return n }))} aria-expanded={!closed.has(g.key)} className="flex items-center gap-2 font-medium">
                        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', closed.has(g.key) && '-rotate-90')} />
                        {t(g.label)}{g.current && <span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-normal text-background">{t('This week')}</span>}<Count n={g.tasks.length} />
                      </button>
                    </td>
                  </tr>
                  {!closed.has(g.key) && g.tasks.map((x) => {
                    const q = QUADRANTS.find((y) => y.id === quadrantOf(x, urgentDays, now))
                    const color = projects[x.project]?.color
                    return (
                      <tr key={x.id} tabIndex={0} aria-selected={sel.has(x.id)} data-active={active === x.id} onClick={() => open(x)}
                        onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter') open(x); if (e.key === ' ') { e.preventDefault(); toggle(x.id, e.shiftKey) } }}
                        className={cn('cursor-pointer border-b last:border-0 hover-row focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', sel.has(x.id) && 'bg-secondary/50', active === x.id && 'bg-secondary')}>
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}><Checkbox className="rounded-full" aria-label={`${t('Select')} ${x.title}`} checked={sel.has(x.id)} onClick={(e) => { e.stopPropagation(); toggle(x.id, e.shiftKey) }} /></td>
                        <td className="max-w-0 px-3 py-2"><span className={cn('block truncate', x.status === 'done' && 'text-muted-foreground line-through')}>{x.title}</span></td>
                        <td className="px-3 py-2"><StatusChip status={x.status} /></td>
                        <td className="px-3 py-2 max-md:hidden">{q ? <span className="flex items-center gap-1.5 text-xs"><span className={cn('size-2 rounded-full', q.dot)} />{t(q.hint)}</span> : <span className="text-xs text-muted-foreground">{t('To sort')}</span>}</td>
                        <td className="px-3 py-2"><DueStamp task={x} /></td>
                        <td className="px-3 py-2 max-lg:hidden">{x.project && <span className="flex items-center gap-1.5 text-xs"><span className="size-2 shrink-0 rounded-full bg-muted-foreground/40" style={color ? { background: color } : undefined} /><span className="truncate">{x.project}</span></span>}</td>
                        <td className="max-w-0 px-3 py-2 max-xl:hidden"><span className="block truncate text-xs">{x.assignee}</span></td>
                        <td className="px-3 py-2 text-right font-mono text-xs text-muted-foreground max-2xl:hidden">{x.estimate !== null && `${x.estimate}h`}</td>
                        <td className="px-3 py-2 max-xl:hidden"><span className="flex flex-wrap gap-1">{x.tags.slice(0, 3).map((g) => <TagChip key={g} tag={g} />)}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              )
            })}
          </table>
          {total === 0 && <p className="p-8 text-center text-sm text-muted-foreground">{empty ?? t('Nothing here')}</p>}
        </div>
        {ids.length > 0 && <><div className="h-24" /><BulkBar ids={ids} clear={() => setSel(new Set())} /></>}
      </div>
      {panel && active && live.has(active) && <Panel id={active} onClose={() => setActive(null)} onOpen={onOpen} />}
    </div>
  )
}
