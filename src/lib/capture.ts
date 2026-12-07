import { addDays, format, getDay, parseISO, startOfWeek } from 'date-fns'
import type { Priority, Status } from './types'

export type Captured = {
  title: string; tags: string[]; priority: Priority; urgent: boolean | null; project: string; due: string
  env: string; epic: string; status: Status | ''; stakeholder: string; approver: string; links: string[]
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const STATUS: Record<string, Status> = { backlog: 'backlog', todo: 'backlog', progress: 'inprogress', inprogress: 'inprogress', doing: 'inprogress', waiting: 'waiting', blocked: 'waiting', done: 'done' }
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
 * One task per line: `- Fix login #auth @Billing_API !high due fri env:dev epic:Checkout status:progress ask:Ann ok:Bob link:https://x.y`.
 * `!` or `!high` high priority, `!low` low, `!!` high and urgent. Underscores in @project, epic and names become spaces.
 * Bullets and numbering are ignored.
 */
export function parseCapture(text: string, today: string): Captured[] {
  const sp = (s: string) => s.replace(/_/g, ' ')
  return text.split('\n').flatMap((raw) => {
    let line = raw.trim()
    while (/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/.test(line)) line = line.replace(/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/, '')
    const c: Captured = { title: '', tags: [], priority: '', urgent: null, project: '', due: '', env: '', epic: '', status: '', stakeholder: '', approver: '', links: [] }
    const word = (re: RegExp, set: (v: string) => boolean | void) => { line = line.replace(re, (m, lead, v) => (set(v) === false ? m : lead)) }
    word(/(^|\s)due\s+((?:next\s+|in\s+)?\S+)/i, (v) => { c.due = dueFrom(v, today); return !!c.due })
    line = line.replace(/(^|\s)#(\S+)/g, (_, lead, t) => (c.tags.push(t), lead))
    line = line.replace(/(^|\s)link:(\S+)/gi, (_, lead, u) => (c.links.push(u), lead))
    word(/(^|\s)@(\S+)/, (v) => { c.project = sp(v) })
    word(/(^|\s)env:(\S+)/i, (v) => { c.env = v })
    word(/(^|\s)epic:(\S+)/i, (v) => { c.epic = sp(v) })
    word(/(^|\s)status:(\S+)/i, (v) => { const s = STATUS[v.toLowerCase()]; if (!s) return false; c.status = s })
    word(/(^|\s)ask:(\S+)/i, (v) => { c.stakeholder = sp(v) })
    word(/(^|\s)ok:(\S+)/i, (v) => { c.approver = sp(v) })
    line = line.replace(/(^|\s)(!!|!low|!high|!)(?=\s|$)/i, (_, lead, p) => { const k = p.toLowerCase(); c.priority = k === '!low' ? 'low' : 'high'; if (k === '!!') c.urgent = true; return lead })
    c.title = line.replace(/\s+/g, ' ').trim()
    return c.title ? [c] : []
  })
}
