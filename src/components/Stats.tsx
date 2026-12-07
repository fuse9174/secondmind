import { addDays, format, parseISO } from 'date-fns'
import { AlertTriangle, ChevronRight, Clock, Hourglass, Lock, Play } from 'lucide-react'
import { useMemo } from 'react'
import { computeStats, type Group } from '@/lib/tasks'
import { QUADRANTS } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { today as getToday } from './TaskCard'

type Tone = 'blue' | 'pink' | 'gray' | 'green'
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

function Panel({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('float rounded-2xl border bg-card p-5', className)}>
      <h3 className="text-base font-medium">{title}</h3>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Bar({ value, max, tone = 'blue', solid }: { value: number; max: number; tone?: Tone; solid?: boolean }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-card-raised">
      <div className={cn('h-full rounded-full', `tone-${tone}`, solid ? 'solid' : 'hatch')} style={{ width: `${pct(value, max)}%` }} />
    </div>
  )
}

function Row({ name, sub, value, valueClass, bar }: { name: React.ReactNode; sub?: string; value: string; valueClass?: string; bar: React.ReactNode }) {
  return (
    <li className="grid gap-2 border-b py-3 last:border-0 first:pt-0 last:pb-0">
      <div className="flex items-baseline gap-3 text-sm">
        <span className="shrink-0">{name}</span>
        {sub && <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{sub}</span>}
        <span className={cn('ml-auto font-mono text-xs', valueClass)}>{value}</span>
      </div>
      {bar}
    </li>
  )
}

function Ranked({ title, sub, groups }: { title: string; sub: string; groups: Group[] }) {
  const max = Math.max(1, ...groups.map((g) => g.total))
  return (
    <Panel title={title} sub={sub}>
      {groups.length === 0 && <p className="text-xs text-muted-foreground">None yet</p>}
      <ul>
        {groups.slice(0, 5).map((g) => (
          <Row key={g.name} name={g.name} sub={`${pct(g.done, g.total)}% done`} value={`${g.total - g.done} open · ${g.total}`} bar={<Bar value={g.total} max={max} />} />
        ))}
      </ul>
    </Panel>
  )
}

function NeedRow({ icon: Icon, tint, title, sub, count, onClick }: { icon: typeof Clock; tint: string; title: string; sub: string; count: number; onClick: () => void }) {
  const inner = (
    <>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', tint)}><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
      <span className="font-mono text-sm">{count}</span>
      {count > 0 ? <ChevronRight className="size-4 text-muted-foreground" /> : <span className="size-4" />}
    </>
  )
  return count > 0 ? (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b py-3 transition-colors last:border-0 hover:bg-secondary/60">{inner}</button>
  ) : (
    <div className="flex items-center gap-3 border-b py-3 text-muted-foreground last:border-0">{inner}</div>
  )
}

