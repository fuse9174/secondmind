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
