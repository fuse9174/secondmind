import type { Task } from './types'

/** Greedy vertical packing for lane cards: items sorted by start; each takes the first row that is free by its start. */
export function packRows(items: { start: number; end: number }[], gap = 0): number[] {
  const ends: number[] = []
  return items.map((it) => {
    let r = ends.findIndex((e) => e + gap <= it.start)
    if (r < 0) { r = ends.length; ends.push(0) }
    ends[r] = it.end
    return r
  })
}

/** Ring on a card: done 100; in progress = checklist share, else time elapsed from start to due (kept between 5 and 95); waiting and backlog have none. */
export function ringPercent(t: Task, today: string): number | null {
  if (t.status === 'done') return 100
  if (t.status !== 'inprogress') return null
  if (t.checklist.length) return Math.round((100 * t.checklist.filter((c) => c.done).length) / t.checklist.length)
  if (!t.due) return null
  const start = Date.parse((t.start || t.startedAt || t.createdAt).slice(0, 10))
  const total = Date.parse(t.due) - start
  return total <= 0 ? 95 : Math.round(100 * Math.min(0.95, Math.max(0.05, (Date.parse(today) - start) / total)))
}

/** Requested-by and approver, trimmed and without repeats: the avatars on a card. */
export const people = (t: Task): string[] => [...new Set([t.stakeholder, t.approver].map((n) => n.trim()).filter(Boolean))]
export const initials = (name: string) => name.replace(/^Dr\.?\s+/i, '').split(/\s+/).map((w) => [...w][0]).join('').slice(0, 2).toUpperCase()
/** Stable hue 0-359 from a name. */
export const hue = (name: string) => [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)

/** Lane order for Group by project / environment: alphabetical, with the "none" lane last. */
export function laneOrder(keys: string[], none: string): string[] {
  return [...keys].sort((a, b) => (a === none ? 1 : b === none ? -1 : a.localeCompare(b)))
}
