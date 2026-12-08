import { addDays, format, getDay, parseISO, startOfWeek } from 'date-fns'
import type { Priority, Status, TaskType } from './types'

export type Captured = {
  title: string; tags: string[]; priority: Priority; urgent: boolean | null; project: string; due: string
  env: string; status: Status | ''; stakeholder: string; approver: string; links: string[]
  assignee: string; estimate: number | null; type: TaskType; start: string
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const STATUS: Record<string, Status> = { backlog: 'backlog', todo: 'backlog', progress: 'inprogress', inprogress: 'inprogress', doing: 'inprogress', waiting: 'waiting', blocked: 'waiting', done: 'done' }
const TYPE: Record<string, TaskType> = { feature: 'feature', feat: 'feature', bug: 'bug', fix: 'bug', chore: 'chore', research: 'research', spike: 'research' }
const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/** yyyy-MM-dd for "today", "tomorrow", "in 3d", a weekday name (next one after today), "next mon" (that day next week) or an ISO date; '' if unknown. */
export function dueFrom(phrase: string, today: string): string {
  const w = phrase.toLowerCase().trim()
  const base = parseISO(today)
  if (w === 'today') return today
  if (w === 'tomorrow') return ymd(addDays(base, 1))
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w
  const inN = w.match(/^in (\d{1,3})d$/)
  if (inN) return ymd(addDays(base, +inN[1]))
  const next = w.match(/^next (\w+)$/)
  const i = DAYS.indexOf((next ? next[1] : w).slice(0, 3))
  if (i < 0) return ''
  if (next) return ymd(addDays(startOfWeek(base, { weekStartsOn: 1 }), 7 + ((i + 6) % 7)))
  return ymd(addDays(base, ((i - getDay(base) + 6) % 7) + 1))
}

/**
 * One task per line: `- Fix login start:mon #auth @Billing_API !high due fri env:dev status:progress ask:Ann ok:Bob to:Cid type:bug ~3h link:https://x.y`.
 * `!` or `!high` high priority, `!low` low, `!!` high and urgent. Underscores in @project and names become spaces.
 * Bullets and numbering are ignored.
 */
export function parseCapture(text: string, today: string): Captured[] {
  const sp = (s: string) => s.replace(/_/g, ' ')
  return text.split('\n').flatMap((raw) => {
    let line = raw.trim()
    while (/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/.test(line)) line = line.replace(/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/, '')
    const c: Captured = { title: '', tags: [], priority: '', urgent: null, project: '', due: '', env: '', status: '', stakeholder: '', approver: '', links: [], assignee: '', estimate: null, type: '', start: '' }
    const word = (re: RegExp, set: (v: string) => boolean | void) => { line = line.replace(re, (m, lead, v) => (set(v) === false ? m : lead)) }
    word(/(^|\s)due\s+((?:next\s+|in\s+)?\S+)/i, (v) => { c.due = dueFrom(v, today); return !!c.due })
    line = line.replace(/(^|\s)#(\S+)/g, (_, lead, t) => (c.tags.push(t), lead))
    line = line.replace(/(^|\s)link:(\S+)/gi, (_, lead, u) => (c.links.push(u), lead))
    word(/(^|\s)@(\S+)/, (v) => { c.project = sp(v) })
    word(/(^|\s)env:(\S+)/i, (v) => { c.env = v })
    word(/(^|\s)status:(\S+)/i, (v) => { const s = STATUS[v.toLowerCase()]; if (!s) return false; c.status = s })
    word(/(^|\s)ask:(\S+)/i, (v) => { c.stakeholder = sp(v) })
    word(/(^|\s)ok:(\S+)/i, (v) => { c.approver = sp(v) })
    word(/(^|\s)start:(\S+)/i, (v) => { c.start = dueFrom(v, today); return !!c.start })
    word(/(^|\s)to:(\S+)/i, (v) => { c.assignee = sp(v) })
    word(/(^|\s)type:(\S+)/i, (v) => { const k = TYPE[v.toLowerCase()]; if (!k) return false; c.type = k })
    word(/(^|\s)~(\d+(?:\.\d+)?)h(?=\s|$)/i, (v) => { c.estimate = +v })
    line = line.replace(/(^|\s)(!!|!low|!high|!)(?=\s|$)/i, (_, lead, p) => { const k = p.toLowerCase(); c.priority = k === '!low' ? 'low' : 'high'; if (k === '!!') c.urgent = true; return lead })
    c.title = line.replace(/\s+/g, ' ').trim()
    return c.title ? [c] : []
  })
}

export type TokenKind = 'project' | 'tag' | 'env' | 'status' | 'person' | 'due' | 'start' | 'priority' | 'link' | 'type' | 'estimate'
export type Seg = { text: string; kind?: TokenKind; value?: string }

/** Splits text into plain and token pieces (same rules as parseCapture) so the box can show tokens as chips. */
export function tokenize(text: string, today: string): Seg[] {
  const re = /(?<=^|\s)(due[ \t]+(?:next[ \t]+|in[ \t]+)?\S+|#\S+|@\S+|link:\S+|env:\S+|status:\S+|ask:\S+|ok:\S+|to:\S+|start:\S+|type:\S+|~\d+(?:\.\d+)?h|!!|!low|!high|!)(?=\s|$)/gi
  const out: Seg[] = []
  let at = 0
  for (const m of text.matchAll(re)) {
    const w = m[1], l = w.toLowerCase()
    let kind: TokenKind | undefined, value = ''
    if (l.startsWith('due')) { value = w.replace(/^due\s+/i, ''); if (dueFrom(value, today)) kind = 'due' }
    else if (l[0] === '#') { kind = 'tag'; value = w.slice(1) }
    else if (l[0] === '@') { kind = 'project'; value = w.slice(1) }
    else if (l.startsWith('link:')) kind = 'link'
    else if (l.startsWith('env:')) { kind = 'env'; value = w.slice(4) }
    else if (l.startsWith('status:')) { if (STATUS[l.slice(7)]) { kind = 'status'; value = STATUS[l.slice(7)] } }
    else if (l.startsWith('ask:') || l.startsWith('ok:') || l.startsWith('to:')) kind = 'person'
    else if (l.startsWith('start:')) { value = w.slice(6); if (dueFrom(value, today)) kind = 'start' }
    else if (l.startsWith('type:')) { if (TYPE[l.slice(5)]) { kind = 'type'; value = TYPE[l.slice(5)] } }
    else if (l[0] === '~') kind = 'estimate'
    else kind = 'priority'
    if (!kind) continue
    if (m.index! > at) out.push({ text: text.slice(at, m.index) })
    out.push({ text: w, kind, value })
    at = m.index! + w.length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

export type Sources = { projects: string[]; tags: string[]; envs: string[]; people: string[] }
export type Suggestion = { label: string; insert: string; kind: TokenKind | 'new'; value?: string }
const DUE_WORDS = ['today', 'tomorrow', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'next mon', 'next fri', 'in 3d', 'in 7d']

/** What to offer for the word being typed before `caret`: the range to replace and the matching items; null when nothing applies. */
export function suggest(text: string, caret: number, src: Sources): { from: number; items: Suggestion[] } | null {
  const before = text.slice(0, caret)
  const us = (s: string) => s.replace(/\s+/g, '_')
  const pick = (all: string[], q: string) => {
    const l = q.toLowerCase(), uniq = [...new Set(all.filter(Boolean))]
    return [...uniq.filter((x) => x.toLowerCase().startsWith(l)), ...uniq.filter((x) => !x.toLowerCase().startsWith(l) && x.toLowerCase().includes(l))].slice(0, 6)
  }
  const due = before.match(/(?:^|\s)due[ \t]+((?:next[ \t]+|in[ \t]+)?\S*)$/i)
  if (due) {
    const q = due[1], items = DUE_WORDS.filter((w) => w.startsWith(q.toLowerCase()) && w !== q.toLowerCase()).slice(0, 6).map((w) => ({ label: w, insert: w, kind: 'due' as const, value: w }))
    return items.length ? { from: caret - q.length, items } : null
  }
  const w = before.match(/(?:^|\s)(\S*)$/)![1]
  const from = caret - w.length
  const at = (prefix: string, kind: TokenKind, all: string[], mk: (x: string) => string = us) => {
    const q = w.slice(prefix.length), hits = pick(all.map(mk), q.replace(/ /g, '_'))
    return hits.map((x) => ({ label: x.replace(/_/g, ' '), insert: prefix + x, kind, value: x }))
  }
  const lw = w.toLowerCase()
  if (w[0] === '@') {
    const items: Suggestion[] = at('@', 'project', src.projects)
    if (w.length > 1 && !items.length) items.push({ label: w.slice(1).replace(/_/g, ' '), insert: w, kind: 'new' })
    return { from, items }
  }
  if (w[0] === '#') return { from, items: at('#', 'tag', src.tags, (x) => x) }
  if (lw.startsWith('env:')) return { from, items: at(w.slice(0, 4), 'env', src.envs, (x) => x) }
  if (lw.startsWith('ask:')) return { from, items: at(w.slice(0, 4), 'person', src.people) }
  if (lw.startsWith('ok:') || lw.startsWith('to:')) return { from, items: at(w.slice(0, 3), 'person', src.people) }
  if (lw.startsWith('start:')) {
    const q = lw.slice(6), items = DUE_WORDS.filter((x) => !x.includes(' ') && x.startsWith(q) && x !== q).slice(0, 6).map((x) => ({ label: x, insert: w.slice(0, 6) + x, kind: 'start' as const, value: x }))
    return items.length ? { from, items } : null
  }
  if (lw.startsWith('type:')) return { from, items: ['feature', 'bug', 'chore', 'research'].filter((s) => s.startsWith(lw.slice(5)) && s !== lw.slice(5)).map((s) => ({ label: s, insert: w.slice(0, 5) + s, kind: 'type' as const, value: s })) }
  if (lw.startsWith('status:')) {
    const items = ['backlog', 'progress', 'waiting', 'done'].filter((s) => s.startsWith(lw.slice(7))).map((s) => ({ label: s, insert: w.slice(0, 7) + s, kind: 'status' as const, value: STATUS[s] }))
    return { from, items }
  }
  if (w[0] === '!') return { from, items: ['!!', '!high', '!low', '!'].filter((s) => s.startsWith(lw) && s !== lw).map((s) => ({ label: s, insert: s, kind: 'priority' as const })) }
  return null
}

/** One property the Quick add chips can set on a line; the regex finds the token already there (tags only add). */
export const SLOTS = {
  project: /(^|\s)@\S+/, due: /(^|\s)due[ \t]+(?:next[ \t]+|in[ \t]+)?\S+/i, start: /(^|\s)start:\S+/i, priority: /(^|\s)(?:!!|!low|!high|!)(?=\s|$)/i,
  type: /(^|\s)type:\S+/i, assignee: /(^|\s)to:\S+/i, estimate: /(^|\s)~\d+(?:\.\d+)?h(?=\s|$)/i, env: /(^|\s)env:\S+/i, tag: null,
} as const
export type Slot = keyof typeof SLOTS

/** Puts one token on the line holding `caret`, replacing the one already there; an empty token only removes. Returns the text and the end of that line. */
export function setToken(text: string, caret: number, slot: Slot, token: string): { text: string; caret: number } {
  const from = text.lastIndexOf('\n', caret - 1) + 1, nl = text.indexOf('\n', caret), to = nl < 0 ? text.length : nl
  let line = text.slice(from, to)
  const re = SLOTS[slot]
  const m = re?.exec(line)
  if (m) line = (line.slice(0, m.index) + line.slice(m.index + m[0].length)).trimEnd()
  if (m?.index === 0) line = line.trimStart()
  if (token) line = line + (line && !/\s$/.test(line) ? ' ' : '') + token
  return { text: text.slice(0, from) + line + text.slice(to), caret: from + line.length }
}
