import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ArrowRight } from 'lucide-react'
import { useMemo } from 'react'
import { typeOf } from '@/lib/docs'
import { useT } from '@/lib/i18n'
import { daysToDeploy } from '@/lib/releases'
import { projectHealth, projectSpan, projectStats } from '@/lib/projects'
import { isBlocked, isStale } from '@/lib/tasks'
import { hue, initials, people } from '@/lib/timeline'
import { STATUSES, type ProjectConfig, type Task } from '@/lib/types'
import { cn, fd } from '@/lib/utils'
import { useStore } from '@/store'
import { today } from './TaskCard'

const SEG = (['done', 'inprogress', 'waiting', 'backlog'] as const).map((id) => STATUSES.find((s) => s.id === id)!)
export const HEALTH = {
  empty: { label: 'No tasks yet', dot: 'bg-muted-foreground/50' }, done: { label: 'Complete', dot: 'bg-emerald-600' }, ok: { label: 'On track', dot: 'bg-emerald-600' },
  risk: { label: 'At risk', dot: 'bg-q3-dot' }, off: { label: 'Off track', dot: 'bg-destructive' },
} as const

function Card({ title, count, className, children }: { title: string; count?: number; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('min-w-0 panel rounded-2xl border border-section p-4', className)}>
      <h3 className="mb-3 text-sm font-medium">{title}{count !== undefined && <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">({count})</span>}</h3>
      {children}
    </section>
  )
}
const Row = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover-row">{children}</button>
)
const Empty = ({ children }: { children: React.ReactNode }) => <p className="px-2 py-1 text-sm text-muted-foreground">{children}</p>

