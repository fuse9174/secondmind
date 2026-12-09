import { score } from './commands'
import type { Task } from './types'

const RE = /\[\[([^\[\]\n]+?)\]\]/g

export type Link = { title: string; start: number; end: number }

/** Every `[[Task title]]` in `text`, with its position. */
export const parseLinks = (text: string): Link[] => [...text.matchAll(RE)].map((m) => ({ title: m[1].trim(), start: m.index!, end: m.index! + m[0].length }))

/** The task a link points to: title match ignoring case, an open task before a done one; undefined when none (renamed or deleted). */
export const resolve = (title: string, tasks: Task[]): Task | undefined => {
  const same = tasks.filter((t) => t.title.trim().toLowerCase() === title.trim().toLowerCase())
  return same.find((t) => t.status !== 'done') ?? same[0]
}

/** Tasks whose notes link to `task`, with the words around the link. A task never links to itself. */
export function backlinks(task: Task, tasks: Task[]): { task: Task; snippet: string }[] {
  const out: { task: Task; snippet: string }[] = []
  for (const t of tasks) {
    if (t.id === task.id) continue
    const l = parseLinks(t.notes).find((x) => resolve(x.title, tasks)?.id === task.id)
    if (!l) continue
    const from = Math.max(0, l.start - 30), to = Math.min(t.notes.length, l.end + 30)
    out.push({ task: t, snippet: (from ? '…' : '') + t.notes.slice(from, to).replace(/\s+/g, ' ').trim() + (to < t.notes.length ? '…' : '') })
  }
  return out
}

/** The unclosed `[[query` just before the caret, or null: used to open the task picker. */
export function linkQuery(text: string, caret: number): { query: string; from: number } | null {
  const m = /\[\[([^\[\]\n]*)$/.exec(text.slice(0, caret))
  return m ? { query: m[1], from: m.index } : null
}

/** Tasks to offer after `[[`: open ones first, the current project's before the rest, then best match, then newest. An empty query lists open tasks only. */
export function linkCandidates(tasks: Task[], selfId: string, query: string, project: string, max = 6): Task[] {
  const open = (x: Task) => x.status !== 'done'
  return tasks
    .filter((x) => x.id !== selfId && (query.trim() || open(x)))
    .map((x) => ({ x, s: score(query, x.title) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => +open(b.x) - +open(a.x) || +(!!project && b.x.project === project) - +(!!project && a.x.project === project) || b.s - a.s || b.x.createdAt.localeCompare(a.x.createdAt))
    .slice(0, max).map((r) => r.x)
}