export function Stats({ go }: { go: (v: 'Tasks' | 'Dependencies') => void }) {
  const tasks = useVisible()
  const days = useStore((x) => x.settings.urgentDays)
  const today = getToday()
  const staleDays = useStore((x) => x.settings.staleDays)
  const s = useMemo(() => computeStats(tasks, today, days, staleDays), [tasks, today, days, staleDays])
  const toCalendar = () => document.getElementById('calendar')?.scrollIntoView({ behavior: 'smooth' })
  const open = s.total - s.done
  const top = s.urgent[0]
  const weekMax = Math.max(1, s.overdue, ...s.week.map((d) => d.count))
  const qOpen = s.byQuadrant.map((q) => q.total - q.done)
  const tones: Tone[] = ['pink', 'blue', 'gray', 'green']

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Completion" sub={`${s.done} of ${s.total} tasks done`}>
          <div className="text-6xl tracking-tighter">{pct(s.done, s.total)}%</div>
          <span className="mt-2 inline-flex rounded-full bg-card-raised px-2.5 py-1 text-xs shadow-xs">{open} open</span>
          <div className="mt-5"><Bar value={s.done} max={s.total} /></div>
          <dl className="mt-5 grid grid-cols-4 gap-3 border-t pt-4">
            {[['Total', s.total], ['In progress', s.inprogress], ['Waiting', s.waiting], ['Done', s.done]].map(([l, v]) => (
              <div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="mt-0.5 font-mono text-xl">{v}</dd></div>
            ))}
          </dl>
        </Panel>

        <Panel title="Where the work sits" sub="Open tasks by quadrant">
          <ul>
            {QUADRANTS.map((q, i) => (
              <Row key={q.id} name={<span className="flex items-center gap-2"><span className={cn('size-2 rounded-full', q.dot)} />{q.label}</span>} sub={`${s.byQuadrant[i].done} of ${s.byQuadrant[i].total} done`} value={`${qOpen[i]} open`} bar={<Bar value={qOpen[i]} max={Math.max(1, ...qOpen)} tone={tones[i]} />} />
            ))}
          </ul>
        </Panel>

        {/* The one rich moment: pulls the number that needs action now */}
        <section className="float relative flex min-h-72 flex-col overflow-hidden rounded-2xl p-5 text-white" style={{ background: 'linear-gradient(160deg, #0d1b45 0%, #1f4f9c 38%, #8fa9c9 66%, #f3b27a 100%)' }}>
          <span className="w-fit rounded-full bg-white/15 px-2.5 py-1 text-xs">Needs action</span>
          {top ? (
            <>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-6xl tracking-tighter">{s.urgent.length}</span>
                <span className="text-xs text-white/80">urgent and open</span>
              </div>
              <h3 className="mt-3 text-xl leading-snug">Next up: {top.title}</h3>
              <p className="mt-2 text-sm text-white/80">{top.due ? `Due ${format(parseISO(top.due), 'MMM d')}. ` : ''}Urgent means due within {days} {days === 1 ? "day" : "days"} or marked urgent.</p>
            </>
          ) : s.overdue > 0 ? (
            <>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-6xl tracking-tighter">{s.overdue}</span>
                <span className="text-xs text-white/80">overdue, not marked urgent</span>
              </div>
              <h3 className="mt-3 text-xl leading-snug">Past their due date</h3>
              <p className="mt-2 text-sm text-white/80">Set Urgent to Auto on a task to let its due date decide.</p>
            </>
          ) : (
            <>
              <h3 className="mt-4 text-4xl tracking-tight">All clear</h3>
              <p className="mt-2 text-sm text-white/80">No open task is urgent or overdue.</p>
            </>
          )}
          <button onClick={() => go('Tasks')} className="mt-auto flex w-fit items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm text-[#14213d] transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none">
            Open tasks <ChevronRight className="size-4" />
          </button>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Needs you" sub={`Today is ${format(parseISO(today), 'EEE, MMM d')}`}>
          <NeedRow icon={AlertTriangle} tint="bg-[var(--hatch-pink)]/15 text-[var(--hatch-pink)]" title="Overdue" sub="Open tasks past their due date" count={s.overdue} onClick={toCalendar} />
          <NeedRow icon={Clock} tint="bg-[var(--q3-dot)]/15 text-[var(--q3-dot)]" title="Due today" sub="Finish before midnight" count={s.today} onClick={toCalendar} />
          <NeedRow icon={Lock} tint="bg-[var(--hatch-blue)]/15 text-[var(--hatch-blue)]" title="Blocked" sub="Waiting on a dependency" count={s.blocked} onClick={() => go('Dependencies')} />
          <NeedRow icon={Play} tint="bg-secondary text-foreground" title="In progress" sub="Started, not finished" count={s.inprogress} onClick={() => go('Tasks')} />
          <NeedRow icon={Hourglass} tint="bg-[var(--q3-dot)]/15 text-[var(--q3-dot)]" title="Waiting" sub={s.stale ? `${s.stale} waiting over ${staleDays} days` : 'Parked on someone or something'} count={s.waiting} onClick={() => go('Tasks')} />
        </Panel>

        <Panel title="Due next 7 days" sub="Open tasks per day, late tasks first">
          <div className="flex h-36 items-end gap-2">
            {[{ key: 'late', label: 'Late', count: s.overdue, tone: 'pink' as Tone, solid: false }, ...s.week.map((d, i) => ({ key: d.date, label: format(addDays(parseISO(today), i), 'EEEEE d'), count: d.count, tone: 'blue' as Tone, solid: i === 0 }))].map((d) => (
              <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-xs text-muted-foreground">{d.count || ''}</span>
                <div className={cn('w-full rounded-t-md', `tone-${d.tone}`, d.solid ? 'solid' : 'hatch')} style={{ height: `${(d.count / weekMax) * 100}%`, minHeight: d.count ? 6 : 1 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {['Late', ...s.week.map((_, i) => format(addDays(parseISO(today), i), 'EEEEE d'))].map((l, i) => (
              <span key={i} className="flex-1 text-center font-mono text-xs text-muted-foreground">{l}</span>
            ))}
          </div>
        </Panel>

        <Ranked title="By project" sub="Open and total tasks" groups={s.byProject} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Ranked title="By environment" sub="Open and total tasks" groups={s.byEnv} />
        <Ranked title="By tag" sub="Open and total tasks" groups={s.byTag} />
      </div>
    </div>
  )
}
