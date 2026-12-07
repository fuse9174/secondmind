import { addDays, format, parseISO } from 'date-fns'
import { useMemo } from 'react'
import { computeStats, type Group } from '@/lib/tasks'
import { QUADRANTS } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { today as getToday } from './TaskCard'

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

function Tile({ label, value, note, warn }: { label: string; value: number; note?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('mt-1 font-mono text-2xl', warn && value > 0 && 'text-destructive')}>{value}</div>
      <div className="mt-0.5 h-4 text-xs text-muted-foreground">{note}</div>
    </div>
  )
}

function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      <h3 className="mb-3 text-sm font-medium">{title}</h3>
      {children}
    </section>
  )
}

function Bar({ done, total, color = 'bg-foreground' }: { done: number; total: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
      <div className={cn('h-full rounded-full', color)} style={{ width: `${pct(done, total)}%` }} />
    </div>
  )
}

function Ranked({ title, groups }: { title: string; groups: Group[] }) {
  return (
    <Panel title={title}>
      {groups.length === 0 && <p className="text-xs text-muted-foreground">None yet</p>}
      <ul className="grid gap-3">
        {groups.slice(0, 5).map((g) => (
          <li key={g.name} className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate">{g.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{g.done}/{g.total} · {pct(g.done, g.total)}%</span>
            </div>
            <Bar done={g.done} total={g.total} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Stats() {
  const tasks = useVisible()
  const days = useStore((x) => x.settings.urgentDays)
  const today = getToday()
  const s = useMemo(() => computeStats(tasks, today, days), [tasks, today, days])
  const max = Math.max(1, ...s.week.map((d) => d.count))
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Total" value={s.total} />
        <Tile label="In progress" value={s.inprogress} />
        <Tile label="Done" value={s.done} note={`${pct(s.done, s.total)}% of all`} />
        <Tile label="Overdue" value={s.overdue} warn />
        <Tile label="Due today" value={s.today} />
        <Tile label="Blocked" value={s.blocked} note="waiting on a dependency" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Completion by quadrant">
          <ul className="grid gap-3">
            {QUADRANTS.map((q, i) => {
              const r = s.byQuadrant[i]
              return (
                <li key={q.id} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2"><span className={cn('size-2 rounded-full', q.dot)} />{q.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">{r.done}/{r.total}</span>
                  </div>
                  <Bar done={r.done} total={r.total} color={q.dot} />
                </li>
              )
            })}
          </ul>
        </Panel>
        <Panel title="Due next 7 days">
          <div className="flex h-28 items-end gap-2">
            {s.week.map((d, i) => (
              <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-xs text-muted-foreground">{d.count || ''}</span>
                <div className={cn('w-full rounded-sm', i === 0 ? 'bg-primary' : 'bg-foreground/30')} style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 4 : 1 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {s.week.map((d) => (
              <span key={d.date} className="flex-1 text-center font-mono text-xs text-muted-foreground">{format(addDays(parseISO(today), s.week.indexOf(d)), 'EEEEE d')}</span>
            ))}
          </div>
        </Panel>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Ranked title="By project" groups={s.byProject} />
        <Ranked title="By env" groups={s.byEnv} />
        <Ranked title="By tag" groups={s.byTag} />
      </div>
    </div>
  )
}
