import dagre from '@dagrejs/dagre'
import { Background, Controls, Handle, MarkerType, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, useReactFlow, useViewport, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { AlertTriangle, ArrowDown, ArrowRight, CircleCheck, Download, Eye, GitFork, Link2, Lock, Maximize2, Route } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { diagramSvg, type DiagramBand, type DiagramEdge, type DiagramNode } from '@/lib/diagram'
import { useT } from '@/lib/i18n'
import { criticalPath, downstream, hideDoneGroups, isBlocked, isReady, quadrantOf, scheduleConflicts, topBlockers, upstream, wouldCycle } from '@/lib/tasks'
import { QUADRANTS, STATUSES, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Hint } from '@/components/ui/tooltip'
import { DueStamp, lightCard, TagChip, today, useProjectCard } from './TaskCard'

const W = 264, H = 140, GAP = 24

type Dir = 'LR' | 'TB'
type Data = { task: Task; blocked: boolean; ready: boolean; dir: Dir; quadrant: (typeof QUADRANTS)[number] | undefined }

function TaskNode({ data }: NodeProps<Node<Data>>) {
  const t = useT()
  const { task, blocked, ready, dir, quadrant } = data
  const status = STATUSES.find((s) => s.id === task.status)!
  const pc = useProjectCard(task.project, false)
  return (
    <div style={pc.style} className={cn('float flex h-[140px] w-[264px] cursor-pointer overflow-hidden rounded-xl border border-section bg-card-raised text-left hover-lift', lightCard, pc.className)}>
      <Handle type="target" position={dir === 'LR' ? Position.Left : Position.Top} />
      <span className={cn('w-1.5 shrink-0', status.dot)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{t(status.label)}</span>{ready && <span className="rounded-md bg-[var(--good)]/20 px-1.5 py-0.5 text-foreground">{t('Ready')}</span>}
          <span className="ml-auto"><DueStamp task={task} /></span>
        </div>
        <div className={cn('line-clamp-2 text-sm leading-snug font-medium', task.status === 'done' && 'text-muted-foreground line-through')}>{task.title}</div>
        {task.tags.length > 0 && (
          <div className="flex items-center gap-1 overflow-hidden">
            {task.tags.slice(0, 3).map((x) => <TagChip key={x} tag={x} />)}
            {task.tags.length > 3 && <span className="text-xs text-muted-foreground">+{task.tags.length - 3}</span>}
          </div>
        )}
        <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
          {quadrant && <span className="flex shrink-0 items-center gap-1.5"><span className={cn('size-1.5 rounded-full', quadrant.dot)} />{quadrant.priority === 'high' ? t('High') : t('Low')}{quadrant.urgent ? ` · ${t('Urgent')}` : ''}</span>}
          <span className="min-w-0 flex-1 truncate text-right">{[task.project, task.env].filter(Boolean).join(' · ')}</span>
          {task.links.length > 0 && <Link2 className="size-3.5 shrink-0" aria-label={t('{n} links', { n: task.links.length })} />}
          {blocked && <Lock className="size-3.5 shrink-0 text-primary" aria-label={t('Blocked by an open dependency')} />}
        </div>
      </div>
      <Handle type="source" position={dir === 'LR' ? Position.Right : Position.Bottom} />
    </div>
  )
}

function BandLabel({ data }: NodeProps<Node<{ text: string }>>) {
  return <div className="w-72 text-xs text-muted-foreground">{data.text}</div>
}

const STATUS_HEX: Record<Task['status'], string> = { backlog: '#9b9ba2', inprogress: '#c2410c', waiting: '#a16207', done: '#059669' }
const nodeTypes = { task: TaskNode, band: BandLabel }
/** Opening view: 100% zoom with the top-left of the first group in view. */
const HOME = { x: 32, y: 56, zoom: 1 }

function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function themeColors() {
  const v = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
  return { bg: v('--background'), card: v('--card-raised'), line: v('--section'), text: v('--foreground'), muted: v('--muted-foreground'), accent: v('--primary'), bad: v('--destructive') }
}

type View = { dir: Dir; crit: boolean; ready: boolean; finished: boolean; impact: boolean }

const bar = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none'

function Tool({ label, on, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Hint text={label}>
      <button onClick={onClick} aria-label={label} aria-pressed={on} className={cn(bar, on && 'bg-foreground text-background hover:bg-foreground hover:text-background')}>{children}</button>
    </Hint>
  )
}

/** One compact bar: view actions, then the analysis toggles. Labels hide on narrow screens (tooltip stays). */
function Nav({ v, set, onExport }: { v: View; set: (p: Partial<View>) => void; onExport: () => void }) {
  const t = useT()
  const { setViewport, fitView } = useReactFlow()
  const { zoom } = useViewport()
  const text = (s: string) => <span className="max-md:hidden">{s}</span>
  return (
    <Panel position="top-left" className="float flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-0.5 rounded-xl border border-section bg-card-raised p-1">
      <Hint text={t('Reset to 100%')}><button onClick={() => setViewport(HOME, { duration: 200 })} className={cn(bar, 'w-12 justify-center font-mono')} aria-live="polite">{Math.round(zoom * 100)}%</button></Hint>
      <Tool label={t('Fit')} onClick={() => fitView({ padding: 0.1, minZoom: 0.1, maxZoom: 1, duration: 200 })}><Maximize2 className="size-4" />{text(t('Fit'))}</Tool>
      <Tool label={t('Export SVG')} onClick={onExport}><Download className="size-4" />{text(t('Export SVG'))}</Tool>
      <span aria-hidden className="mx-1 h-4 w-px bg-border" />
      <Tool label={t('Impact')} on={v.impact} onClick={() => set({ impact: !v.impact })}><GitFork className="size-4" />{text(t('Impact'))}</Tool>
      <Tool label={t('Critical path')} on={v.crit} onClick={() => set({ crit: !v.crit })}><Route className="size-4" />{text(t('Critical path'))}</Tool>
      <Tool label={t('Ready')} on={v.ready} onClick={() => set({ ready: !v.ready })}><CircleCheck className="size-4" />{text(t('Ready'))}</Tool>
      <Tool label={t('Show finished')} on={v.finished} onClick={() => set({ finished: !v.finished })}><Eye className="size-4" />{text(t('Show finished'))}</Tool>
      <Tool label={v.dir === 'LR' ? t('Left to right') : t('Top to bottom')} onClick={() => set({ dir: v.dir === 'LR' ? 'TB' : 'LR' })}>{v.dir === 'LR' ? <ArrowRight className="size-4" /> : <ArrowDown className="size-4" />}{text(v.dir === 'LR' ? t('Left to right') : t('Top to bottom'))}</Tool>
    </Panel>
  )
}

export function DepGraph(props: { onOpen: (t: Task) => void }) {
  return <ReactFlowProvider><Graph {...props} /></ReactFlowProvider>
}

/** Goes to the opening view when the set of shown tasks changes (not when impact mode only dims nodes). */
function HomeOnLoad({ sig }: { sig: string }) {
  const { setViewport } = useReactFlow()
  useEffect(() => { setViewport(HOME) }, [sig, setViewport])
  return null
}

function Graph({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const mapOpacity = useStore((s) => s.settings.mapOpacity)
  const rf = useReactFlow()
  const all = useStore((s) => s.tasks)
  const days = useStore((s) => s.settings.urgentDays)
  const save = useStore((s) => s.save)
  const notify = useStore((s) => s.notify)
  const visible = useVisible()
  const [v, setV] = useState<View>({ dir: 'LR', crit: false, ready: false, finished: false, impact: false })
  const set = (p: Partial<View>) => { setV((x) => ({ ...x, ...p })); if ('impact' in p) setSel(null) }
  const [sel, setSel] = useState<string | null>(null)
  const tasks = useMemo(() => (v.finished ? visible : hideDoneGroups(visible)), [visible, v.finished])
  const hidden = visible.length - tasks.length
  const now = today()

  const { nodes, edges, linked, waiting } = useMemo(() => {
    const ids = new Set(tasks.map((x) => x.id))
    const edges: Edge[] = tasks.flatMap((x) => x.dependsOn.filter((d) => ids.has(d)).map((d) => ({ id: `${d}>${x.id}`, source: d, target: x.id, type: 'smoothstep' })))
    const linkedIds = new Set(edges.flatMap((e) => [e.source, e.target]))
    const linked = tasks.filter((x) => linkedIds.has(x.id))
    const alone = tasks.filter((x) => !linkedIds.has(x.id))

    const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}))
    g.setGraph({ rankdir: v.dir, nodesep: GAP, ranksep: 96 })
    linked.forEach((x) => g.setNode(x.id, { width: W, height: H }))
    edges.forEach((e) => g.setEdge(e.source, e.target))
    dagre.layout(g)

    const make = (x: Task, px: number, py: number): Node<Data> => ({
      id: x.id, type: 'task', position: { x: px, y: py }, draggable: false,
      data: { task: x, blocked: isBlocked(x, all), ready: isReady(x, all), dir: v.dir, quadrant: QUADRANTS.find((q) => q.id === quadrantOf(x, days, now)) },
    })
    const out: Node[] = []
    let bottom = 0, width = 0
    linked.forEach((x) => {
      const p = g.node(x.id)
      out.push(make(x, p.x - W / 2, p.y - H / 2))
      bottom = Math.max(bottom, p.y + H / 2); width = Math.max(width, p.x + W / 2)
    })
    if (linked.length) out.push({ id: 'band-chain', type: 'band', position: { x: 0, y: -32 }, data: { text: t('Linked tasks') }, draggable: false, selectable: false })
    const cols = Math.max(2, Math.min(5, Math.floor((width + GAP) / (W + GAP)) || 4))
    const top = linked.length ? bottom + 72 : 0
    if (alone.length) out.push({ id: 'band-alone', type: 'band', position: { x: 0, y: top - 32 }, data: { text: t('No dependencies') }, draggable: false, selectable: false })
    alone.forEach((x, i) => out.push(make(x, (i % cols) * (W + GAP), top + Math.floor(i / cols) * (H + GAP))))
    return { nodes: out, edges, linked, waiting: tasks.filter((x) => isBlocked(x, all)).length }
  }, [tasks, all, days, now, v.dir, t])

  const crit = useMemo(() => criticalPath(tasks), [tasks])
  const critEdges = useMemo(() => new Set(crit.slice(1).map((id, i) => `${crit[i]}>${id}`)), [crit])
  const conflicts = useMemo(() => scheduleConflicts(tasks), [tasks])
  const conflictSet = useMemo(() => new Set(conflicts.map((c) => `${c.from}>${c.to}`)), [conflicts])
  const ready = useMemo(() => new Set(tasks.filter((x) => isReady(x, all)).map((x) => x.id)), [tasks, all])
  const blockers = useMemo(() => topBlockers(tasks), [tasks])

  const down = useMemo(() => (v.impact && sel ? downstream(all, sel) : null), [v.impact, sel, all])
  const up = useMemo(() => (v.impact && sel ? upstream(all, sel) : null), [v.impact, sel, all])
  const dim = useMemo(() => (sel && down && up ? new Set([sel, ...down.map((x) => x.id), ...up.map((x) => x.id)]) : v.ready ? ready : null), [sel, down, up, v.ready, ready])
  const shownNodes = useMemo(() => (dim ? nodes.map((n) => (n.type === 'task' ? { ...n, style: { opacity: dim.has(n.id) ? 1 : 0.2 }, selected: n.id === sel } : n)) : nodes), [nodes, dim, sel])
  const shownEdges = useMemo(() => edges.map((e) => {
    const open = tasks.find((x) => x.id === e.source)!.status !== 'done'
    const bad = conflictSet.has(e.id)
    const isCrit = v.crit && critEdges.has(e.id)
    const color = bad ? 'var(--destructive)' : open ? 'var(--primary)' : 'var(--muted-foreground)'
    const faded = dim && !(dim.has(e.source) && dim.has(e.target))
    return {
      ...e, markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: isCrit ? 3.5 : 1.5, strokeDasharray: open ? '6 4' : undefined, opacity: faded ? 0.15 : 1 },
      label: bad ? '⚠' : open ? t('blocks') : undefined, labelStyle: { fill: color, fontSize: 11 },
      labelBgStyle: { fill: 'var(--card)' }, labelBgPadding: [4, 2] as [number, number],
    }
  }), [edges, tasks, conflictSet, critEdges, v.crit, dim, t])
  const summary = down && up ? t('Blocks {n} tasks ({o} open), waits on {u} ({uo} open)', { n: down.length, o: down.filter((x) => x.status !== 'done').length, u: up.length, uo: up.filter((x) => x.status !== 'done').length }) : ''
  const critEnd = crit.length ? tasks.find((x) => x.id === crit[crit.length - 1])?.due : ''
  const critText = crit.length ? t('Critical path: {n} tasks (longest chain of open tasks)', { n: crit.length }) + (critEnd ? ` · ${t('ends {d}', { d: format(parseISO(critEnd), 'MMM d') })}` : '') : t('No chain of open tasks')

  const connect = (c: Connection) => {
    const dep = all.find((x) => x.id === c.source), target = all.find((x) => x.id === c.target)
    if (!dep || !target || dep.id === target.id || target.dependsOn.includes(dep.id)) return
    if (dep.project !== target.project) return notify(t('Dependencies must stay inside one project'))
    if (wouldCycle(all, target.id, dep.id)) return notify(t('That would make a loop'))
    save({ ...target, dependsOn: [...target.dependsOn, dep.id] })
  }
  const removeEdge = (_: unknown, e: Edge) => {
    const target = all.find((x) => x.id === e.target)
    if (target && confirm(t('Remove this dependency?'))) save({ ...target, dependsOn: target.dependsOn.filter((d) => d !== e.source) })
  }
  const focusBlocker = (id: string) => {
    const n = nodes.find((x) => x.id === id)
    setV((x) => ({ ...x, impact: true })); setSel(id)
    if (n) rf.setCenter(n.position.x + W / 2, n.position.y + H / 2, { zoom: 1, duration: 300 })
  }
  const exportSvg = () => {
    const dn: DiagramNode[] = nodes.filter((n) => n.type === 'task').map((n) => {
      const { task } = n.data as Data
      const st = STATUSES.find((x) => x.id === task.status)!
      return { id: n.id, x: n.position.x, y: n.position.y, title: task.title, meta: [task.project, task.env].filter(Boolean).join(' · '), status: t(st.label), stripe: STATUS_HEX[task.status], done: task.status === 'done' }
    })
    const byId = new Map(tasks.map((x) => [x.id, x]))
    const de: DiagramEdge[] = edges.map((e) => ({ from: e.source, to: e.target, open: byId.get(e.source)!.status !== 'done', critical: v.crit && critEdges.has(e.id), conflict: conflictSet.has(e.id) }))
    const db: DiagramBand[] = nodes.filter((n) => n.type === 'band').map((n) => ({ text: (n.data as { text: string }).text, x: n.position.x, y: n.position.y }))
    download('dependencies.svg', diagramSvg(dn, de, db, themeColors(), v.dir))
  }

  if (!nodes.length) return <p className="float rounded-2xl border border-section bg-card p-10 text-center text-sm text-muted-foreground">{hidden ? t('All {n} tasks are finished and hidden.', { n: hidden }) : t('No tasks yet.')}</p>
  return (
    <figure className="float overflow-hidden rounded-2xl border border-section bg-card">
      <div className="h-[72vh]" role="img" aria-label={t('{n} tasks, {l} linked by dependencies, {w} waiting on an open dependency', { n: tasks.length, l: linked.length, w: waiting })}>
        <ReactFlow defaultViewport={HOME} nodes={shownNodes} edges={shownEdges} nodeTypes={nodeTypes} minZoom={0.1}
          nodesDraggable={false} nodesConnectable connectOnClick={false} onConnect={connect} onEdgeClick={removeEdge} proOptions={{ hideAttribution: true }}
          onNodeClick={(_, n) => n.type === 'task' && (v.impact ? setSel(n.id) : onOpen((n.data as Data).task))}
          onPaneClick={() => setSel(null)}>
          <HomeOnLoad sig={nodes.map((n) => n.id).join() + v.dir} />
          <Background gap={20} color="var(--border)" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable style={{ opacity: mapOpacity }} className="!m-3 !rounded-xl !border !bg-card-raised !shadow-lg transition-opacity hover:!opacity-100" maskColor="rgb(0 0 0 / 0.12)" nodeColor={(n) => (n.type === 'task' ? (STATUS_HEX[(n.data as Data).task.status]) : 'transparent')} />
          <Nav v={v} set={set} onExport={exportSvg} />
        </ReactFlow>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-[11px] text-muted-foreground" aria-label={t('Legend')}>
            {STATUSES.map((x) => <span key={x.id} className="flex items-center gap-1.5"><span className={cn('h-3 w-1.5 rounded-sm', x.dot)} />{t(x.label)}</span>)}
            <span className="flex items-center gap-1.5"><svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke="var(--primary)" strokeWidth="1.5" strokeDasharray="6 4" /></svg>{t('Waiting')}</span>
            <span className="flex items-center gap-1.5"><svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke="var(--muted-foreground)" strokeWidth="1.5" /></svg>{t('Satisfied')}</span>
            <span className="flex items-center gap-1.5"><svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="6 4" /></svg>{t('Conflict')}</span>
      </div>
      {(v.impact || v.crit || conflicts.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t px-4 py-2.5 text-xs text-muted-foreground">
          {v.impact && <span>{summary || t('Click a task to see what it blocks and waits on')}</span>}
          {v.crit && <span>{critText}</span>}
          {conflicts.length > 0 && <span className="flex items-center gap-1.5 text-destructive"><AlertTriangle className="size-3.5" />{t('{n} due-date conflicts: a task is due before what it waits for', { n: conflicts.length })}</span>}
        </div>
      )}
      {blockers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t px-4 py-2.5 text-xs">
          <span className="text-muted-foreground">{t('Blocking the most work')}</span>
          {blockers.map((b) => (
            <button key={b.task.id} onClick={() => focusBlocker(b.task.id)} className="inline-flex h-7 max-w-64 items-center gap-1.5 rounded-lg border px-2.5 hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
              <span className="truncate">{b.task.title}</span><span className="font-mono text-muted-foreground">({b.count})</span>
            </button>
          ))}
        </div>
      )}
      <figcaption className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        {t('Arrows run from a task to what it unblocks. Drag from a card edge to another card to add a dependency; click an arrow to remove it.')} {t('{w} of {n} tasks are waiting on an open dependency.', { w: waiting, n: tasks.length })}{hidden > 0 && ` ${t('{n} finished tasks hidden.', { n: hidden })}`}
      </figcaption>
    </figure>
  )
}
