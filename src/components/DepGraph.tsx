import dagre from '@dagrejs/dagre'
import { Background, Controls, MarkerType, Position, ReactFlow, type Edge, type Node } from '@xyflow/react'
import { useMemo } from 'react'
import { isBlocked } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { useStore, useVisible } from '@/store'

const W = 200, H = 52

export function DepGraph({ onOpen }: { onOpen: (t: Task) => void }) {
  const all = useStore((s) => s.tasks)
  const tasks = useVisible()
  const { nodes, edges } = useMemo(() => {
    const ids = new Set(tasks.map((t) => t.id))
    const edges: Edge[] = tasks.flatMap((t) =>
      t.dependsOn.filter((d) => ids.has(d)).map((d) => ({
        id: `${d}>${t.id}`, source: d, target: t.id, markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: 'var(--muted-foreground)' },
      })),
    )
    const linked = new Set(edges.flatMap((e) => [e.source, e.target]))
    const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}))
    g.setGraph({ rankdir: 'LR', nodesep: 24, ranksep: 72 })
    const shown = tasks.filter((t) => linked.has(t.id))
    shown.forEach((t) => g.setNode(t.id, { width: W, height: H }))
    edges.forEach((e) => g.setEdge(e.source, e.target))
    dagre.layout(g)
    const nodes: Node[] = shown.map((t) => {
      const p = g.node(t.id)
      const done = t.status === 'done'
      const blocked = isBlocked(t, all)
      return {
        id: t.id,
        position: { x: p.x - W / 2, y: p.y - H / 2 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: t.title + (blocked ? '  · blocked' : '') },
        style: {
          width: W, height: H, fontSize: 13, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: done ? 'var(--muted)' : 'var(--card)',
          color: done ? 'var(--muted-foreground)' : 'var(--foreground)',
          border: `1px solid ${blocked ? 'var(--primary)' : t.status === 'inprogress' ? 'var(--foreground)' : 'var(--input)'}`,
          textDecoration: done ? 'line-through' : 'none',
        },
      }
    })
    return { nodes, edges }
  }, [tasks, all])

  if (!nodes.length)
    return <p className="rounded-xl border p-10 text-center text-sm text-muted-foreground">No dependencies yet. Open a task and pick what it depends on.</p>
  return (
    <div className="h-[70vh] overflow-hidden rounded-2xl border bg-card">
      <ReactFlow
        nodes={nodes} edges={edges} fitView nodesDraggable={false} nodesConnectable={false}
        onNodeClick={(_, n) => onOpen(all.find((t) => t.id === n.id)!)}
      >
        <Background gap={16} color="var(--border)" />
        <Controls showInteractive={false} />
      </ReactFlow>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">Arrows point from a task to what it unblocks. Outlined in red when waiting on an open dependency.</p>
    </div>
  )
}
