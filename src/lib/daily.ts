import { format } from 'date-fns'
import { STATUSES, type Task } from './types'

export type Daily = { day: string; count: number; groups: { project: string; lines: string[] }[] }

const ids = Object.fromEntries(STATUSES.map((s) => [s.label, s.id]))
const ymd = (iso: string) => format(new Date(iso), 'yyyy-MM-dd')

/** One history line of `t` as something you would say to a teammate; '' when it is not worth saying. */
function phrase(t: Task, text: string): string {
  const x = t.title
  const st = /^(.+) → (.+)$/.exec(text)
  if (st && ids[st[1]] && ids[st[2]]) {
    const [from, to] = [ids[st[1]], ids[st[2]]]
    if (from === 'done') return `Reopen ${x}`
    if (to === 'done') return `Finish ${x}`
    if (to === 'backlog') return `Move ${x} back to backlog`
    if (to === 'waiting') return `Wait on ${x}`
    return from === 'waiting' ? `Resume ${x}` : `Start working on ${x}`
  }
  if (text === 'Created') return `Add ${x}`
  const ch = /^(Priority|Due|Project|Environment|Stakeholder|Approver|Urgent) (.+) → (.+)$/.exec(text)
  if (!ch) return ''
  const [, what, , to] = ch
  const none = to === 'none' || to === 'None'
  if (what === 'Priority') return none ? `Clear priority of ${x}` : `Set priority of ${x} to ${to}`
  if (what === 'Due') return none ? `Remove due date of ${x}` : `Reschedule ${x} to ${to}`
  if (what === 'Project') return `Move ${x} to project ${to}`
  if (what === 'Environment') return `Move ${x} to environment ${to}`
  if (what === 'Stakeholder') return `Set requester of ${x} to ${to}`
  if (what === 'Approver') return `Set approver of ${x} to ${to}`
  return to === 'Yes' ? `Mark ${x} as urgent` : to === 'No' ? `Mark ${x} as not urgent` : ''
}

/** What changed on `day` (yyyy-MM-dd, local time), grouped by project, read from the task histories. */
export function dailySummary(tasks: Task[], day: string): Daily {
  const rows: { at: string; project: string; line: string }[] = []
  for (const t of tasks) {
    for (const h of t.history) {
      if (ymd(h.at) === day) {
        const line = h.kind
          ? `${h.kind === 'decision' ? 'Decide on' : h.kind === 'question' ? 'Ask about' : 'Note on'} ${t.title}: ${h.text}`
          : phrase(t, h.text)
        if (line) rows.push({ at: h.at, project: t.project || 'No project', line })
      }
      if (h.answeredAt && ymd(h.answeredAt) === day) rows.push({ at: h.answeredAt, project: t.project || 'No project', line: `Get an answer on ${t.title}: ${h.answer}` })
    }
  }
  rows.sort((a, b) => a.at.localeCompare(b.at))
  const projects = [...new Set(rows.map((r) => r.project))].sort()
  return { day, count: rows.length, groups: projects.map((project) => ({ project, lines: rows.filter((r) => r.project === project).map((r) => r.line) })) }
}

export function dailyText(d: Daily, heading: string): string {
  if (!d.count) return `${heading}\n- Nothing changed`
  return [heading, ...d.groups.flatMap((g) => [g.project, ...g.lines.map((l) => `- ${l}`)])].join('\n')
}
