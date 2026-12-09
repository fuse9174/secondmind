import { addDays, format, parseISO } from 'date-fns'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, Clock, Hourglass, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Hint } from '@/components/ui/tooltip'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SERIES, WEEKS, type Dash, type Series, type WidgetId } from '@/lib/dashboard'
import { useT } from '@/lib/i18n'
import { computeStats, weeklyFlow, type Group } from '@/lib/tasks'
import { QUADRANTS, STATUSES } from '@/lib/types'

const SEG = (['done', 'inprogress', 'waiting', 'backlog'] as const).map((id) => STATUSES.find((s) => s.id === id)!)
import { cn, fd } from '@/lib/utils'
import { Count } from '../Count'

export type Ctx = {
  s: ReturnType<typeof computeStats>
  flow: ReturnType<typeof weeklyFlow>
  today: string
  days: number
  staleDays: number
  dash: Dash
  setDash: (d: Partial<Dash>) => void
  go: (v: 'Tasks' | 'Calendar') => void
  show: (title: string, parts: { label?: string; key: string }[], hint?: string) => void
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const stagger = (i: number) => ({ '--i': i }) as React.CSSProperties

function useCountUp(to: number) {
  const [v, setV] = useState(0)
  const from = useRef(0) // a changed value rolls from the old number, not from zero
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); from.current = to; return }
    const t0 = performance.now(), a = from.current
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 600)
      from.current = Math.round(a + (to - a) * (1 - (1 - p) ** 3))
      setV(from.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return v
}

