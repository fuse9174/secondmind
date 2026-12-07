import { addDays, format, getDay, parseISO } from 'date-fns'
import type { Priority } from './types'

export type Captured = { title: string; tags: string[]; priority: Priority; project: string; due: string }

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/** yyyy-MM-dd for "today", "tomorrow", a weekday name (next one after today) or an ISO date; '' if unknown. */
function dueFrom(word: string, today: string): string {
  const w = word.toLowerCase()
  const base = parseISO(today)
  if (w === 'today') return today
  if (w === 'tomorrow') return format(addDays(base, 1), 'yyyy-MM-dd')
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w
  const i = DAYS.indexOf(w.slice(0, 3))
  if (i < 0) return ''
  return format(addDays(base, ((i - getDay(base) + 6) % 7) + 1), 'yyyy-MM-dd')
}

/** One task per line: `- Fix login #auth @Billing_API !high due fri`. Bullets and numbering are ignored. */
export function parseCapture(text: string, today: string): Captured[] {
  return text.split('\n').flatMap((raw) => {
    let line = raw.trim()
    while (/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/.test(line)) line = line.replace(/^([-*•]|\d+[.)]|\[[ xX]?\])\s+/, '')
    let due = '', project = '', priority: Priority = ''
    const tags: string[] = []
    line = line
      .replace(/(^|\s)due\s+(\S+)/i, (m, sp, w) => ((due = dueFrom(w, today)) ? sp : m))
      .replace(/(^|\s)#(\S+)/g, (_, sp, t) => (tags.push(t), sp))
      .replace(/(^|\s)@(\S+)/, (_, sp, p) => ((project = p.replace(/_/g, ' ')), sp))
      .replace(/(^|\s)!(high)?(?=\s|$)/i, (_, sp) => ((priority = 'high'), sp))
      .replace(/\s+/g, ' ').trim()
    return line ? [{ title: line, tags, priority, project, due }] : []
  })
}
