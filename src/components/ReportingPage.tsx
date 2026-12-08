import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { CalendarClock, CalendarRange, FileText, FolderKanban } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/lib/i18n'
import { projectHealth, projectStats } from '@/lib/projects'
import { fmtHours } from '@/lib/report'
import { before, burnup, periodFor, periodKpis, risks, workload, type Period, type Point, type Span } from '@/lib/reporting'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { RangeField } from './RangeField'
import { HEALTH } from './ProjectOverview'
import { Count } from './Count'
import { today } from './TaskCard'

export type Reports = { daily: () => void; weekly: () => void; project: () => void; yearly: () => void }
const SPANS: [Span, string][] = [['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']]
const card = 'float min-w-0 rounded-2xl border border-section bg-card p-5'
const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n * 100)}%`)

/** Scope line (all tasks that existed) against the done line; the gap is what is left. One accent: done is the status green, scope stays neutral. */
function Burnup({ points }: { points: Point[] }) {
  const t = useT()
  const [at, setAt] = useState<number | null>(null)
  const W = 640, H = 230, L = 36, R = 64, T = 12, B = 26
  const max = Math.max(4, ...points.map((p) => p.scope)), top = Math.ceil(max / 4) * 4
  const t0 = parseISO(points[0].date).getTime(), t1 = parseISO(points.at(-1)!.date).getTime()
  const x = (d: string) => L + ((parseISO(d).getTime() - t0) / Math.max(1, t1 - t0)) * (W - L - R)
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const path = (k: 'scope' | 'done') => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p[k]).toFixed(1)}`).join('')
  const last = points.at(-1)!, p = at === null ? null : points[at]
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W
    setAt(points.reduce((best, q, i) => (Math.abs(x(q.date) - px) < Math.abs(x(points[best].date) - px) ? i : best), 0))
  }
  const label = (d: string) => format(parseISO(d), 'd MMM')
  return (
    <div>
      <p className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-muted-foreground" />{t('Scope')}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-emerald-600 dark:bg-emerald-400" />{t('Done')}</span>
      </p>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t('Burn-up')}: ${t('Scope')} ${last.scope}, ${t('Done')} ${last.done}`} className="h-auto w-full touch-none" onPointerMove={move} onPointerLeave={() => setAt(null)}>
          {[0, 1, 2, 3, 4].map((i) => <g key={i}><line x1={L} x2={W - R} y1={y((top * i) / 4)} y2={y((top * i) / 4)} className="stroke-foreground/10" /><text x={L - 6} y={y((top * i) / 4) + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">{(top * i) / 4}</text></g>)}
          {[...new Set([points[0].date, ...(x(points[points.length >> 1].date) - x(points[0].date) > 70 && x(last.date) - x(points[points.length >> 1].date) > 70 ? [points[points.length >> 1].date] : []), last.date])].map((d) => <text key={d} x={x(d)} y={H - 6} textAnchor={d === points[0].date ? 'start' : d === last.date ? 'end' : 'middle'} className="fill-muted-foreground font-mono text-[10px]">{label(d)}</text>)}
          <path d={path('scope')} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-muted-foreground" />
          <path d={path('done')} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-emerald-600 dark:stroke-emerald-400" />
          <text x={x(last.date) + 6} y={y(last.scope) + 3} className="fill-muted-foreground font-mono text-[10px]">{last.scope}</text>
          <text x={x(last.date) + 6} y={y(last.done) + 3} className="fill-emerald-700 font-mono text-[10px] dark:fill-emerald-300">{last.done}</text>
          {p && <g><line x1={x(p.date)} x2={x(p.date)} y1={T} y2={H - B} className="stroke-foreground/30" /><circle cx={x(p.date)} cy={y(p.scope)} r={4} className="fill-card stroke-muted-foreground" strokeWidth={2} /><circle cx={x(p.date)} cy={y(p.done)} r={4} className="fill-card stroke-emerald-600 dark:stroke-emerald-400" strokeWidth={2} /></g>}
        </svg>
        {p && (
          <div className="pointer-events-none absolute top-1 rounded-lg border bg-card-raised px-2 py-1 text-xs shadow-[var(--shadow-float)]" style={{ left: `${(x(p.date) / W) * 100}%`, transform: x(p.date) > W / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)' }}>
            <span className="font-mono text-muted-foreground">{label(p.date)}</span><br />{t('Scope')} <b className="font-mono">{p.scope}</b> · {t('Done')} <b className="font-mono">{p.done}</b>
          </div>
        )}
      </div>
    </div>
  )
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-xl border border-section bg-card-raised p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-mono text-2xl tracking-tight tabular-nums">{value}</p><p className="mt-0.5 text-xs text-muted-foreground">{note}</p></div>
}

function Bars({ rows, unit }: { rows: { key: string; label: string; n: number; note: string }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <ul className="grid gap-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[8rem_minmax(0,1fr)_minmax(0,auto)] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-foreground/70" style={{ width: `${(r.n / max) * 100}%` }} /></span>
          <span className="text-right font-mono text-xs text-muted-foreground">{r.note || `${r.n}${unit}`}</span>
        </li>
      ))}
    </ul>
  )
}

function TaskList({ title, tasks, onOpen, extra }: { title: string; tasks: { task: Task; text?: string }[]; onOpen: (t: Task) => void; extra?: (t: Task) => string }) {
  const t = useT()
  return (
    <div>
      <h4 className="mb-1 text-xs font-medium text-muted-foreground">{title}<Count n={tasks.length} /></h4>
      {tasks.length === 0 ? <p className="px-2 py-1 text-sm text-muted-foreground">{t('None')}</p> : (
        <ul>{tasks.slice(0, 4).map(({ task, text }, i) => (
          <li key={task.id + i}><button onClick={() => onOpen(task)} className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover-row"><span className="min-w-0 flex-1 truncate">{text ?? task.title}</span><span className="shrink-0 font-mono text-xs text-muted-foreground">{extra?.(task) ?? ''}</span></button></li>
        ))}{tasks.length > 4 && <li className="px-2 py-1 text-xs text-muted-foreground">+{tasks.length - 4}</li>}</ul>
      )}
    </div>
  )
}

/** Reporting landing: status snapshot, delivery numbers, workload, risks and decisions, and the shareable reports. */
export function ReportingPage({ onOpen, onProject, reports }: { onOpen: (t: Task) => void; onProject: (name: string) => void; reports: Reports }) {
  const t = useT()
  const tasks = useVisible()
  const every = useStore((s) => s.tasks)
  const projects = useStore((s) => s.projects)
  const releases = useStore((s) => s.releases)
  const staleDays = useStore((s) => s.settings.staleDays)
  const now = today()
  const [span, setSpan] = useState<Span | 'custom'>('quarter')
  const [custom, setCustom] = useState<Period>(() => periodFor('quarter', now))
  const p = span === 'custom' ? custom : periodFor(span, now)
  const prev = before(p)
  const k = useMemo(() => periodKpis(tasks, p), [tasks, p.start, p.end]) // eslint-disable-line react-hooks/exhaustive-deps -- p is rebuilt each render
  const kp = useMemo(() => periodKpis(tasks, prev), [tasks, prev.start, prev.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const upto = p.end > now && p.start <= now ? { start: p.start, end: now } : p // the chart stops at today
  const points = useMemo(() => burnup(tasks, upto), [tasks, upto.start, upto.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const load = useMemo(() => workload(tasks), [tasks])
  const rk = useMemo(() => risks(tasks, every, now, staleDays, p), [tasks, every, now, staleDays, p.start, p.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const names = [...new Set(tasks.map((x) => x.project).filter(Boolean))].sort()
  const rows = names.map((n) => {
    const mine = tasks.filter((x) => x.project === n), all = every.filter((x) => x.project === n)
    const open = mine.filter((x) => x.status !== 'done')
    const next = open.map((x) => x.due).filter((d) => d >= now).sort()[0] ?? ''
    const deploy = releases[projects[n]?.release ?? '']?.deployDate ?? ''
    return { n, h: projectHealth(mine, every, now, staleDays), st: projectStats(all), open: open.length, next, deploy }
  })
  const delta = (a: number, b: number) => (a === b ? t('same as previous period') : t('{n} vs previous period', { n: `${a > b ? '+' : '−'}${Math.abs(a - b)}` }))
  const days = differenceInCalendarDays(parseISO(p.end), parseISO(p.start)) + 1
  const lib: [typeof FileText, string, string, () => void][] = [
    [CalendarClock, 'Daily summary', 'What changed on one day, one sentence per task', reports.daily],
    [CalendarRange, 'Weekly status', 'Done, in progress, blocked and next up, ready for a status email', reports.weekly],
    [FolderKanban, 'Project report', 'One project with its tasks and dependencies, as Markdown', reports.project],
    [FileText, 'Yearly report', 'Completed work, review numbers and highlights, as Excel or print', reports.yearly],
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={span} onValueChange={(v) => setSpan(v as Span)}>
          <TabsList>{SPANS.map(([v, l]) => <TabsTrigger key={v} value={v}>{t(l)}</TabsTrigger>)}</TabsList>
        </Tabs>
        <RangeField className="w-full sm:w-[26rem]" label={t('Period')} start={p.start} end={p.end} onChange={(s, e) => { if (s) { setCustom({ start: s, end: e || s }); setSpan('custom') } }} />
        <span className="text-xs text-muted-foreground">{t('{n} days, compared with the previous {n} days', { n: days })}</span>
      </div>

      <section aria-label={t('Delivery')} className={cn(card, 'grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        <div className="min-w-0"><h3 className="mb-3 text-base font-medium">{t('Burn-up')}<span className="ml-2 text-xs font-normal text-muted-foreground">{t('tasks that existed, and tasks finished')}</span></h3><Burnup points={points} /></div>
        <div className="grid min-w-0 grid-cols-2 content-start gap-3">
          <Tile label={t('Finished')} value={String(k.throughput)} note={delta(k.throughput, kp.throughput)} />
          <Tile label={t('On time')} value={pct(k.onTime)} note={t('finished by the due date')} />
          <Tile label={t('Median cycle time')} value={k.medianHours === null ? '–' : fmtHours(k.medianHours)} note={t('start to finish')} />
          <Tile label={t('Hours finished')} value={`${k.doneHours}h`} note={t('{n}h still open', { n: k.plannedHours })} />
        </div>
      </section>

      <section aria-label={t('Portfolio status')} className={card}>
        <h3 className="mb-3 text-base font-medium">{t('Portfolio status')}<Count n={rows.length} /></h3>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t('No projects yet. Create one, or add @Project to a task.')}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">{['Project', 'Health', 'Progress', 'Open', 'Overdue', 'Next due', 'Release'].map((h, i) => <th key={h} className={cn('px-3 py-2 font-normal', i >= 3 && i <= 4 && 'text-right')}>{t(h)}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.n} className="border-t hover-row">
                    <td className="min-w-40 px-3 py-2"><button onClick={() => onProject(r.n)} className="flex max-w-full items-center gap-2 text-left hover:underline hover:underline-offset-4"><span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={projects[r.n] ? { background: projects[r.n].color } : undefined} /><span className="truncate">{r.n}</span></button></td>
                    <td className="px-3 py-2"><span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cn('size-2 rounded-full', HEALTH[r.h.level].dot)} />{t(HEALTH[r.h.level].label)}</span></td>
                    <td className="px-3 py-2"><span className="flex items-center gap-2"><span className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-emerald-600" style={{ width: `${r.st.pct}%` }} /></span><span className="font-mono text-xs text-muted-foreground">{r.st.pct}%</span></span></td>
                    <td className="px-3 py-2 text-right font-mono text-xs">{r.open}</td>
                    <td className={cn('px-3 py-2 text-right font-mono text-xs', r.h.overdue > 0 && 'text-destructive')}>{r.h.overdue}</td>
                    <td className="px-3 py-2 font-mono text-xs whitespace-nowrap text-muted-foreground">{r.next && format(parseISO(r.next), 'EEE, d MMM yyyy')}</td>
                    <td className="px-3 py-2 font-mono text-xs whitespace-nowrap text-muted-foreground">{r.deploy && format(parseISO(r.deploy), 'EEE, d MMM yyyy')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <section aria-label={t('Workload')} className={card}>
          <h3 className="mb-3 text-base font-medium">{t('Workload')}<span className="ml-2 text-xs font-normal text-muted-foreground">{t('open work by assignee')}</span></h3>
          {load.length === 0 ? <p className="text-sm text-muted-foreground">{t('Nothing open')}</p> : (
            <Bars unit="h" rows={load.slice(0, 8).map((l) => ({ key: l.name, label: l.name || t('Unassigned'), n: l.hours || l.count, note: `${l.hours}h · ${l.count} ${t('tasks')}${l.unestimated ? ` (${l.unestimated} ${t('no estimate')})` : ''}` }))} />
          )}
        </section>
        <section aria-label={t('Risks and decisions')} className={cn(card, 'grid grid-cols-[minmax(0,1fr)] content-start gap-3')}>
          <h3 className="text-base font-medium">{t('Risks and decisions')}</h3>
          <TaskList title={t('Overdue')} tasks={rk.overdue.map((task) => ({ task }))} onOpen={onOpen} extra={(x) => `${differenceInCalendarDays(parseISO(now), parseISO(x.due))}d`} />
          <TaskList title={t('Blocked')} tasks={rk.blocked.map((task) => ({ task }))} onOpen={onOpen} />
          <TaskList title={t('Open questions')} tasks={rk.questions} onOpen={onOpen} extra={() => ''} />
          <TaskList title={t('Decisions in this period')} tasks={rk.decisions} onOpen={onOpen} extra={() => ''} />
        </section>
      </div>

      <section aria-label={t('Reports')} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {lib.map(([Icon, title, desc, open]) => (
          <div key={title} className={cn(card, 'flex flex-col gap-2 p-4')}>
            <Icon className="size-5 text-muted-foreground" />
            <h3 className="text-sm font-medium">{t(title)}</h3>
            <p className="text-xs text-muted-foreground">{t(desc)}</p>
            <Button variant="outline" size="sm" className="mt-auto w-fit rounded-xl" onClick={open}>{t('Open')}</Button>
          </div>
        ))}
      </section>
    </div>
  )
}
