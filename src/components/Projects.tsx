import { Pin, PinOff, Plus, Settings2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Combobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/lib/i18n'
import { blankProject, PALETTE, PALETTE_NAMES, PROJECT_STATUSES, projectStats, tint } from '@/lib/projects'
import { newRelease } from '@/lib/releases'
import type { ProjectConfig, Task } from '@/lib/types'
import { cn, fd } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Docs } from './Docs'
import { ProjectOverview } from './ProjectOverview'
import { TaskTable } from './TaskTable'
import { StatusChip, today } from './TaskCard'
import { Timeline } from './Timeline'
import { groupByWeek } from '@/lib/weeks'

type Tab = 'overview' | 'tasks' | 'docs' | 'timeline'
const NONE = '__none__' // pseudo project: tasks without a project

/** Planned / Active / Done as one click each. */
function StatusSeg({ value, onChange }: { value: ProjectConfig['status']; onChange: (v: ProjectConfig['status']) => void }) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={t('Status')} className="inline-flex rounded-xl border p-0.5">
      {PROJECT_STATUSES.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={value === s.id} onClick={() => onChange(s.id)}
          className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm', value === s.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-hover')}>
          <span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}
        </button>
      ))}
    </div>
  )
}

/** The project as a card in light and dark mode, so the colour is judged where it is used. */
function Preview({ name, c }: { name: string; c: ProjectConfig }) {
  const t = useT()
  const st = PROJECT_STATUSES.find((x) => x.id === c.status)!
  return (
    <div className="grid grid-cols-2 gap-2" aria-label={t('Preview')}>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={cn('rounded-xl p-2', dark ? 'bg-[#1c1c1f]' : 'bg-[#e9e9e6]')}>
          <div className="rounded-lg border-l-[3px] px-3 py-2 text-[#1c1c1e]" style={{ borderColor: c.color, background: tint(c.color, dark) }}>
            <p className="truncate text-sm font-medium">{name || t('Project name')}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4a4a50]"><span className="size-1.5 rounded-full" style={{ background: st.hex }} />{t(st.label)}{c.release && <span className="font-mono">· {c.release}</span>}</p>
          </div>
          <p className="mt-1 px-1 text-[11px] text-muted-foreground">{dark ? t('Dark mode') : t('Light mode')}</p>
        </div>
      ))}
    </div>
  )
}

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
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{isNew ? t('New project') : t('Configure project')}</DialogTitle></DialogHeader>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          <Preview name={title.trim()} c={c} />
          <div className={field}><Label htmlFor="pj-name">{t('Name')}</Label><Input id="pj-name" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={taken} />{taken && <p className="text-xs text-destructive">{t('A project with this name exists')}</p>}</div>
          <div className={field}><Label htmlFor="pj-desc">{t('Description')}</Label><Textarea id="pj-desc" rows={2} value={c.description} onChange={(e) => set('description', e.target.value)} /></div>
          <div className={field}><Label>{t('Status')}</Label><StatusSeg value={c.status} onChange={(v) => set('status', v)} /></div>
          <Field label={t('Release')} htmlFor="pj-rel"><Combobox id="pj-rel" value={c.release} options={releaseNames} onChange={(v) => set('release', v)} placeholder={t('Pick one or type a new version')} /></Field>
          <div className={field}>
            <Label>{t('Color')}</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Color')}>
              {PALETTE.map((p, i) => (
                <button type="button" key={p} role="radio" aria-checked={c.color === p} aria-label={PALETTE_NAMES[i]} title={PALETTE_NAMES[i]} onClick={() => set('color', p)}
                  className={cn('flex h-9 w-14 overflow-hidden rounded-lg border-l-[3px] ring-offset-2 ring-offset-background transition-shadow', c.color === p && 'ring-2 ring-foreground')} style={{ borderColor: p }}>
                  <span className="flex-1" style={{ background: tint(p, false) }} /><span className="flex-1" style={{ background: tint(p, true) }} />
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t('Left half: light mode. Right half: dark mode.')}</p>
          </div>
          <DialogFooter><Button type="submit" disabled={!ok} className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Save')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Pick existing tasks that have no project and move them into this one. */
function AddExisting({ project, open, onClose }: { project: string; open: boolean; onClose: () => void }) {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const patchMany = useStore((s) => s.patchMany)
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<Set<string>>(new Set())
  const shown = tasks.filter((x) => !x.project && x.title.toLowerCase().includes(q.toLowerCase())).sort((a, b) => +(a.status === 'done') - +(b.status === 'done'))
  const allOn = shown.length > 0 && shown.every((x) => pick.has(x.id))
  const toggle = (id: string) => setPick((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const close = () => { setQ(''); setPick(new Set()); onClose() }
  const add = () => { patchMany([...pick], (x) => ({ project, dependsOn: x.dependsOn }), `Project → ${project}`); close() }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{t('Add existing tasks')}</DialogTitle></DialogHeader>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search tasks')} aria-label={t('Search tasks')} />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={allOn} onCheckedChange={() => setPick(allOn ? new Set() : new Set(shown.map((x) => x.id)))} />{t('Select all shown')}
        </label>
        <ul className="grid max-h-80 gap-1 overflow-y-auto">
          {shown.map((x) => (
            <li key={x.id}>
              <label className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-sm hover-row">
                <Checkbox checked={pick.has(x.id)} onCheckedChange={() => toggle(x.id)} />
                <span className="min-w-0 flex-1 truncate">{x.title}</span>
                <StatusChip status={x.status} />
                {x.due && <span className="font-mono text-xs text-muted-foreground">{fd(x.due)}</span>}
              </label>
            </li>
          ))}
          {shown.length === 0 && <li className="px-2 py-4 text-sm text-muted-foreground">{t('No unassigned tasks')}</li>}
        </ul>
        <DialogFooter><Button disabled={pick.size === 0} onClick={add} className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Add {n} tasks', { n: pick.size })}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Projects: configure each one (colour, release), then see its tasks, links and timeline. Like a Jira epic, it summarises its tasks: progress and first/last date.. */
export function Projects({ onOpen, onCreate, sel, onSel, creating, onCreating }: { onOpen: (t: Task) => void; onCreate: (project: string) => void; sel: string; onSel: (p: string) => void; creating: boolean; onCreating: () => void }) {
  const t = useT()
  const { projects, saveProject } = useStore()
  const all = useVisible()
  const every = useStore((s) => s.tasks)
  const [tab, setTab] = useState<Tab>('overview')
  const [cfg, setCfg] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  useEffect(() => { if (creating) { setCfg(''); onCreating() } }, [creating]) // eslint-disable-line react-hooks/exhaustive-deps -- the sidebar's + opens the New project dialog once
  const loose = every.filter((x) => !x.project).length
  const names = useMemo(() => [...new Set([...Object.keys(projects), ...every.map((x) => x.project).filter(Boolean)])].sort(), [projects, every])
  const cur = names.includes(sel) || (sel === NONE && loose > 0) ? sel : names[0] ?? (loose > 0 ? NONE : '')
  const none = cur === NONE
  const proj = none ? '' : cur
  const mine = all.filter((x) => x.project === proj)
  const now = today()
  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label={t('Projects')} className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1">
        <Button variant="outline" className="mb-1 justify-start rounded-xl" onClick={() => setCfg('')}><Plus />{t('New project')}</Button>
        {names.map((n) => {
          const st = projectStats(every.filter((x) => x.project === n))
          return (
            <button key={n} onClick={() => onSel(n)} aria-current={n === cur} className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover-row', n === cur && 'bg-secondary')}>
              <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={projects[n] ? { background: projects[n].color } : undefined} />
              <span className="min-w-0 flex-1 truncate">{n}{!projects[n] && <span className="block text-xs text-muted-foreground">{t('Not configured')}</span>}</span>
              {projects[n] && <span className="size-1.5 shrink-0 rounded-full" title={t(PROJECT_STATUSES.find((x) => x.id === projects[n].status)!.label)} style={{ background: PROJECT_STATUSES.find((x) => x.id === projects[n].status)!.hex }} />}
              {projects[n]?.pinned && <Pin className="size-3 shrink-0 text-muted-foreground" aria-label={t('Pinned')} />}
              <span className="font-mono text-xs text-muted-foreground">{st.pct}%</span>
            </button>
          )
        })}
        {loose > 0 && (
          <button onClick={() => onSel(NONE)} aria-current={none} className={cn('mt-1 flex items-center gap-2 rounded-xl border-t px-3 py-2 text-left text-sm hover-row', none && 'bg-secondary')}>
            <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" />
            <span className="min-w-0 flex-1 truncate">{t('No project')}</span>
            <span className="font-mono text-xs text-muted-foreground">{loose}</span>
          </button>
        )}
        {names.length === 0 && loose === 0 && <p className="px-3 text-sm text-muted-foreground">{t('No projects yet. Create one, or add @Project to a task.')}</p>}
      </aside>
      {cur && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-lg font-medium"><span className="size-3 rounded-full" style={{ background: projects[cur]?.color ?? 'var(--muted-foreground)' }} />{none ? t('No project') : cur}</h2>
            <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
              <TabsList>{(['overview', 'tasks', 'docs', 'timeline'] as Tab[]).map((k) => <TabsTrigger key={k} value={k} className="capitalize">{t(k[0].toUpperCase() + k.slice(1))}</TabsTrigger>)}</TabsList>
            </Tabs>
            {!none && (
              <span className="ml-auto flex gap-2">
                <Button variant="outline" size="sm" className="rounded-xl" aria-pressed={!!projects[cur]?.pinned} title={t(projects[cur]?.pinned ? 'Unpin from sidebar' : 'Pin to sidebar')} onClick={() => saveProject(cur, { ...(projects[cur] ?? blankProject()), pinned: !projects[cur]?.pinned })}>
                  {projects[cur]?.pinned ? <PinOff /> : <Pin />}{t(projects[cur]?.pinned ? 'Unpin' : 'Pin')}
                </Button>
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setCfg(cur)}><Settings2 />{t('Configure')}</Button>
              </span>
            )}
          </div>
          <div key={cur + tab} className="no-enter grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {tab === 'overview' && <ProjectOverview tasks={mine} all={every} cfg={projects[cur]} project={cur} onOpen={onOpen} onTab={setTab} status={none ? undefined : <StatusSeg value={projects[cur]?.status ?? 'active'} onChange={(v) => saveProject(cur, { ...(projects[cur] ?? blankProject()), status: v })} />} />}
          {tab === 'tasks' && (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => onCreate(proj)}><Plus />{t('Add task')}</Button>
                {!none && loose > 0 && <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setAdding(true)}>{t('Add existing tasks')} ({loose})</Button>}
              </div>
              <TaskTable panel onOpen={onOpen} groups={groupByWeek(mine, now)} empty={t('No tasks in this project yet')} />
            </div>
          )}
          {tab === 'docs' && <Docs onOpen={onOpen} project={proj} />}
          {tab === 'timeline' && <Timeline onOpen={onOpen} project={proj} />}
          </div>
        </div>
      )}
      {!none && <AddExisting project={cur} open={adding} onClose={() => setAdding(false)} />}
      {cfg !== null && <ConfigDialog key={cfg} name={cfg} onClose={() => setCfg(null)} onSaved={onSel} />}
    </div>
  )
}
