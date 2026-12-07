import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { span } from '@/lib/tasks'
import { STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useVisible } from '@/store'
import { Count } from './Count'
import { today as getToday } from './TaskCard'
import { useT } from '@/lib/i18n'

const ZOOMS = { week: 40, month: 16, quarter: 6 } as const
type Zoom = keyof typeof ZOOMS
const LEFT = 224 // px, sticky title column
const ROW = 36
const hatchStyle = { backgroundImage: 'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.55) 0 3px, transparent 3px 6px)' }

type Row = { kind: 'group'; key: string; label: string; depth: number; count: number; kids: Row[] } | { kind: 'task'; task: Task; start: string; end: string }

export function Timeline({ onOpen, project }: { onOpen: (t: Task) => void; project?: string }) {
  const t = useT()
  const all = useVisible()
  const tasks = useMemo(() => (project === undefined ? all : all.filter((x) => x.project === project)), [all, project])
  const now = getToday()
  const [byProject, setByProject] = useState(project === undefined)
  const [byEpic, setByEpic] = useState(project !== undefined)
  const [byEnv, setByEnv] = useState(false)
  const [zoom, setZoom] = useState<Zoom>('month')
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const box = useRef<HTMLDivElement>(null)
  const px = ZOOMS[zoom]

  const { rows, min, days } = useMemo(() => {
    const dated = tasks.map((t) => ({ t, s: span(t, now) }))
    const spans = dated.flatMap((d) => (d.s ? [d.s.start, d.s.end] : [])).concat(now).sort()
    const min = format(addDays(parseISO(spans[0]), -7), 'yyyy-MM-dd')
    const days = differenceInCalendarDays(parseISO(spans.at(-1)!), parseISO(min)) + 15
    const keys = [byProject && ((t: Task) => t.project || 'No project'), byEpic && ((t: Task) => t.epic || 'No epic'), byEnv && ((t: Task) => t.env || 'No environment')].filter(Boolean) as ((t: Task) => string)[]
    const rows: Row[] = []
    const walk = (items: typeof dated, depth: number, path: string, out: Row[]) => {
      const key = keys[depth]
      if (!key) {
        items.sort((a, b) => a.s!.start.localeCompare(b.s!.start)).forEach((d) => out.push({ kind: 'task', task: d.t, ...d.s! }))
        return
      }
      const groups = new Map<string, typeof dated>()
      items.forEach((d) => groups.set(key(d.t), [...(groups.get(key(d.t)) ?? []), d]))
      ;[...groups].sort(([a], [b]) => a.localeCompare(b)).forEach(([label, list]) => {
        const k = `${path}/${label}`
        const g: Row = { kind: 'group', key: k, label, depth, count: list.length, kids: [] }
        out.push(g)
        if (!closed.has(k)) walk(list, depth + 1, k, g.kids)
      })
    }
    walk(dated.filter((d) => d.s), 0, '', rows)
    const none = dated.filter((d) => !d.s)
    if (none.length) {
      const kids: Row[] = closed.has('/unscheduled') ? [] : none.map((d) => ({ kind: 'task', task: d.t, start: '', end: '' }) as Row)
      rows.push({ kind: 'group', key: '/unscheduled', label: 'Unscheduled', depth: 0, count: none.length, kids })
    }
    return { rows, min, days }
  }, [tasks, now, byProject, byEpic, byEnv, closed])

  const x = (d: string) => differenceInCalendarDays(parseISO(d), parseISO(min)) * px
  useEffect(() => {
    if (box.current) box.current.scrollLeft = Math.max(0, x(now) - 240)
  }, [zoom, min]) // eslint-disable-line react-hooks/exhaustive-deps

  const ticks = useMemo(() => {
    const out: { left: number; label: string; major: boolean }[] = []
    for (let i = 0; i < days; i++) {
      const d = addDays(parseISO(min), i)
      const first = d.getDate() === 1
      if (first) out.push({ left: i * px, label: format(d, 'MMM yyyy'), major: true })
      else if (zoom !== 'quarter' && d.getDay() === 1 && d.getDate() > 3 && differenceInCalendarDays(new Date(d.getFullYear(), d.getMonth() + 1, 1), d) > 3) out.push({ left: i * px, label: format(d, 'd'), major: false })
    }
    return out
  }, [days, min, px, zoom])

  const toggle = (k: string) => transition(() => setClosed((c) => { const n = new Set(c); n.has(k) ? n.delete(k) : n.add(k); return n }))
  const width = days * px
  // A group is one block: its title sticks under the date bar until the block ends, then the next title takes over.
  const show = (r: Row): React.ReactNode =>
    r.kind === 'group' ? (
      <div key={r.key}>
        <button onClick={() => toggle(r.key)} aria-expanded={!closed.has(r.key)} aria-label={`${closed.has(r.key) ? t('Expand') : t('Collapse')} ${t(r.label)}`}
          className="sticky left-0 flex w-full items-center gap-2 border-b bg-secondary text-left text-sm font-medium" style={{ height: ROW, paddingLeft: 12 + r.depth * 16, top: ROW * (r.depth + 1), zIndex: 15 + r.depth }}>
          <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', closed.has(r.key) && '-rotate-90')} />
          <span className="sticky left-3">{t(r.label)}</span>
          <Count n={r.count} />
        </button>
        {r.kids.map(show)}
      </div>
    ) : (
      <TaskRow key={r.task.id} r={r} x={x} px={px} now={now} width={width} onOpen={onOpen} />
    )
  const groupKeys = (list: Row[]): string[] => list.flatMap((r) => (r.kind === 'group' ? [r.key, ...groupKeys(r.kids)] : []))

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="text-sm text-muted-foreground">{t('Group by')}</span>
        {project === undefined && <Label className="gap-2"><Checkbox checked={byProject} onCheckedChange={(c) => transition(() => setByProject(!!c))} />{t('Project')}</Label>}
        <Label className="gap-2"><Checkbox checked={byEpic} onCheckedChange={(c) => transition(() => setByEpic(!!c))} />{t('Epic')}</Label>
        <Label className="gap-2"><Checkbox checked={byEnv} onCheckedChange={(c) => transition(() => setByEnv(!!c))} />{t('Environment')}</Label>
        <Button variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => transition(() => setClosed(new Set(groupKeys(rows))))}><ChevronsDownUp />{t('Collapse all')}</Button>
        <Button variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => transition(() => setClosed(new Set()))}><ChevronsUpDown />{t('Expand all')}</Button>
        <Tabs value={zoom} onValueChange={(v) => transition(() => setZoom(v as Zoom))} className="ml-auto">
          <TabsList>{(Object.keys(ZOOMS) as Zoom[]).map((z) => <TabsTrigger key={z} value={z} className="capitalize">{t(z)}</TabsTrigger>)}</TabsList>
        </Tabs>
      </div>
      <div ref={box} className="float h-[68vh] overflow-auto rounded-2xl border border-section bg-card">
        <div className="relative" style={{ width: LEFT + width }}>
          <div className="sticky top-0 z-20 flex h-9 border-b bg-card">
            <div className="sticky left-0 z-30 shrink-0 border-r bg-card px-3 py-2 text-xs text-muted-foreground" style={{ width: LEFT }}>{t('{n} tasks', { n: tasks.length })}</div>
            <div className="relative" style={{ width }}>
              {ticks.map((t) => (
                <span key={t.left} className={cn('absolute top-0 h-full border-l pl-1.5 pt-2 text-xs whitespace-nowrap', t.major ? 'border-foreground/25 text-foreground' : 'border-border font-mono text-muted-foreground')} style={{ left: t.left }}>{t.label}</span>
              ))}
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute z-10 w-px bg-primary" style={{ left: LEFT + x(now) + px / 2, top: 36, bottom: 0 }} />
          {rows.map(show)}
          {rows.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">{t('No tasks yet.')}</p>}
        </div>
      </div>
      <Legend />
    </section>
  )
}