/** What you want to know about a project at a glance: health, progress, what is next and stuck, dates, people, recent changes. */
export function ProjectOverview({ tasks, all, cfg, project, status, onOpen, onTab }: { tasks: Task[]; all: Task[]; cfg?: ProjectConfig; project: string; status?: React.ReactNode; onOpen: (t: Task) => void; onTab: (tab: 'tasks' | 'docs') => void }) {
  const t = useT()
  const releases = useStore((s) => s.releases)
  const staleDays = useStore((s) => s.settings.staleDays)
  const docs = useStore((s) => s.docs)
  const docTypes = useStore((s) => s.docTypes)
  const pinned = Object.entries(docs).filter(([, d]) => d.pinned && d.project === project)
  const now = today()
  const st = projectStats(tasks)
  const h = projectHealth(tasks, all, now, staleDays)
  const span = projectSpan(tasks)
  const open = tasks.filter((x) => x.status !== 'done')
  const color = cfg?.color ?? 'var(--muted-foreground)'
  const next = open.filter((x) => x.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5)
  const attention = open.flatMap((x) => {
    const why = x.due && x.due < now ? 'Overdue' : isBlocked(x, all) ? 'Blocked' : isStale(x, staleDays, now) ? 'Waiting too long' : ''
    return why ? [{ task: x, why }] : []
  }).slice(0, 5)
  const who = useMemo(() => {
    const m = new Map<string, number>()
    for (const x of tasks) for (const n of people(x)) m.set(n, (m.get(n) ?? 0) + (x.status === 'done' ? 0 : 1))
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6)
  }, [tasks])
  const envs = useMemo(() => [...new Set(tasks.map((x) => x.env).filter(Boolean))].sort().map((e) => { const l = tasks.filter((x) => x.env === e); return { e, n: l.length, d: l.filter((x) => x.status === 'done').length } }), [tasks])
  const tags = useMemo(() => { const m = new Map<string, number>(); for (const x of tasks) for (const g of x.tags) m.set(g, (m.get(g) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8) }, [tasks])
  const recent = useMemo(() => tasks.flatMap((x) => x.history.map((e) => ({ at: e.at, text: `${x.title}: ${e.kind ? e.text : e.text}`, task: x }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5), [tasks])
  const total = span.start && span.end ? Math.max(1, differenceInCalendarDays(parseISO(span.end), parseISO(span.start))) : 0
  const elapsed = total ? Math.min(100, Math.max(0, (differenceInCalendarDays(parseISO(now), parseISO(span.start)) / total) * 100)) : 0
  const left = span.end ? differenceInCalendarDays(parseISO(span.end), parseISO(now)) : null
  const rel = cfg?.release ? releases[cfg.release] : undefined
  const deploy = rel ? daysToDeploy(rel, now) : null
  const reasons = [h.overdue && t('{n} overdue', { n: h.overdue }), h.blocked && t('{n} blocked', { n: h.blocked }), h.stale && t('{n} waiting too long', { n: h.stale })].filter(Boolean).join(' · ')
  const C = 2 * Math.PI * 30
  const kpi = (label: string, n: number, bad = false) => (
    <button onClick={() => onTab('tasks')} className="panel rounded-2xl border border-section px-4 py-3 text-left hover-row">
      <span className="block text-sm text-muted-foreground">{label}</span>
      <span className={cn('mt-1 block font-mono text-3xl tabular-nums', bad && n > 0 && 'text-destructive')}>{n}</span>
    </button>
  )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 min-[1400px]:grid-cols-12">
      <section className="relative overflow-hidden rounded-2xl border border-section p-5 pl-6 min-[1400px]:col-span-12" style={{ background: `color-mix(in oklab, ${color} 8%, color-mix(in oklab, var(--card) calc(max(var(--panel-a, 1), var(--panel-floor, 0)) * 100%), transparent))` }}>
        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <p className={cn('min-w-0 flex-1 basis-64 text-sm', cfg?.description ? '' : 'text-muted-foreground')}>{cfg?.description || (cfg ? t('Add a description in Configure') : t('Tasks that belong to no project yet'))}</p>
          {status}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="relative size-[72px] shrink-0" role="progressbar" aria-valuenow={st.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('Progress')}>
            <svg viewBox="0 0 72 72" className="-rotate-90" aria-hidden>
              <circle cx="36" cy="36" r="30" fill="none" strokeWidth="7" className="stroke-foreground/10" />
              <circle cx="36" cy="36" r="30" fill="none" strokeWidth="7" strokeLinecap="round" stroke={color} strokeDasharray={`${(C * st.pct) / 100} ${C}`} />
            </svg>
            <span className="absolute inset-0 grid place-items-center font-mono text-lg tabular-nums">{st.pct}%</span>
          </div>
          <div className="min-w-0 flex-1 basis-64">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-2 font-medium"><span className={cn('size-2.5 rounded-full', HEALTH[h.level].dot)} />{t(HEALTH[h.level].label)}</span>
              {reasons && <span className="text-muted-foreground">{reasons}</span>}
              <span className="ml-auto font-mono text-xs text-muted-foreground">{t('{done} of {total} tasks done', { done: st.done, total: st.total })}</span>
            </p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
              {SEG.map((s) => { const n = tasks.filter((x) => x.status === s.id).length; return n ? <span key={s.id} title={`${n} ${t(s.label)}`} style={{ flex: n, background: s.hex }} /> : null })}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">{SEG.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}<span className="font-mono">{tasks.filter((x) => x.status === s.id).length}</span></span>)}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 min-[1400px]:col-span-12 min-[1400px]:grid-cols-4">
        {kpi(t('Open'), st.open)}{kpi(t('Overdue'), h.overdue, true)}{kpi(t('Blocked or waiting'), h.blocked + h.stale)}{kpi(t('Due in 7 days'), h.dueWeek)}
      </div>

      <Card title={t('Next up')} className="min-[1400px]:col-span-7">
        {next.length === 0 ? <Empty>{t('Nothing due')}</Empty> : next.map((x) => (
          <Row key={x.id} onClick={() => onOpen(x)}>
            <span className={cn('size-2 shrink-0 rounded-full', STATUSES.find((s) => s.id === x.status)!.dot)} />
            <span className="min-w-0 flex-1 truncate">{x.title}</span>
            <span className={cn('font-mono text-xs', x.due < now ? 'text-destructive' : 'text-muted-foreground')}>{fd(x.due)}</span>
          </Row>
        ))}
      </Card>
      <Card title={t('Needs attention')} count={attention.length} className="min-[1400px]:col-span-5">
        {attention.length === 0 ? <Empty>{t('Nothing in the way.')}</Empty> : attention.map(({ task: x, why }) => (
          <Row key={x.id} onClick={() => onOpen(x)}>
            <span className="min-w-0 flex-1 truncate">{x.title}</span>
            <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-xs', why === 'Overdue' ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-muted-foreground')}>{t(why)}</span>
          </Row>
        ))}
      </Card>

      <Card title={t('Schedule')} className="min-[1400px]:col-span-7">
        {total ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 font-mono text-sm"><span className="whitespace-nowrap">{fd(span.start)}</span><ArrowRight className="size-3.5 text-muted-foreground" aria-hidden /><span className="whitespace-nowrap">{fd(span.end)}</span>
              <span className="ml-auto font-sans text-xs text-muted-foreground">{left !== null && (left >= 0 ? t('{n} days left', { n: left }) : t('ended {n} days ago', { n: -left }))}</span></div>
            <div className="relative mt-3 h-1.5 rounded-full bg-secondary" role="img" aria-label={t('Time elapsed')}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/30" style={{ width: `${elapsed}%` }} />
              <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: `${elapsed}%` }} title={t('Today')} />
            </div>
          </>
        ) : <Empty>{t('No dates yet')}</Empty>}
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-3 text-sm">
          <span className="text-muted-foreground">{t('Release')}</span>
          {cfg?.release ? <><span className="font-medium">{cfg.release}</span>{rel?.closedAt ? <span className="text-muted-foreground">· {t('Released')} {fd(rel.closedAt)}</span> : deploy !== null && <span className="text-muted-foreground">· {deploy >= 0 ? t('deploys in {n} days', { n: deploy }) : t('deployed {n} days ago', { n: -deploy })}</span>}</> : <span className="text-muted-foreground">{t('No release')}</span>}
        </p>
      </Card>
      <Card title={t('People')} count={who.length} className="min-[1400px]:col-span-5">
        {who.length === 0 ? <Empty>{t('Nobody named yet')}</Empty> : who.map(([n, c]) => (
          <div key={n} className="flex h-9 items-center gap-2 px-2 text-sm">
            <i style={{ background: `hsl(${hue(n)} 38% 46%)` }} className="grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white not-italic">{initials(n)}</i>
            <span className="min-w-0 flex-1 truncate">{n}</span>
            <span className="font-mono text-xs text-muted-foreground">{t('{n} open', { n: c })}</span>
          </div>
        ))}
      </Card>

      <Card title={t('Where the work sits')} className="min-[1400px]:col-span-7">
        {envs.length === 0 && tags.length === 0 ? <Empty>{t('No environments or tags yet')}</Empty> : (
          <>
            <ul className="grid gap-2">
              {envs.map((e) => (
                <li key={e.e} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 px-2 text-sm">
                  <span className="truncate">{e.e}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-secondary"><span className="block h-full bg-emerald-600" style={{ width: `${(e.d / e.n) * 100}%` }} /></span>
                  <span className="font-mono text-xs text-muted-foreground">{e.d}/{e.n}</span>
                </li>
              ))}
            </ul>
            {tags.length > 0 && <p className={cn('flex flex-wrap gap-1.5 px-2', envs.length > 0 && 'mt-3 border-t pt-3')}>{tags.map(([g, n]) => <span key={g} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">#{g}<span className="ml-1 font-mono">{n}</span></span>)}</p>}
          </>
        )}
      </Card>
      {pinned.length > 0 && (
        <Card title={t('Pinned docs')} count={pinned.length} className="min-[1400px]:col-span-12">
          {pinned.map(([url, d]) => (
            <a key={url} href={/^https?:/i.test(url) ? url : undefined} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover-row">
              <span className="min-w-0 flex-1 truncate">{d.title || url.replace(/^https?:\/\//i, '')}</span>
              <span className="text-xs text-muted-foreground">{t(typeOf(docTypes, d.type).label)}</span>
            </a>
          ))}
        </Card>
      )}
      <Card title={t('Recent activity')} className="min-[1400px]:col-span-5">
        {recent.length === 0 ? <Empty>{t('No changes yet')}</Empty> : recent.map((r, i) => (
          <Row key={i} onClick={() => onOpen(r.task)}>
            <span className="w-24 shrink-0 font-mono text-xs text-muted-foreground">{format(new Date(r.at), 'MM/dd HH:mm')}</span>
            <span className="min-w-0 flex-1 truncate">{r.text}</span>
          </Row>
        ))}
      </Card>
    </div>
  )
}
