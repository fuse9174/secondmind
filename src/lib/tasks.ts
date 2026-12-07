import { addDays, format, parseISO } from 'date-fns'
import type { Task } from './types'

/** True if making `id` depend on `depId` would create a loop (or a self-dependency). */
export function wouldCycle(tasks: Task[], id: string, depId: string): boolean {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const stack = [depId]
  while (stack.length) {
    const cur = stack.pop()!
    if (cur === id) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    stack.push(...(byId.get(cur)?.dependsOn ?? []))
  }
  return false
}

export const isBlocked = (t: Task, tasks: Task[]) =>
  t.status !== 'done' &&
  t.dependsOn.some((d) => {
    const dep = tasks.find((x) => x.id === d)
    return dep && dep.status !== 'done'
  })

/** Open tasks with a due date, split around `today` (yyyy-MM-dd). */
export function bucketByDue(tasks: Task[], today: string) {
  const open = tasks.filter((t) => t.due && t.status !== 'done').sort((a, b) => a.due.localeCompare(b.due))
  return {
    overdue: open.filter((t) => t.due < today),
    today: open.filter((t) => t.due === today),
    upcoming: open.filter((t) => t.due > today),
  }
}

export type Group = { name: string; total: number; done: number }

const groupBy = (tasks: Task[], keys: (t: Task) => string[]): Group[] => {
  const m = new Map<string, Group>()
  for (const t of tasks)
    for (const k of keys(t)) {
      const g = m.get(k) ?? { name: k, total: 0, done: 0 }
      g.total++
      if (t.status === 'done') g.done++
      m.set(k, g)
    }
  return [...m.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

export function computeStats(tasks: Task[], today: string) {
  const b = bucketByDue(tasks, today)
  const done = tasks.filter((t) => t.status === 'done').length
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = format(addDays(parseISO(today), i), 'yyyy-MM-dd')
    return { date: d, count: tasks.filter((t) => t.due === d && t.status !== 'done').length }
  })
  return {
    total: tasks.length,
    done,
    inprogress: tasks.filter((t) => t.status === 'inprogress').length,
    overdue: b.overdue.length,
    today: b.today.length,
    blocked: tasks.filter((t) => isBlocked(t, tasks)).length,
    byQuadrant: (['q1', 'q2', 'q3', 'q4'] as const).map((q) => {
      const l = tasks.filter((t) => t.quadrant === q)
      return { id: q, total: l.length, done: l.filter((t) => t.status === 'done').length }
    }),
    byProject: groupBy(tasks, (t) => (t.project ? [t.project] : [])),
    byEnv: groupBy(tasks, (t) => (t.env ? [t.env] : [])),
    byTag: groupBy(tasks, (t) => t.tags),
    week,
  }
}
