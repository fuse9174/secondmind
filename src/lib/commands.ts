import type { SavedView } from './views'

export type Cmd = { id: string; label: string; hint?: string; dot?: string; group: 'Tasks' | 'Go to' | 'Projects' | 'Views' | 'Actions'; keys?: string[]; run: () => void }

/** Pages, in the order of the sidebar, with the letter used after G. */
export const PAGES: [string, string][] = [['Overview', 'O'], ['Today', 'D'], ['Tasks', 'T'], ['Calendar', 'C'], ['Timeline', 'L'], ['Releases', 'R'], ['Reporting', 'P']]

/** Every shortcut, one list for the sheet and the keycaps in the menu. `keys` are shown one after the other. */
export const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['Ctrl', 'K'], label: 'Command menu' }, { keys: ['/'], label: 'Search' }, { keys: ['N'], label: 'New task' }, { keys: ['C'], label: 'Quick add' },
  ...PAGES.map(([p, k]) => ({ keys: ['G', k], label: `Go to ${p}` })), { keys: ['?'], label: 'Shortcuts' }, { keys: ['Ctrl', 'Shift', 'Y'], label: "Copy yesterday's summary" },
]

/** 3 = starts with, 2 = a word starts with, 1 = contains, 0.5 = letters in order, 0 = no match. */
export function score(q: string, text: string): number {
  const s = text.toLowerCase(), w = q.toLowerCase().trim()
  if (!w) return 1
  if (s.startsWith(w)) return 3
  if (s.split(/[\s\-_/·]+/).some((x) => x.startsWith(w))) return 2
  if (s.includes(w)) return 1
  let i = 0
  for (const c of s) if (c === w[i]) i++
  return i === w.length ? 0.5 : 0
}

const MAX_TASKS = 8
const ORDER = ['Go to', 'Projects', 'Views', 'Actions', 'Tasks'] as const // tie-break: a page or action named like the query beats a task that merely starts with it

/** Groups are ordered by their best match (ties: ORDER); inside a group by score. With no query only Go to and Actions are shown. Tasks are capped at 8. */
export function rank(query: string, cmds: Cmd[]): Cmd[] {
  const q = query.trim()
  const list = q ? cmds : cmds.filter((c) => c.group === 'Go to' || c.group === 'Actions')
  const scored = list.map((c, i) => ({ c, i, s: score(q, c.label + ' ' + (c.hint ?? '')) })).filter((x) => x.s > 0)
  const groups = ORDER.map((g, o) => {
    const inGroup = scored.filter((x) => x.c.group === g).sort((a, b) => b.s - a.s || a.i - b.i)
    return { o, best: inGroup[0]?.s ?? 0, list: inGroup.map((x) => x.c).slice(0, g === 'Tasks' ? MAX_TASKS : undefined) }
  })
  return groups.filter((g) => g.best > 0).sort((a, b) => b.best - a.best || a.o - b.o).flatMap((g) => g.list)
}

export const viewCmds = (views: SavedView[], apply: (id: string) => void): Cmd[] => views.map((v) => ({ id: 'view:' + v.id, label: v.name, hint: v.tab, group: 'Views', run: () => apply(v.id) }))