function Legend() {
  const t = useT()
  const item = 'flex items-center gap-2'
  return (
    <div className="float grid gap-x-6 gap-y-2 rounded-2xl border border-section bg-card px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4" aria-label={t('Legend')}>
      {STATUSES.map((s) => <span key={s.id} className={item}><span className={cn('h-3 w-6 rounded-sm', s.dot)} />{t(s.label)}</span>)}
      <span className={item}><span className="relative h-3 w-6 overflow-hidden rounded-sm bg-[var(--q3-dot)]"><span className="absolute inset-y-0 right-0 left-2" style={hatchStyle} /></span>{t('Hatched end: time spent waiting')}</span>
      <span className={item}><span className="h-3 w-6 rounded-sm bg-destructive/40" />{t('Red tint: past the due date, still open')}</span>
      <span className={item}><span className="size-2.5 rotate-45 border border-card bg-foreground" />{t('Diamond: due date')}</span>
      <span className={item}><span className="h-4 w-px bg-primary" />{t('Vertical line: today')}</span>
      <span className="sm:col-span-2 lg:col-span-4">{t('A bar runs from the start date (or creation date if never started) to the finish date, or to the due date for open tasks.')}</span>
    </div>
  )
}

function TaskRow({ r, x, px, now, width, onOpen }: { r: Extract<Row, { kind: 'task' }>; x: (d: string) => number; px: number; now: string; width: number; onOpen: (t: Task) => void }) {
  const { task: t } = r
  const tt = useT()
  const dot = STATUSES.find((s) => s.id === t.status)!.dot
  const overdue = t.status !== 'done' && !!t.due && t.due < now
  const barEnd = overdue ? t.due : r.end
  const left = r.start ? x(r.start) : 0
  const w = r.start ? Math.max(px, x(barEnd) - left + px) : 0
  const waitX = t.status === 'waiting' && t.waitingAt ? Math.max(left, x(t.waitingAt.slice(0, 10))) - left : -1
  return (
    <div className="flex border-b hover-row" style={{ height: ROW }}>
      <button onClick={() => onOpen(t)} className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r bg-card px-3 text-left text-sm" style={{ width: LEFT }}>
        <span className={cn('size-2 shrink-0 rounded-full', dot)} />
        <span className={cn('truncate', t.status === 'done' && 'text-muted-foreground line-through')}>{t.title}</span>
      </button>
      <div className="relative" style={{ width }}>
        {r.start ? (
          <>
            <button onClick={() => onOpen(t)} title={`${t.title}: ${r.start} → ${r.end}`} aria-label={`Open ${t.title}`}
              className={cn('absolute top-2 h-5 overflow-hidden rounded-md', dot)} style={{ left, width: w }}>
              {waitX >= 0 && <span className="absolute inset-y-0 right-0" style={{ ...hatchStyle, left: waitX }} />}
            </button>
            {overdue && <span className="pointer-events-none absolute top-2 h-5 rounded-r-md bg-destructive/40" style={{ left: left + w, width: Math.max(0, x(r.end) - x(t.due)) }} />}
            {t.due && <span aria-hidden className="pointer-events-none absolute top-[13px] size-2.5 rotate-45 border border-card bg-foreground" style={{ left: x(t.due) + px / 2 - 5 }} />}
          </>
        ) : (
          <span className="px-3 text-xs leading-9 text-muted-foreground">{tt('No dates')}</span>
        )}
      </div>
    </div>
  )
}
