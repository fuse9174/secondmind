import { addDays, format, parseISO } from 'date-fns'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, Clock, Hourglass, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { computeStats, weeklyFlow, type Group } from '@/lib/tasks'
import { QUADRANTS, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { CalendarView } from './CalendarView'
import { Count } from './Count'
import { today as getToday } from './TaskCard'

type Go = (v: 'Tasks' | 'Dependencies') => void
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const stagger = (i: number) => ({ '--i': i }) as React.CSSProperties

function useCountUp(to: number) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 600)
      setV(Math.round(to * (1 - (1 - p) ** 3)))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return v
}

function Panel({ title, sub, i = 0, className, action, children }: { title: React.ReactNode; sub?: string; i?: number; className?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={stagger(i)} className={cn('rise float rounded-2xl border border-section bg-card p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="text-base font-medium">{title}</h3>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Kpi({ label, value, note, tone, i, onClick }: { label: string; value: number; note: React.ReactNode; tone?: string; i: number; onClick: () => void }) {
  const n = useCountUp(value)
  return (
    <button onClick={onClick} style={stagger(i)} className="rise float flex flex-col items-start rounded-2xl border border-section bg-card p-5 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn('mt-2 font-mono text-5xl tracking-tighter', tone)} aria-label={`${label}: ${value}`}>{n}</span>
      <span className="mt-2 text-xs text-muted-foreground">{note}</span>
    </button>
  )
}

/** Created vs done per week: two lines on one axis, hover for the numbers. */
function Flow({ weeks }: { weeks: ReturnType<typeof weeklyFlow> }) {
  const [hi, setHi] = useState<number | null>(null)
  const W = 640, H = 220, L = 28, R = 40, T = 16, B = 28
  const top = Math.max(4, ...weeks.flatMap((w) => [w.created, w.done]))
  const max = Math.ceil(top / 2) * 2
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, weeks.length - 1)
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  const line = (k: 'created' | 'done') => weeks.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(w[k]).toFixed(1)}`).join('')
  const last = weeks.length - 1
  const w = hi === null ? null : weeks[hi]
  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" />Done</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-muted-foreground" />Created</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Tasks created and done per week, last 8 weeks" onMouseLeave={() => setHi(null)}>
        {[0, max / 2, max].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">{v}</text></g>
        ))}
        {weeks.map((wk, i) => <text key={wk.start} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">{wk.label}</text>)}
        <path d={`${line('done')}L${x(last)} ${y(0)}L${x(0)} ${y(0)}z`} fill="var(--primary)" opacity="0.1" className="rise" />
        <path d={line('created')} pathLength={1} className="draw" fill="none" stroke="var(--muted-foreground)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={line('done')} pathLength={1} className="draw" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {(['created', 'done'] as const).map((k) => (
          <g key={k}>
            <circle cx={x(last)} cy={y(weeks[last][k])} r="4" fill={k === 'done' ? 'var(--primary)' : 'var(--muted-foreground)'} stroke="var(--card)" strokeWidth="2" />
            <text x={x(last) + 10} y={y(weeks[last][k]) + (k === 'created' && weeks[last].created === weeks[last].done ? -6 : 4)} className="fill-foreground font-mono text-[11px]">{weeks[last][k]}</text>
          </g>
        ))}
        {w && hi !== null && (
          <g>
            <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="var(--foreground)" opacity="0.25" />
            {(['created', 'done'] as const).map((k) => <circle key={k} cx={x(hi)} cy={y(w[k])} r="4" fill={k === 'done' ? 'var(--primary)' : 'var(--muted-foreground)'} stroke="var(--card)" strokeWidth="2" />)}
            <g transform={`translate(${Math.min(Math.max(x(hi) - 50, L), W - R - 100)} ${T - 6})`}>
              <rect width="100" height="40" rx="8" fill="var(--popover)" stroke="var(--section)" />
              <text x="10" y="16" className="fill-muted-foreground text-[10px]">Week of {w.label}</text>
              <text x="10" y="31" className="fill-foreground font-mono text-[11px]">{w.done} done · {w.created} new</text>
            </g>
          </g>
        )}
        {weeks.map((wk, i) => <rect key={wk.start} x={x(i) - (W - L - R) / (weeks.length - 1) / 2} y={T} width={(W - L - R) / (weeks.length - 1)} height={H - T - B} fill="transparent" onMouseEnter={() => setHi(i)} />)}
      </svg>
      <table className="sr-only"><caption>Tasks per week</caption><thead><tr><th>Week</th><th>Created</th><th>Done</th></tr></thead>
        <tbody>{weeks.map((wk) => <tr key={wk.start}><td>{wk.label}</td><td>{wk.created}</td><td>{wk.done}</td></tr>)}</tbody></table>
    </div>
  )
}

function Need({ icon: Icon, tint, title, sub, count, onClick }: { icon: typeof Clock; tint: string; title: string; sub: string; count: number; onClick: () => void }) {
  const inner = (
    <>
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tint)}><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1 text-left"><span className="block truncate text-sm">{title}<Count n={count} /></span><span className="block truncate text-xs text-muted-foreground">{sub}</span></span>
      {count > 0 ? <ChevronRight className="size-4 text-muted-foreground" /> : <span className="size-4" />}
    </>
  )
  return count > 0
    ? <button onClick={onClick} className="flex w-full items-center gap-3 border-b py-2.5 last:border-0 hover-row">{inner}</button>
    : <div className="flex items-center gap-3 border-b py-2.5 text-muted-foreground last:border-0">{inner}</div>
}

function Breakdown({ s }: { s: ReturnType<typeof computeStats> }) {
  const [tab, setTab] = useState('byProject')
  const groups: Group[] = (s as unknown as Record<string, Group[]>)[tab]
  const max = Math.max(1, ...groups.map((g) => g.total))
  return (
    <Panel title="Breakdown" sub="Open and total tasks" i={6} action={
      <Tabs value={tab} onValueChange={setTab}><TabsList>{[['byProject', 'Project'], ['byEnv', 'Environment'], ['byTag', 'Tag']].map(([k, l]) => <TabsTrigger key={k} value={k}>{l}</TabsTrigger>)}</TabsList></Tabs>
    }>
      {groups.length === 0 && <p className="text-sm text-muted-foreground">None yet</p>}
      <ul key={tab} className="grid gap-3">
        {groups.slice(0, 8).map((g, i) => (
          <li key={g.name} className="grid gap-1.5">
            <div className="flex items-baseline gap-3 text-sm"><span className="truncate">{g.name}<Count n={g.total} /></span><span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">{g.total - g.done} open · {pct(g.done, g.total)}% done</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="grow-x h-full rounded-full bg-q2-dot" style={{ ...stagger(i), width: `${pct(g.total, max)}%` }} /></div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Overview({ go, onOpen }: { go: Go; onOpen: (t: Task) => void }) {
  const tasks = useVisible()
  const days = useStore((x) => x.settings.urgentDays)
  const staleDays = useStore((x) => x.settings.staleDays)
  const today = getToday()
  const s = useMemo(() => computeStats(tasks, today, days, staleDays), [tasks, today, days, staleDays])
  const flow = useMemo(() => weeklyFlow(tasks, today), [tasks, today])
  const toCalendar = () => document.getElementById('calendar')?.scrollIntoView({ behavior: 'smooth' })
  const top = s.urgent[0]
  const thisWeek = flow[flow.length - 1].done, lastWeek = flow[flow.length - 2].done
  const diff = thisWeek - lastWeek
  const qOpen = s.byQuadrant.map((q) => q.total - q.done)
  const qTotal = qOpen.reduce((a, b) => a + b, 0)
  const weekMax = Math.max(1, s.overdue, ...s.week.map((d) => d.count))
  const cols = [{ key: 'late', label: 'Late', count: s.overdue, cls: 'bg-destructive' }, ...s.week.map((d, i) => ({ key: d.date, label: format(addDays(parseISO(today), i), 'EEEEE d'), count: d.count, cls: i === 0 ? 'bg-primary' : 'bg-q2-dot/70' }))]

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi i={0} label="Open" value={s.total - s.done} note={`${s.done} of ${s.total} done (${pct(s.done, s.total)}%)`} onClick={() => go('Tasks')} />
        <Kpi i={1} label="Overdue" value={s.overdue} tone={s.overdue > 0 ? 'text-destructive' : undefined} note={s.overdue ? 'Past their due date' : 'Nothing late'} onClick={toCalendar} />
        <Kpi i={2} label="In progress" value={s.inprogress} note={`${s.waiting} waiting, ${s.blocked} blocked`} onClick={() => go('Tasks')} />
        <Kpi i={3} label="Done this week" value={thisWeek} onClick={() => go('Tasks')}
          note={<span className="inline-flex items-center gap-1">{diff >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{diff === 0 ? 'Same' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`} vs last week</span>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Created vs done" sub="Tasks per week, last 8 weeks" i={4} className="lg:col-span-2"><Flow weeks={flow} /></Panel>
        <section style={{ ...stagger(5), background: 'linear-gradient(160deg, #0d1b45 0%, #1f4f9c 38%, #8fa9c9 66%, #f3b27a 100%)' }} className="rise float relative flex min-h-72 flex-col overflow-hidden rounded-2xl p-5 text-white">
          <span className="w-fit rounded-full bg-white/15 px-2.5 py-1 text-xs">Needs action</span>
          {top ? (
            <>
              <div className="mt-4 flex items-baseline gap-2"><span className="text-6xl tracking-tighter">{s.urgent.length}</span><span className="text-xs text-white/80">urgent and open</span></div>
              <h3 className="mt-3 text-xl leading-snug">Next up: {top.title}</h3>
              <p className="mt-2 text-sm text-white/80">{top.due ? `Due ${format(parseISO(top.due), 'MMM d')}. ` : ''}Urgent means due within {days} {days === 1 ? 'day' : 'days'} or marked urgent.</p>
            </>
          ) : s.overdue > 0 ? (
            <>
              <div className="mt-4 flex items-baseline gap-2"><span className="text-6xl tracking-tighter">{s.overdue}</span><span className="text-xs text-white/80">overdue, not marked urgent</span></div>
              <h3 className="mt-3 text-xl leading-snug">Past their due date</h3>
              <p className="mt-2 text-sm text-white/80">Set Urgent to Auto on a task to let its due date decide.</p>
            </>
          ) : (
            <><h3 className="mt-4 text-4xl tracking-tight">All clear</h3><p className="mt-2 text-sm text-white/80">No open task is urgent or overdue.</p></>
          )}
          <button onClick={() => go('Tasks')} className="mt-auto flex w-fit items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm text-[#14213d] transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none">
            Open tasks <ChevronRight className="size-4" />
          </button>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Needs you" sub={`Today is ${format(parseISO(today), 'EEE, MMM d')}`} i={6}>
          <Need icon={AlertTriangle} tint="bg-destructive/15 text-destructive" title="Overdue" sub="Open tasks past their due date" count={s.overdue} onClick={toCalendar} />
          <Need icon={Clock} tint="bg-q3-dot/15 text-q3-dot" title="Due today" sub="Finish before midnight" count={s.today} onClick={toCalendar} />
          <Need icon={Lock} tint="bg-q2-dot/15 text-q2-dot" title="Blocked" sub="Waiting on a dependency" count={s.blocked} onClick={() => go('Dependencies')} />
          <Need icon={Hourglass} tint="bg-q3-dot/15 text-q3-dot" title="Waiting" sub={s.stale ? `${s.stale} waiting over ${staleDays} days` : 'Parked on someone or something'} count={s.waiting} onClick={() => go('Tasks')} />
        </Panel>

        <Panel title="Where the work sits" sub="Open tasks by quadrant" i={7}>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Open tasks by quadrant">
            {QUADRANTS.map((q, i) => qOpen[i] > 0 && <div key={q.id} className={cn('grow-x h-full', q.dot)} style={{ ...stagger(i), width: `${pct(qOpen[i], qTotal)}%` }} title={`${q.label}: ${qOpen[i]}`} />)}
          </div>
          <ul className="mt-4">
            {QUADRANTS.map((q, i) => (
              <li key={q.id} className="flex items-center gap-2 border-b py-2.5 text-sm last:border-0">
                <span className={cn('size-2.5 shrink-0 rounded-full', q.dot)} />{q.label}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{qOpen[i]} open · {pct(qOpen[i], qTotal)}%</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Due next 7 days" sub="Open tasks per day, late first" i={8}>
          <div className="flex h-36 items-end gap-2">
            {cols.map((d, i) => (
              <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-xs text-muted-foreground">{d.count || ''}</span>
                <div className={cn('grow-y w-full rounded-t-md', d.cls)} style={{ ...stagger(i), height: `${(d.count / weekMax) * 100}%`, minHeight: d.count ? 6 : 1 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">{cols.map((d) => <span key={d.key} className="flex-1 text-center font-mono text-xs text-muted-foreground">{d.label}</span>)}</div>
        </Panel>
      </div>

      <Breakdown s={s} />

      <section id="calendar" className="scroll-mt-6">
        <h2 className="mb-3 text-base font-medium">Calendar and upcoming</h2>
        <CalendarView onOpen={onOpen} />
      </section>
    </div>
  )
}
