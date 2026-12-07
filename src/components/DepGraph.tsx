import dagre from '@dagrejs/dagre'
import { Background, Controls, Handle, MarkerType, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, useReactFlow, useViewport, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { Download, Link2, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { diagramSvg, type DiagramBand, type DiagramEdge, type DiagramNode } from '@/lib/diagram'
import { downstream, hideDoneGroups, isBlocked, quadrantOf } from '@/lib/tasks'
import { QUADRANTS, STATUSES, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Button } from '@/components/ui/button'
import { DueStamp, lightCard, TagChip, today } from './TaskCard'

const W = 264, H = 140, GAP = 24

type Data = { task: Task; blocked: boolean; quadrant: (typeof QUADRANTS)[number] | undefined }

function TaskNode({ data }: NodeProps<Node<Data>>) {
  const { task, blocked, quadrant } = data
  const status = STATUSES.find((s) => s.id === task.status)!
  return (
    <div className={cn('float flex h-[140px] w-[264px] cursor-pointer overflow-hidden rounded-xl border border-section bg-card-raised text-left hover-lift', lightCard)}>
      <Handle type="target" position={Position.Left} />
      <span className={cn('w-1.5 shrink-0', status.dot)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{status.label}</span>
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
          {quadrant && <span className="flex shrink-0 items-center gap-1.5"><span className={cn('size-1.5 rounded-full', quadrant.dot)} />{quadrant.priority === 'high' ? 'High' : 'Low'}{quadrant.urgent ? ' · Urgent' : ''}</span>}
          <span className="min-w-0 flex-1 truncate text-right">{[task.project, task.env].filter(Boolean).join(' · ')}</span>
          {task.links.length > 0 && <Link2 className="size-3.5 shrink-0" aria-label={`${task.links.length} links`} />}
          {blocked && <Lock className="size-3.5 shrink-0 text-primary" aria-label="Blocked by an open dependency" />}
        </div>
      </div>
      <Handle type="source" position={Position.Right} />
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
  return { bg: v('--background'), card: v('--card-raised'), line: v('--section'), text: v('--foreground'), muted: v('--muted-foreground'), accent: v('--primary') }
}

function Nav({ impact, setImpact, summary, onExport }: { impact: boolean; setImpact: (v: boolean) => void; summary: string; onExport: () => void }) {
  const { setViewport, fitView } = useReactFlow()
  const { zoom } = useViewport()
  return (
    <Panel position="top-left" className="float flex items-center gap-1 rounded-xl border border-section bg-card-raised p-1 text-xs">
      <span className="w-12 text-center font-mono text-muted-foreground" aria-live="polite">{Math.round(zoom * 100)}%</span>
      <Button variant="ghost" size="sm" className="h-7 rounded-lg px-2" onClick={() => setViewport(HOME, { duration: 200 })}>100%</Button>
      <Button variant="ghost" size="sm" className="h-7 rounded-lg px-2" onClick={() => fitView({ padding: 0.1, minZoom: 0.1, maxZoom: 1, duration: 200 })}>Fit</Button>
      <Button variant={impact ? 'default' : 'ghost'} size="sm" className="h-7 rounded-lg px-2" aria-pressed={impact} onClick={() => setImpact(!impact)}>Impact</Button>
      <Button variant="ghost" size="sm" className="h-7 rounded-lg px-2" onClick={onExport}><Download /> Export SVG</Button>
      {impact && <span className="px-2 text-muted-foreground">{summary || 'Click a task to see what it blocks'}</span>}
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
  const all = useStore((s) => s.tasks)
  const days = useStore((s) => s.settings.urgentDays)
  const visible = useVisible()
  const tasks = useMemo(() => hideDoneGroups(visible), [visible])
  const hidden = visible.length - tasks.length
  const now = today()

  const { nodes, edges, linked, waiting } = useMemo(() => {
    const ids = new Set(tasks.map((t) => t.id))
    const byId = new Map(tasks.map((t) => [t.id, t]))
    const edges: Edge[] = tasks.flatMap((t) =>
      t.dependsOn.filter((d) => ids.has(d)).map((d) => {
        const open = byId.get(d)!.status !== 'done'
        const color = open ? 'var(--primary)' : 'var(--muted-foreground)'
        return {
          id: `${d}>${t.id}`, source: d, target: t.id, type: 'smoothstep',
          markerEnd: { type: MarkerType.ArrowClosed, color },
          style: { stroke: color, strokeWidth: 1.5, strokeDasharray: open ? '6 4' : undefined },
          label: open ? 'blocks' : undefined,
          labelStyle: { fill: 'var(--primary)', fontSize: 11 },
          labelBgStyle: { fill: 'var(--card)' }, labelBgPadding: [4, 2] as [number, number],
        }
      }),
    )
    const linkedIds = new Set(edges.flatMap((e) => [e.source, e.target]))
    const linked = tasks.filter((t) => linkedIds.has(t.id))
    const alone = tasks.filter((t) => !linkedIds.has(t.id))

    const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}))
    g.setGraph({ rankdir: 'LR', nodesep: GAP, ranksep: 96 })
    linked.forEach((t) => g.setNode(t.id, { width: W, height: H }))
    edges.forEach((e) => g.setEdge(e.source, e.target))
    dagre.layout(g)

    const make = (t: Task, x: number, y: number): Node<Data> => ({
      id: t.id, type: 'task', position: { x, y }, draggable: false,
      data: { task: t, blocked: isBlocked(t, all), quadrant: QUADRANTS.find((q) => q.id === quadrantOf(t, days, now)) },
    })
    const out: Node[] = []
    let bottom = 0, width = 0
    linked.forEach((t) => {
      const p = g.node(t.id)
      out.push(make(t, p.x - W / 2, p.y - H / 2))
      bottom = Math.max(bottom, p.y + H / 2); width = Math.max(width, p.x + W / 2)
    })
    if (linked.length) out.push({ id: 'band-chain', type: 'band', position: { x: 0, y: -32 }, data: { text: 'Linked tasks' }, draggable: false, selectable: false })
    const cols = Math.max(2, Math.min(5, Math.floor((width + GAP) / (W + GAP)) || 4))
    const top = linked.length ? bottom + 72 : 0
    if (alone.length) out.push({ id: 'band-alone', type: 'band', position: { x: 0, y: top - 32 }, data: { text: 'No dependencies' }, draggable: false, selectable: false })
    alone.forEach((t, i) => out.push(make(t, (i % cols) * (W + GAP), top + Math.floor(i / cols) * (H + GAP))))
    return { nodes: out, edges, linked, waiting: tasks.filter((t) => isBlocked(t, all)).length }
  }, [tasks, all, days, now])

  const [impact, setImpact] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const chain = useMemo(() => (impact && sel ? downstream(all, sel) : null), [impact, sel, all])
  const focus = useMemo(() => (chain && sel ? new Set([sel, ...chain.map((t) => t.id)]) : null), [chain, sel])
  const shownNodes = useMemo(() => (focus ? nodes.map((n) => (n.type === 'task' ? { ...n, style: { opacity: focus.has(n.id) ? 1 : 0.2 }, selected: n.id === sel } : n)) : nodes), [nodes, focus, sel])
  const shownEdges = useMemo(() => (focus ? edges.map((e) => (focus.has(e.source) && focus.has(e.target) ? e : { ...e, style: { ...e.style, opacity: 0.15 } })) : edges), [edges, focus])
  const summary = chain ? `Blocks ${chain.length} ${chain.length === 1 ? 'task' : 'tasks'}, ${chain.filter((t) => t.status !== 'done').length} still open` : ''

  const exportSvg = () => {
    const dn: DiagramNode[] = nodes.filter((n) => n.type === 'task').map((n) => {
      const { task } = n.data as Data
      const st = STATUSES.find((s) => s.id === task.status)!
      return { id: n.id, x: n.position.x, y: n.position.y, title: task.title, meta: [task.project, task.env].filter(Boolean).join(' · '), status: st.label, stripe: STATUS_HEX[task.status], done: task.status === 'done' }
    })
    const byId = new Map(tasks.map((t) => [t.id, t]))
    const de: DiagramEdge[] = edges.map((e) => ({ from: e.source, to: e.target, open: byId.get(e.source)!.status !== 'done' }))
    const db: DiagramBand[] = nodes.filter((n) => n.type === 'band').map((n) => ({ text: (n.data as { text: string }).text, x: n.position.x, y: n.position.y }))
    download('dependencies.svg', diagramSvg(dn, de, db, themeColors()))
  }

  if (!nodes.length) return <p className="float rounded-2xl border border-section bg-card p-10 text-center text-sm text-muted-foreground">{hidden ? `All ${hidden} tasks are finished and hidden.` : 'No tasks yet.'}</p>
  return (
    <figure className="float overflow-hidden rounded-2xl border border-section bg-card">
      <div className="h-[72vh]" role="img" aria-label={`${tasks.length} tasks, ${linked.length} linked by dependencies, ${waiting} waiting on an open dependency`}>
        <ReactFlow defaultViewport={HOME} nodes={shownNodes} edges={shownEdges} nodeTypes={nodeTypes} minZoom={0.1}
          nodesDraggable={false} nodesConnectable={false} proOptions={{ hideAttribution: true }}
          onNodeClick={(_, n) => n.type === 'task' && (impact ? setSel(n.id) : onOpen((n.data as Data).task))}
          onPaneClick={() => setSel(null)}>
          <HomeOnLoad sig={nodes.map((n) => n.id).join()} />
          <Background gap={20} color="var(--border)" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable className="!bg-card-raised !border !rounded-lg" maskColor="rgb(0 0 0 / 0.12)" nodeColor={(n) => (n.type === 'task' ? (STATUS_HEX[(n.data as Data).task.status]) : 'transparent')} />
          <Nav impact={impact} setImpact={(v) => { setImpact(v); setSel(null) }} summary={summary} onExport={exportSvg} />
          <Panel position="top-right" className="float flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-section bg-card-raised px-3 py-2 text-xs text-muted-foreground">
            {STATUSES.map((s) => <span key={s.id} className="flex items-center gap-1.5"><span className={cn('h-3 w-1.5 rounded-sm', s.dot)} />{s.label}</span>)}
            <span className="flex items-center gap-1.5"><svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke="var(--primary)" strokeWidth="1.5" strokeDasharray="6 4" /></svg>Waiting</span>
            <span className="flex items-center gap-1.5"><svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke="var(--muted-foreground)" strokeWidth="1.5" /></svg>Satisfied</span>
          </Panel>
        </ReactFlow>
      </div>
      <figcaption className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        Arrows run from a task to what it unblocks. {waiting} of {tasks.length} tasks are waiting on an open dependency.{hidden > 0 && ` ${hidden} finished tasks hidden.`}
      </figcaption>
    </figure>
  )
}