function Panel({ title, sub, action, className, children }: { title: React.ReactNode; sub?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('float h-full panel rounded-2xl border border-section p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="text-base font-medium">{title}</h3>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Tile({ label, value, note, tone, hint, onClick }: { label: string; value: number; note: React.ReactNode; tone?: string; hint: string; onClick: () => void }) {
  const n = useCountUp(value)
  return (
    <Hint text={hint}>
      <button onClick={onClick} className="float flex h-full min-h-36 w-full flex-col items-start panel rounded-2xl border border-section p-5 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn('mt-2 font-mono text-5xl tracking-tighter', tone)} aria-label={`${label}: ${value}`}>{n}</span>
        <span className="mt-auto pt-2 text-xs text-muted-foreground">{note}</span>
      </button>
    </Hint>
  )
}

const META: Record<Series, { label: string; color: string; hint: string }> = {
  created: { label: 'Created', color: 'var(--muted-foreground)', hint: 'Tasks created that week' },
  done: { label: 'Done', color: 'var(--primary)', hint: 'Tasks finished that week' },
  open: { label: 'Open', color: 'var(--q2-dot)', hint: 'Tasks still open on the last day of that week' },
  overdue: { label: 'Overdue', color: 'var(--destructive)', hint: 'Open tasks past their due date on the last day of that week' },
}

/** Weekly lines, any mix of series. Hover shows the numbers, click lists that week's created and finished tasks. */
function Flow({ c }: { c: Ctx }) {
  const t = useT()
  const { series, weeks } = c.dash.chart
  const data = c.flow
  const [hi, setHi] = useState<number | null>(null)
  const W = 640, H = 240, L = 32, R = 44, T = 16, B = 28
  const on = SERIES.filter((s) => series.includes(s))
  const top = Math.max(4, ...data.flatMap((w) => on.map((s) => w[s])))
  const max = Math.ceil(top / 4) * 4
  const n = data.length
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, n - 1)
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  const path = (s: Series) => data.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(w[s]).toFixed(1)}`).join('')
  const step = Math.ceil(n / 8)
  // end labels: keep at least 12px apart
  const ends = on.map((s) => ({ s, y: y(data[n - 1][s]) })).sort((a, b) => a.y - b.y)
  ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 14) e.y = ends[i - 1].y + 14 })
  const w = hi === null ? null : data[hi]
  const toggle = (s: Series) => c.setDash({ chart: { ...c.dash.chart, series: series.includes(s) ? (series.length > 1 ? series.filter((x) => x !== s) : series) : [...series, s] } })
  return (
    <Panel title={t('Created vs done')} sub={t('Created and done count each week; open and overdue are end-of-week balances')} action={
      <Select value={String(weeks)} onValueChange={(v) => c.setDash({ chart: { ...c.dash.chart, weeks: Number(v) } })}>
        <SelectTrigger size="sm" className="h-8 w-32" aria-label={t('Time range')}><SelectValue /></SelectTrigger>
        <SelectContent>{WEEKS.map((k) => <SelectItem key={k} value={String(k)}>{t('Last {n} weeks', { n: k })}</SelectItem>)}</SelectContent>
      </Select>}>
      <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label={t('Lines to show')}>
        {SERIES.map((s) => (
          <Hint key={s} text={t(META[s].hint)}>
            <button aria-pressed={series.includes(s)} onClick={() => toggle(s)}
              className={cn('inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none', series.includes(s) ? 'text-foreground' : 'text-muted-foreground opacity-70')}>
              <span className="h-0.5 w-3 rounded" style={{ background: series.includes(s) ? META[s].color : 'var(--border)' }} />{t(META[s].label)}
            </button>
          </Hint>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('Tasks per week')} onMouseLeave={() => setHi(null)}>
        {[0, max / 4, max / 2, (max * 3) / 4, max].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">{v}</text></g>
        ))}
        {data.map((wk, i) => (n - 1 - i) % step === 0 && <text key={wk.start} x={x(i)} y={H - 8} textAnchor={i === n - 1 ? 'end' : 'middle'} className="fill-muted-foreground font-mono text-[10px]">{wk.label}</text>)}
        {series.length === 1 && on[0] === 'done' && <path d={`${path('done')}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}z`} fill="var(--primary)" opacity="0.1" />}
        {on.map((s) => <path key={s + weeks} d={path(s)} pathLength={1} className="draw" fill="none" stroke={META[s].color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
        {ends.map((e) => (
          <g key={e.s}>
            <circle cx={x(n - 1)} cy={y(data[n - 1][e.s])} r="4" fill={META[e.s].color} stroke="var(--card)" strokeWidth="2" />
            <text x={x(n - 1) + 10} y={e.y + 4} className="fill-foreground font-mono text-[11px]">{data[n - 1][e.s]}</text>
          </g>
        ))}
        {w && hi !== null && (
          <g pointerEvents="none">
            <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="var(--foreground)" opacity="0.25" />
            {on.map((s) => <circle key={s} cx={x(hi)} cy={y(w[s])} r="4" fill={META[s].color} stroke="var(--card)" strokeWidth="2" />)}
            <g transform={`translate(${Math.min(Math.max(x(hi) - 62, L), W - R - 124)} ${T - 6})`}>
              <rect width="124" height={22 + on.length * 14} rx="8" fill="var(--popover)" stroke="var(--section)" />
              <text x="10" y="15" className="fill-muted-foreground text-[10px]">{t('Week of {d}', { d: w.label })}</text>
              {on.map((s, i) => <text key={s} x="10" y={30 + i * 14} className="fill-foreground font-mono text-[11px]">{w[s]} {t(META[s].label).toLowerCase()}</text>)}
            </g>
          </g>
        )}
        {data.map((wk, i) => (
          <rect key={wk.start} x={x(i) - (W - L - R) / Math.max(1, n - 1) / 2} y={T} width={(W - L - R) / Math.max(1, n - 1)} height={H - T - B} fill="transparent" className="cursor-pointer"
            onMouseEnter={() => setHi(i)} onClick={() => c.show(t('Week of {d}', { d: wk.label }), [{ label: t('Created'), key: `created:${wk.start}` }, { label: t('Done'), key: `done:${wk.start}` }, ...(series.includes('open') ? [{ label: t('Open at end of week'), key: `openat:${wk.end}` }] : []), ...(series.includes('overdue') ? [{ label: t('Overdue at end of week'), key: `overdueat:${wk.end}` }] : [])])} />
        ))}
      </svg>
      <table className="sr-only"><caption>{t('Tasks per week')}</caption><thead><tr><th>{t('Week')}</th>{on.map((s) => <th key={s}>{t(META[s].label)}</th>)}</tr></thead>
        <tbody>{data.map((wk) => <tr key={wk.start}><td>{wk.label}</td>{on.map((s) => <td key={s}>{wk[s]}</td>)}</tr>)}</tbody></table>
    </Panel>
  )
}

function Need({ icon: Icon, tint, title, sub, count, hint, onClick }: { icon: typeof Clock; tint: string; title: string; sub: string; count: number; hint: string; onClick: () => void }) {
  const inner = (
    <>
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tint)}><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1 text-left"><span className="block truncate text-sm">{title}<Count n={count} /></span><span className="block truncate text-xs text-muted-foreground">{sub}</span></span>
      {count > 0 ? <ChevronRight className="size-4 text-muted-foreground" /> : <span className="size-4" />}
    </>
  )
  return count > 0
    ? <Hint text={hint} side="left"><button onClick={onClick} className="flex w-full items-center gap-3 border-b py-2.5 last:border-0 hover-row">{inner}</button></Hint>
    : <div className="flex items-center gap-3 border-b py-2.5 text-muted-foreground last:border-0">{inner}</div>
}

function Breakdown({ c }: { c: Ctx }) {
  const t = useT()
  const [tab, setTab] = useState<'project' | 'env' | 'tag'>('project')
  const groups: Group[] = { project: c.s.byProject, env: c.s.byEnv, tag: c.s.byTag }[tab]
  const max = Math.max(1, ...groups.map((g) => g.total))
  return (
    <Panel title={t('Breakdown')} sub={t('Open and total tasks')} action={
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}><TabsList>{([['project', 'Project'], ['env', 'Environment'], ['tag', 'Tag']] as const).map(([k, l]) => <TabsTrigger key={k} value={k}>{t(l)}</TabsTrigger>)}</TabsList></Tabs>
    }>
      {groups.length === 0 && <p className="text-sm text-muted-foreground">{t('None yet')}</p>}
      <p className="mb-2 flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-muted-foreground">{SEG.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}</span>)}</p>
      <ul key={tab} className="grid gap-1">
        {groups.slice(0, 8).map((g, i) => (
          <li key={g.name}>
            <Hint text={t('{n} tasks, {d} done. Click to list them.', { n: g.total, d: g.done })}>
              <button onClick={() => c.show(g.name, [{ key: `${tab}:${g.name}` }])} className="grid w-full gap-1.5 rounded-lg px-2 py-1.5 text-left hover-row">
                <span className="flex items-baseline gap-3 text-sm"><span className="truncate">{g.name}<Count n={g.total} /></span><span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">{t('{n} open', { n: g.total - g.done })} · {t('{p}% done', { p: pct(g.done, g.total) })}</span></span>
                <span className="h-2 overflow-hidden rounded-full bg-secondary"><span className="grow-x flex h-full gap-0.5" style={{ ...stagger(i), width: `${pct(g.total, max)}%` }}>
                  {SEG.filter((s) => g.by[s.id] > 0).map((s) => <span key={s.id} title={`${g.by[s.id]} ${t(s.label)}`} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flex: g.by[s.id], background: s.hex }} />)}
                </span></span>
              </button>
            </Hint>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Widget({ id, c }: { id: WidgetId; c: Ctx }) {
  const t = useT()
  const { s, flow, today, days, staleDays } = c
  const thisWeek = flow[flow.length - 1].done, lastWeek = flow[flow.length - 2]?.done ?? 0
  const diff = thisWeek - lastWeek
  if (id === 'open') return <Tile label={t('Open')} value={s.total - s.done} note={t('{d} of {n} done ({p}%)', { d: s.done, n: s.total, p: pct(s.done, s.total) })} hint={t('Tasks not done yet. Click to list them.')} onClick={() => c.show(t('Open'), [{ key: 'open' }])} />
  if (id === 'overdue') return <Tile label={t('Overdue')} value={s.overdue} tone={s.overdue > 0 ? 'text-destructive' : undefined} note={s.overdue ? t('Past their due date') : t('Nothing late')} hint={t('Open tasks past their due date. Click to list them.')} onClick={() => c.show(t('Overdue'), [{ key: 'overdue' }])} />
  if (id === 'inprogress') return <Tile label={t('In progress')} value={s.inprogress} note={t('{w} waiting, {b} blocked', { w: s.waiting, b: s.blocked })} hint={t('Started but not finished. Click to list them.')} onClick={() => c.show(t('In progress'), [{ key: 'inprogress' }])} />
  if (id === 'doneWeek') return <Tile label={t('Done this week')} value={thisWeek} hint={t('Finished since Monday. Click to list them.')} onClick={() => c.show(t('Done this week'), [{ key: 'doneWeek' }])}
    note={<span className="inline-flex items-center gap-1">{diff >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{diff === 0 ? t('Same') : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`} {t('vs last week')}</span>} />
  if (id === 'chart') return <Flow c={c} />
  if (id === 'action') {
    const top = s.urgent[0]
    return (
      <section className="float relative flex h-full min-h-72 flex-col overflow-hidden rounded-2xl bg-foreground p-5 pl-6 text-background">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
        <span className="w-fit rounded-full bg-background/15 px-2.5 py-1 text-xs">{t('Needs action')}</span>
        {top ? (
          <>
            <Hint text={t('Open tasks due soon or marked urgent. Click to list them.')}><button onClick={() => c.show(t('Urgent and open'), [{ key: 'urgent' }])} className="mt-4 flex w-fit items-baseline gap-2 text-left"><span className="text-6xl tracking-tighter">{s.urgent.length}</span><span className="text-xs text-background/70">{t('urgent and open')}</span></button></Hint>
            <h3 className="mt-3 text-xl leading-snug">{t('Next up: {title}', { title: top.title })}</h3>
            <p className="mt-2 text-sm text-background/70">{top.due ? t('Due {d}.', { d: fd(top.due) }) + ' ' : ''}{t('Urgent means due within {n} working days or marked urgent.', { n: days })}</p>
          </>
        ) : s.overdue > 0 ? (
          <>
            <button onClick={() => c.show(t('Overdue'), [{ key: 'overdue' }])} className="mt-4 flex w-fit items-baseline gap-2 text-left"><span className="text-6xl tracking-tighter">{s.overdue}</span><span className="text-xs text-background/70">{t('overdue, not marked urgent')}</span></button>
            <h3 className="mt-3 text-xl leading-snug">{t('Past their due date')}</h3>
            <p className="mt-2 text-sm text-background/70">{t('Set Urgent to Auto on a task to let its due date decide.')}</p>
          </>
        ) : (
          <><h3 className="mt-4 text-4xl tracking-tight">{t('All clear')}</h3><p className="mt-2 text-sm text-background/70">{t('No open task is urgent or overdue.')}</p></>
        )}
        <button onClick={() => c.go('Tasks')} className="mt-auto flex w-fit items-center gap-1.5 rounded-xl bg-background px-4 py-2 text-sm text-foreground transition-colors hover:bg-background/90 focus-visible:ring-2 focus-visible:ring-background/60 focus-visible:outline-none">
          {t('Open tasks')} <ChevronRight className="size-4" />
        </button>
      </section>
    )
  }
  if (id === 'needs') return (
    <Panel title={t('Needs you')} sub={t('Today is {d}', { d: format(parseISO(today), 'EEE, d MMM yyyy') })}>
      <Need icon={AlertTriangle} tint="bg-destructive/15 text-destructive" title={t('Overdue')} sub={t('Open tasks past their due date')} count={s.overdue} hint={t('Click to list them.')} onClick={() => c.show(t('Overdue'), [{ key: 'overdue' }])} />
      <Need icon={Clock} tint="bg-q3-dot/15 text-q3-dot" title={t('Due today')} sub={t('Finish before midnight')} count={s.today} hint={t('Click to list them.')} onClick={() => c.show(t('Due today'), [{ key: 'today' }])} />
      <Need icon={Lock} tint="bg-q2-dot/15 text-q2-dot" title={t('Blocked')} sub={t('Waiting on a dependency')} count={s.blocked} hint={t('Click to list them.')} onClick={() => c.show(t('Blocked'), [{ key: 'blocked' }])} />
      <Need icon={Hourglass} tint="bg-q3-dot/15 text-q3-dot" title={t('Waiting')} sub={s.stale ? t('{n} waiting over {d} days', { n: s.stale, d: staleDays }) : t('Parked on someone or something')} count={s.waiting} hint={t('Click to list them.')} onClick={() => c.show(t('Waiting'), [{ key: 'waiting' }])} />
    </Panel>
  )
  if (id === 'quadrants') {
    const qOpen = s.byQuadrant.map((q) => q.total - q.done)
    const qTotal = qOpen.reduce((a, b) => a + b, 0)
    return (
      <Panel title={t('Where the work sits')} sub={t('Open tasks by quadrant')}>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="group" aria-label={t('Open tasks by quadrant')}>
          {QUADRANTS.map((q, i) => qOpen[i] > 0 && (
            <Hint key={q.id} text={`${t(q.label)}: ${t('{n} open', { n: qOpen[i] })}. ${t('Click to list them.')}`}>
              <button aria-label={t(q.label)} onClick={() => c.show(t(q.label), [{ key: `q:${q.id}` }])} className={cn('grow-x h-full', q.dot)} style={{ ...stagger(i), width: `${pct(qOpen[i], qTotal)}%` }} />
            </Hint>
          ))}
        </div>
        <ul className="mt-4">
          {QUADRANTS.map((q, i) => (
            <li key={q.id} className="border-b last:border-0">
              <button onClick={() => c.show(t(q.label), [{ key: `q:${q.id}` }])} className="flex w-full items-center gap-2 py-2.5 text-left text-sm hover-row">
                <span className={cn('size-2.5 shrink-0 rounded-full', q.dot)} />{t(q.label)}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{t('{n} open', { n: qOpen[i] })} · {pct(qOpen[i], qTotal)}%</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    )
  }
  if (id === 'week') {
    const weekMax = Math.max(1, s.overdue, ...s.week.map((d) => d.count))
    const cols = [{ key: 'overdue', label: t('Late'), count: s.overdue, cls: 'bg-destructive', title: t('Overdue') }, ...s.week.map((d, i) => ({ key: `due:${d.date}`, label: format(addDays(parseISO(today), i), 'EEEEE d'), count: d.count, cls: i === 0 ? 'bg-primary' : 'bg-q2-dot/70', title: t('Due {d}.', { d: format(parseISO(d.date), 'EEE, MMM d') }).replace(/\.$/, '') }))]
    return (
      <Panel title={t('Due next 7 days')} sub={t('Open tasks per day, late first')}>
        <div className="flex h-36 items-end gap-2">
          {cols.map((d, i) => (
            <Hint key={d.key} text={`${d.title}: ${d.count}. ${t('Click to list them.')}`}>
              <button onClick={() => c.show(d.title, [{ key: d.key }])} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus-visible:outline-none">
                <span className="font-mono text-xs text-muted-foreground">{d.count || ''}</span>
                <span className={cn('grow-y block w-full rounded-t-md', d.cls)} style={{ ...stagger(i), height: `${(d.count / weekMax) * 100}%`, minHeight: d.count ? 6 : 1 }} />
              </button>
            </Hint>
          ))}
        </div>
        <div className="mt-2 flex gap-2">{cols.map((d) => <span key={d.key} className="flex-1 text-center font-mono text-xs text-muted-foreground">{d.label}</span>)}</div>
      </Panel>
    )
  }
  return <Breakdown c={c} />
}
