import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { Check, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { span } from '@/lib/tasks'
import { hue, initials, packRows, people, ringPercent, laneOrder } from '@/lib/timeline'
import { STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useVisible } from '@/store'
import { Count } from './Count'
import { lightCard, ProjectBadge, today as getToday } from './TaskCard'
import { useT } from '@/lib/i18n'

const ZOOMS = { week: 120, month: 36, quarter: 12 } as const
type Zoom = keyof typeof ZOOMS
type LaneBy = 'status' | 'project' | 'env'
const MONTHS_H = 36 // month labels row
const DAYS_H = 64 // day pills row
const CARD_H = 64
const PITCH = CARD_H + 12
const LANE_TOP = 48 // room for the lane chip above the first card

type Card = { task: Task; start: string; end: string }
type Lane = { key: string; label: string; cards: Card[] }

export function Timeline({ onOpen, project }: { onOpen: (t: Task) => void; project?: string }) {
  const t = useT()
  const all = useVisible()
  const tasks = useMemo(() => (project === undefined ? all : all.filter((x) => x.project === project)), [all, project])
  const now = getToday()
  const [by, setBy] = useState<LaneBy>('status')
  const [zoom, setZoom] = useState<Zoom>('week')
  const [sel, setSel] = useState(now) // the day the spine stands on
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [gen, setGen] = useState(0) // bumps when Group by or zoom changes, so the new layout fades in (not on first show)
  const box = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const px = ZOOMS[zoom]
  const [grab, setGrab] = useState(false)
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null)
  // Press on empty space (not a card, day pill or lane chip) and drag to pan; touch keeps its native scrolling.
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as HTMLElement).closest('button, a, input')) return
    drag.current = { x: e.clientX, y: e.clientY, l: e.currentTarget.scrollLeft, t: e.currentTarget.scrollTop }
    e.currentTarget.setPointerCapture(e.pointerId)
    setGrab(true)
  }
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    e.currentTarget.scrollLeft = d.l - (e.clientX - d.x)
    e.currentTarget.scrollTop = d.t - (e.clientY - d.y)
  }
  const up = () => { drag.current = null; setGrab(false) }

  const { lanes, min, days } = useMemo(() => {
    const dated = tasks.map((x) => ({ task: x, s: span(x, now) }))
    const spans = dated.flatMap((d) => (d.s ? [d.s.start, d.s.end] : [])).concat(now).sort()
    const min = format(addDays(parseISO(spans[0]), -7), 'yyyy-MM-dd')
    const days = differenceInCalendarDays(parseISO(spans.at(-1)!), parseISO(min)) + 15
    const keyOf = (x: Task) => (by === 'status' ? x.status : by === 'project' ? x.project || 'No project' : x.env || 'No environment')
    const order = by === 'status' ? ['inprogress', 'waiting', 'backlog', 'done'] : laneOrder([...new Set(tasks.map(keyOf))], by === 'project' ? 'No project' : 'No environment')
    const lanes: Lane[] = order.map((key) => ({ key, label: by === 'status' ? STATUSES.find((s) => s.id === key)!.label : key, cards: dated.filter((d) => keyOf(d.task) === key).map((d) => ({ task: d.task, start: d.s?.start ?? '', end: d.s?.end ?? '' })) })).filter((l) => l.cards.length > 0)
    lanes.forEach((l) => l.cards.sort((a, b) => a.start.localeCompare(b.start)))
    return { lanes, min, days }
  }, [tasks, now, by])

  const x = (d: string) => differenceInCalendarDays(parseISO(d), parseISO(min)) * px
  // The month label follows the day at the left edge, so it is set from the scroll position without re-rendering every card.
  const showMonth = () => {
    if (!box.current || !label.current) return
    const d = addDays(parseISO(min), Math.max(0, Math.floor((box.current.scrollLeft + 120) / px)))
    label.current.children[0].textContent = format(d, 'MMMM')
    label.current.children[1].textContent = format(d, ' yyyy')
  }
  useEffect(() => {
    if (box.current) box.current.scrollLeft = Math.max(0, x(sel) - 240)
    showMonth()
  }, [zoom, min]) // eslint-disable-line react-hooks/exhaustive-deps

  const head = MONTHS_H + (zoom === 'quarter' ? 0 : DAYS_H)
  const width = days * px
  const toggle = (k: string) => transition(() => setClosed((c) => { const n = new Set(c); n.has(k) ? n.delete(k) : n.add(k); return n }))
  const options: LaneBy[] = project === undefined ? ['status', 'project', 'env'] : ['status', 'env']
  const names = { status: 'Status', project: 'Project', env: 'Environment' } as const

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm text-muted-foreground">{t('Group by')}</span>
        <Tabs value={by} onValueChange={(v) => { setBy(v as LaneBy); setGen((g) => g + 1) }}>
          <TabsList>{options.map((o) => <TabsTrigger key={o} value={o}>{t(names[o])}</TabsTrigger>)}</TabsList>
        </Tabs>
        <Button variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => transition(() => setClosed(new Set(lanes.map((l) => l.key))))}><ChevronsDownUp />{t('Collapse all')}</Button>
        <Button variant="ghost" size="sm" className="h-8 rounded-lg" onClick={() => transition(() => setClosed(new Set()))}><ChevronsUpDown />{t('Expand all')}</Button>
        <Tabs value={zoom} onValueChange={(v) => { setZoom(v as Zoom); setGen((g) => g + 1) }} className="ml-auto">
          <TabsList>{(Object.keys(ZOOMS) as Zoom[]).map((z) => <TabsTrigger key={z} value={z} className="capitalize">{t(z)}</TabsTrigger>)}</TabsList>
        </Tabs>
      </div>
      <div ref={box} onScroll={showMonth} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={cn('float h-[72vh] overflow-auto panel rounded-3xl border border-section', grab ? 'cursor-grabbing select-none' : 'cursor-grab')}>
        <div className="relative" style={{ width: width + 48 }}>
          <div className="sticky top-0 z-20 border-b bg-card" style={{ height: head }}>
            <div className="relative" style={{ height: MONTHS_H }}>
              <span ref={label} className="sticky left-6 inline-block pt-2.5 text-base font-medium whitespace-nowrap"><span /><span className="text-muted-foreground" /></span>
            </div>
            {zoom !== 'quarter' && (
              <div key={gen} className={cn('relative', gen > 0 && 'swap')} style={{ height: DAYS_H }}>
                {Array.from({ length: days }, (_, i) => {
                  const d = addDays(parseISO(min), i), iso = format(d, 'yyyy-MM-dd'), on = iso === sel
                  return (
                    <button key={iso} onClick={() => setSel(iso)} aria-label={iso} aria-pressed={on} className="absolute top-1 flex justify-center" style={{ left: i * px + 24, width: px }}>
                      <span className={cn('grid h-[52px] place-items-center content-center rounded-2xl transition-[background-color,box-shadow] motion-reduce:transition-none', zoom === 'week' ? 'w-16' : 'w-8', on ? 'bg-foreground text-background shadow-[var(--shadow-float-lg)]' : 'hover:bg-hover', !on && iso === now && 'text-primary')}>
                        <b className={cn('font-medium', zoom === 'week' ? 'text-base' : 'text-xs')}>{format(d, 'dd')}</b>
                        {zoom === 'week' && <small className={cn('text-xs', on ? 'opacity-70' : 'text-muted-foreground')}>{format(d, 'EEE')}</small>}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          <div aria-hidden className="pointer-events-none absolute z-[5] w-px bg-section transition-[left] duration-300 motion-reduce:transition-none" style={{ left: x(sel) + px / 2 + 24, top: head - 2, bottom: 0 }}>
            <span className="absolute -top-0.5 -left-[3px] size-[7px] rounded-full bg-foreground" />
          </div>
          <div key={gen} className={gen > 0 ? 'swap' : undefined}>
          {lanes.map((lane, i) => <LaneView key={lane.key} lane={lane} n={i + 1} open={!closed.has(lane.key)} onToggle={() => toggle(lane.key)} x={x} px={px} now={now} onOpen={onOpen} showProject={by !== 'project'} />)}
          {lanes.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">{t('No tasks yet.')}</p>}
          </div>
        </div>
      </div>
      <Legend />
    </section>
  )
}

function LaneView({ lane, n, open, onToggle, x, px, now, onOpen, showProject }: { lane: Lane; n: number; open: boolean; onToggle: () => void; x: (d: string) => number; px: number; now: string; onOpen: (t: Task) => void; showProject: boolean }) {
  const t = useT()
  const dated = lane.cards.filter((c) => c.start)
  const undated = lane.cards.filter((c) => !c.start)
  const geo = dated.map((c) => {
    const left = x(c.start) + 24 + 4
    return { left, width: Math.max(px >= 100 ? px * 2.6 : 160, x(c.end) - x(c.start) + px - 8) }
  })
  const rows = packRows(geo.map((g) => ({ start: g.left, end: g.left + g.width })), 8)
  const nRows = Math.max(1, ...rows.map((r) => r + 1))
  const height = !open ? 44 : LANE_TOP + (dated.length ? nRows * PITCH : 0) + (undated.length ? PITCH * Math.ceil(undated.length / 3) + 8 : 0)
  const label = t(lane.label)
  return (
    <section aria-label={label} className="relative overflow-clip border-t transition-[height] duration-300 ease-out first:border-t-0 motion-reduce:transition-none" style={{ height }}>
      <button onClick={onToggle} aria-expanded={open} className="sticky left-6 z-10 mt-3 ml-6 inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase hover:text-foreground">
        {label}<span className="opacity-55">{String(n).padStart(2, '0')}</span><Count n={lane.cards.length} />
      </button>
      {open && dated.map((c, i) => <CardView key={c.task.id} c={c} left={geo[i].left} width={geo[i].width} top={LANE_TOP + rows[i] * PITCH} now={now} onOpen={onOpen} showProject={showProject} />)}
      {open && undated.length > 0 && (
        <div className="sticky left-12 flex flex-wrap gap-3 pl-12" style={{ top: LANE_TOP + (dated.length ? nRows * PITCH : 0), width: 'min(88vw, 960px)' }}>
          {undated.map((c) => <CardView key={c.task.id} c={c} width={300} now={now} onOpen={onOpen} showProject={showProject} flow />)}
        </div>
      )}
    </section>
  )
}

/** One task as a pill: progress ring, title, status line, and who asked for it and who approves. */
function CardView({ c, left, width, top, now, onOpen, showProject, flow }: { c: Card; left?: number; width: number; top?: number; now: string; onOpen: (t: Task) => void; showProject: boolean; flow?: boolean }) {
  const t = useT()
  const { task: k } = c
  const pct = ringPercent(k, now)
  const overdue = k.status !== 'done' && !!k.due && k.due < now
  const status = STATUSES.find((s) => s.id === k.status)!
  const line = [!c.start ? t('No dates') : `${t(status.label)}${k.status === 'inprogress' && pct !== null ? ` ${pct}%` : ''}`, overdue && t('Overdue')].filter(Boolean).join(' · ')
  const who = people(k)
  return (
    <button onClick={() => onOpen(k)} title={`${k.title}${c.start ? `: ${c.start} → ${c.end}` : ''}`}
      className={cn('float z-[6] flex items-center justify-between gap-3 rounded-[22px] border bg-card-raised px-3.5 text-left transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[var(--shadow-float-lg)] motion-reduce:transition-none motion-reduce:hover:translate-y-0', !flow && 'absolute', overdue && 'border-destructive/50', lightCard)}
      style={{ height: CARD_H, width, ...(!flow && { left, top }) }}>
      {/* the ring and title stick to the left edge while the card's start is scrolled out of view */}
      {/* sticky stays inside this wrapper, so the title can never slide under the avatars */}
      <span className="flex min-w-0 flex-1">
        <span className="sticky left-8 z-[1] flex min-w-0 max-w-[70vw] items-center gap-3">
          <Ring status={k.status} pct={pct} />
          {width >= 90 && (
            <span className="min-w-0">
              <span className={cn('block truncate text-[15px] font-medium', k.status === 'done' && 'text-muted-foreground')}>{showProject && width >= 150 && <ProjectBadge project={k.project} className="mr-1.5" />}{k.title}</span>
              {width >= 150 && <span className="block truncate text-xs text-muted-foreground">{line}</span>}
            </span>
          )}
        </span>
      </span>
      {width >= 340 && who.length > 0 && (
        <span className="ml-auto flex shrink-0">{who.map((n) => <i key={n} title={n} style={{ background: `hsl(${hue(n)} 38% 46%)` }} className="-ml-2 grid size-[26px] place-items-center rounded-full border-2 border-card-raised text-[10px] font-semibold text-white not-italic first:ml-0">{initials(n)}</i>)}</span>
      )}
    </button>
  )
}

function Ring({ status, pct }: { status: Task['status']; pct: number | null }) {
  if (status === 'done') return <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><Check className="size-3.5" strokeWidth={3} /></span>
  const c = 2 * Math.PI * 9
  return (
    <svg viewBox="0 0 24 24" className="size-[30px] shrink-0" aria-hidden>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" className={status === 'backlog' ? 'stroke-muted-foreground/50' : 'stroke-border'} strokeDasharray={status === 'backlog' ? '2 3' : undefined} />
      {status === 'waiting' && <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" strokeDasharray="3 4" className="stroke-[var(--q3-dot)]" />}
      {status === 'inprogress' && pct !== null && pct > 0 && <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-primary" strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 12 12)" />}
    </svg>
  )
}

function Legend() {
  const t = useT()
  const item = 'flex items-center gap-2'
  return (
    <div className="float grid gap-x-6 gap-y-2 panel rounded-2xl border border-section px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-3" aria-label={t('Legend')}>
      <span className={item}><span className="size-3.5 rounded-full border-2 border-border border-t-primary" />{t('Ring: checklist progress, or time elapsed to the due date')}</span>
      <span className={item}><span className="size-3.5 rounded-full border-2 border-dashed border-[var(--q3-dot)]" />{t('Dashed amber ring: waiting')}</span>
      <span className={item}><span className="h-3.5 w-6 rounded-md border border-destructive/50" />{t('Red outline: past the due date, still open')}</span>
      <span className={item}><span className="size-3.5 rounded-md bg-secondary ring-1 ring-border" />{t('Card colour: its project')}</span>
      <span className={item}><span className="h-4 w-px bg-foreground" />{t('Line: the selected day, starting on today')}</span>
      <span className={item}><span className="grid size-4 place-items-center rounded-full bg-foreground text-[8px] text-background">AB</span>{t('Initials: requested by and approver')}</span>
      <span>{t('A card runs from the start date (or creation date if never started) to the finish date, or to the due date for open tasks.')}</span>
    </div>
  )
}
