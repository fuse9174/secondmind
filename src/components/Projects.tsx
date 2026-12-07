import { differenceInCalendarDays, parseISO } from 'date-fns'
import { ChevronDown, Plus, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/lib/i18n'
import { blankProject, epicGroups, PALETTE, projectStats } from '@/lib/projects'
import { newRelease } from '@/lib/releases'
import { STATUSES, type ProjectConfig, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { Links } from './Links'
import { TaskTable } from './TaskTable'
import { today } from './TaskCard'
import { Timeline } from './Timeline'
import { groupByWeek } from '@/lib/weeks'

type Tab = 'overview' | 'tasks' | 'epics' | 'links' | 'timeline'

function ConfigDialog({ name, onClose, onSaved }: { name: string | null; onClose: () => void; onSaved: (n: string) => void }) {
  const t = useT()
  const { projects, releases, tasks, saveProject, renameProject, saveRelease } = useStore()
  const isNew = name === ''
  const cur = name ? projects[name] ?? blankProject(PALETTE[Object.keys(projects).length % PALETTE.length]) : blankProject(PALETTE[Object.keys(projects).length % PALETTE.length])
  const [title, setTitle] = useState(name ?? '')
  const [c, setC] = useState<ProjectConfig>(cur)
  const set = <K extends keyof ProjectConfig>(k: K, v: ProjectConfig[K]) => setC((x) => ({ ...x, [k]: v }))
  const taken = title.trim() !== name && (!!projects[title.trim()] || tasks.some((x) => x.project === title.trim()))
  const ok = title.trim() !== '' && !taken
  const save = () => {
    const n = title.trim()
    if (!ok) return
    if (name && n !== name) renameProject(name, n)
    saveProject(n, c)
    if (c.release && !releases[c.release]) saveRelease(c.release, newRelease())
    onSaved(n); onClose()
  }
  const releaseNames = Object.keys(releases)
  const field = 'grid gap-1.5'
  return (
    <Dialog open={name !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isNew ? t('New project') : t('Configure project')}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); save() }}>
          <div className={field}><Label htmlFor="pj-name">{t('Name')}</Label><Input id="pj-name" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={taken} />{taken && <p className="text-xs text-destructive">{t('A project with this name exists')}</p>}</div>
          <div className={field}>
            <Label>{t('Color')}</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Color')}>
              {PALETTE.map((p) => <button type="button" key={p} role="radio" aria-checked={c.color === p} aria-label={p} onClick={() => set('color', p)} style={{ background: p }} className={cn('size-7 rounded-full ring-offset-2 ring-offset-background', c.color === p && 'ring-2 ring-foreground')} />)}
            </div>
          </div>
          <div className={field}><Label htmlFor="pj-desc">{t('Description')}</Label><Textarea id="pj-desc" rows={2} value={c.description} onChange={(e) => set('description', e.target.value)} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={field}><Label htmlFor="pj-owner">{t('Owner')}</Label><Input id="pj-owner" value={c.owner} onChange={(e) => set('owner', e.target.value)} /></div>
            <div className={field}>
              <Label>{t('Status')}</Label>
              <Select value={c.status} onValueChange={(v) => set('status', v as ProjectConfig['status'])}>
                <SelectTrigger aria-label={t('Status')}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="planned">{t('Planned')}</SelectItem><SelectItem value="active">{t('Active')}</SelectItem><SelectItem value="done">{t('Done')}</SelectItem></SelectContent>
              </Select>
            </div>
            <div className={field}><Label htmlFor="pj-start">{t('Start')}</Label><Input id="pj-start" type="date" value={c.start} onChange={(e) => set('start', e.target.value)} /></div>
            <div className={field}><Label htmlFor="pj-end">{t('End')}</Label><Input id="pj-end" type="date" value={c.end} onChange={(e) => set('end', e.target.value)} /></div>
          </div>
          <div className={field}>
            <Label htmlFor="pj-rel">{t('Release')}</Label>
            <Input id="pj-rel" list="pj-releases" value={c.release} onChange={(e) => set('release', e.target.value)} placeholder={t('Pick one or type a new version')} />
            <datalist id="pj-releases">{releaseNames.map((r) => <option key={r} value={r} />)}</datalist>
          </div>
          <DialogFooter><Button type="submit" disabled={!ok} className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Save')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Epics({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  const t = useT()
  const [open, setOpen] = useState<Set<string>>(new Set())
  const groups = epicGroups(tasks)
  if (!groups.length) return <p className="text-sm text-muted-foreground">{t('No tasks in this project yet')}</p>
  return (
    <ul className="grid gap-2">
      {groups.map((g) => {
        const pct = Math.round((g.done / g.tasks.length) * 100)
        const isOpen = open.has(g.epic)
        const counts = STATUSES.map((s) => [s, g.tasks.filter((x) => x.status === s.id).length] as const).filter(([, n]) => n)
        return (
          <li key={g.epic || '-'} className="rounded-2xl border border-section bg-card">
            <button className="grid w-full gap-2 p-3 text-left" aria-expanded={isOpen} onClick={() => transition(() => setOpen((o) => { const n = new Set(o); n.has(g.epic) ? n.delete(g.epic) : n.add(g.epic); return n }))}>
              <span className="flex items-center gap-2 text-sm font-medium"><ChevronDown className={cn('size-4 text-muted-foreground transition-transform', !isOpen && '-rotate-90')} />{g.epic || t('No epic')}<Count n={g.tasks.length} />
                <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">{g.done}/{g.tasks.length} · {pct}%</span></span>
              <span className="h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={g.epic || t('No epic')}><span className="block h-full rounded-full bg-foreground/70" style={{ width: `${pct}%` }} /></span>
              <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">{g.start && <span>{g.start}{g.end !== g.start && ` → ${g.end}`}</span>}{counts.map(([s, n]) => <span key={s.id}>{t(s.label)} {n}</span>)}</span>
            </button>
            {isOpen && <ul className="border-t">{g.tasks.map((x) => <li key={x.id}><button className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover-row" onClick={() => onOpen(x)}><span className={cn('min-w-0 flex-1 truncate', x.status === 'done' && 'text-muted-foreground line-through')}>{x.title}</span><span className="shrink-0 text-xs text-muted-foreground">{x.due}</span></button></li>)}</ul>}
          </li>
        )
      })}
    </ul>
  )
}

function Overview({ name, tasks, cfg }: { name: string; tasks: Task[]; cfg?: ProjectConfig }) {
  const t = useT()
  const releases = useStore((s) => s.releases)
  const st = projectStats(tasks)
  const now = today()
  const rel = cfg?.release ? releases[cfg.release] : undefined
  const left = rel?.deployDate ? differenceInCalendarDays(parseISO(rel.deployDate), parseISO(now)) : null
  const next = tasks.filter((x) => x.status !== 'done' && x.due).sort((a, b) => a.due.localeCompare(b.due))[0]
  const row = (k: string, v: React.ReactNode) => <div className="grid grid-cols-[7rem_1fr] gap-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd>{v || '—'}</dd></div>
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <section className="rounded-2xl border border-section bg-card p-4">
        <h3 className="text-base font-medium">{name}</h3>
        {cfg?.description && <p className="mt-1 text-sm text-muted-foreground">{cfg.description}</p>}
        <dl className="mt-3 grid gap-2">
          {row(t('Owner'), cfg?.owner)}{row(t('Status'), cfg && t(cfg.status === 'planned' ? 'Planned' : cfg.status === 'active' ? 'Active' : 'Done'))}
          {row(t('Dates'), cfg && (cfg.start || cfg.end) ? `${cfg.start || '…'} → ${cfg.end || '…'}` : '')}
          {row(t('Release'), cfg?.release && <>{cfg.release}{left !== null && <span className="text-muted-foreground"> · {left >= 0 ? t('in {n} days', { n: left }) : t('{n} days ago', { n: -left })}</span>}</>)}
          {row(t('Due next'), next && `${next.due} · ${next.title}`)}
        </dl>
      </section>
      <section className="rounded-2xl border border-section bg-card p-4">
        <p className="font-mono text-3xl tabular-nums">{st.pct}%</p>
        <p className="text-sm text-muted-foreground">{t('{done} of {total} tasks done', { done: st.done, total: st.total })}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={st.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('Progress')}><div className="h-full rounded-full bg-foreground/70" style={{ width: `${st.pct}%` }} /></div>
        <ul className="mt-3 grid gap-1 text-sm">{STATUSES.map((s) => <li key={s.id} className="flex justify-between"><span>{t(s.label)}</span><span className="font-mono text-muted-foreground">{tasks.filter((x) => x.status === s.id).length}</span></li>)}</ul>
      </section>
    </div>
  )
}

/** Projects: configure each one (colour, dates, release), then see its tasks, epics, links and timeline. */
export function Projects({ onOpen, onCreate }: { onOpen: (t: Task) => void; onCreate: (project: string) => void }) {
  const t = useT()
  const { projects } = useStore()
  const all = useVisible()
  const every = useStore((s) => s.tasks)
  const [sel, setSel] = useState('')
  const [tab, setTab] = useState<Tab>('overview')
  const [cfg, setCfg] = useState<string | null>(null)
  const names = useMemo(() => [...new Set([...Object.keys(projects), ...every.map((x) => x.project).filter(Boolean)])].sort(), [projects, every])
  const cur = names.includes(sel) ? sel : names[0] ?? ''
  const mine = all.filter((x) => x.project === cur)
  const now = today()
  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label={t('Projects')} className="grid content-start gap-1">
        <Button variant="outline" className="mb-1 justify-start rounded-xl" onClick={() => setCfg('')}><Plus />{t('New project')}</Button>
        {names.map((n) => {
          const st = projectStats(every.filter((x) => x.project === n))
          return (
            <button key={n} onClick={() => transition(() => setSel(n))} aria-current={n === cur} className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover-row', n === cur && 'bg-secondary')}>
              <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={projects[n] ? { background: projects[n].color } : undefined} />
              <span className="min-w-0 flex-1 truncate">{n}{!projects[n] && <span className="block text-xs text-muted-foreground">{t('Not configured')}</span>}</span>
              <span className="font-mono text-xs text-muted-foreground">{st.pct}%</span>
            </button>
          )
        })}
        {names.length === 0 && <p className="px-3 text-sm text-muted-foreground">{t('No projects yet. Create one, or add @Project to a task.')}</p>}
      </aside>
      {cur && (
        <div className="grid min-w-0 content-start gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-lg font-medium"><span className="size-3 rounded-full" style={{ background: projects[cur]?.color ?? 'var(--muted-foreground)' }} />{cur}</h2>
            <Tabs value={tab} onValueChange={(v) => transition(() => setTab(v as Tab))}>
              <TabsList>{(['overview', 'tasks', 'epics', 'links', 'timeline'] as Tab[]).map((k) => <TabsTrigger key={k} value={k} className="capitalize">{t(k[0].toUpperCase() + k.slice(1))}</TabsTrigger>)}</TabsList>
            </Tabs>
            <Button variant="outline" size="sm" className="ml-auto rounded-xl" onClick={() => setCfg(cur)}><Settings2 />{t('Configure')}</Button>
          </div>
          {tab === 'overview' && <Overview name={cur} tasks={mine} cfg={projects[cur]} />}
          {tab === 'tasks' && (
            <div className="grid gap-3">
              <div><Button size="sm" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => onCreate(cur)}><Plus />{t('Add task')}</Button></div>
              <TaskTable panel onOpen={onOpen} groups={groupByWeek(mine, now)} empty={t('No tasks in this project yet')} />
            </div>
          )}
          {tab === 'epics' && <Epics tasks={mine} onOpen={onOpen} />}
          {tab === 'links' && <Links onOpen={onOpen} project={cur} />}
          {tab === 'timeline' && <Timeline onOpen={onOpen} project={cur} />}
        </div>
      )}
      {cfg !== null && <ConfigDialog key={cfg} name={cfg} onClose={() => setCfg(null)} onSaved={setSel} />}
    </div>
  )
}
