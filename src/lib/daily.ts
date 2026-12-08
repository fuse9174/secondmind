import { format } from 'date-fns'
import { STATUSES, type Task } from './types'

export type Daily = { day: string; count: number; groups: { project: string; lines: string[] }[]; journal?: string }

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
  const ch = /^(Priority|Due|Start|Project|Environment|Stakeholder|Approver|Assignee|Type|Estimate|Urgent) (.+) → (.+)$/.exec(text)
  if (!ch) return ''
  const [, what, , to] = ch
  const none = to === 'none' || to === 'None'
  if (what === 'Priority') return none ? `Clear priority of ${x}` : `Set priority of ${x} to ${to}`
  if (what === 'Due') return none ? `Remove due date of ${x}` : `Reschedule ${x} to ${to}`
  if (what === 'Project') return `Move ${x} to project ${to}`
  if (what === 'Environment') return `Move ${x} to environment ${to}`
  if (what === 'Stakeholder') return `Set requester of ${x} to ${to}`
  if (what === 'Approver') return `Set approver of ${x} to ${to}`
  if (what === 'Assignee') return none ? `Unassign ${x}` : `Assign ${x} to ${to}`
  if (what === 'Start') return none ? `Remove start date of ${x}` : `Plan ${x} to start ${to}`
  if (what === 'Type') return `Set type of ${x} to ${to}`
  if (what === 'Estimate') return none ? `Clear estimate of ${x}` : `Estimate ${x} at ${to}`
  return to === 'Yes' ? `Mark ${x} as urgent` : to === 'No' ? `Mark ${x} as not urgent` : ''
}

const FIELD: Record<string, string> = { Priority: 'priority', Due: 'due date', Project: 'project', Environment: 'environment', Stakeholder: 'requester', Approver: 'approver', Assignee: 'assignee', Start: 'start date', Type: 'type', Estimate: 'estimate', Urgent: 'urgent flag' }

/** What changed on `day` (yyyy-MM-dd, local time), one sentence per task (first state of the day to the last), grouped by project. */
export function dailySummary(tasks: Task[], day: string, journal = ''): Daily {
  const rows: { at: string; project: string; line: string }[] = []
  for (const t of tasks) {
    let created = false
    let first = '', last = ''
    const fields: { at: string; text: string }[] = []
    const notes: { at: string; line: string }[] = []
    for (const h of t.history) {
      if (ymd(h.at) === day) {
        if (h.kind) notes.push({ at: h.at, line: `${h.kind === 'decision' ? 'Decide on' : h.kind === 'question' ? 'Ask about' : 'Note on'} ${t.title}: ${h.text}` })
        else if (h.text === 'Created') created = true
        else {
          const st = /^(.+) → (.+)$/.exec(h.text)
          if (st && ids[st[1]] && ids[st[2]]) { first ||= ids[st[1]]; last = ids[st[2]] }
          else if (phrase(t, h.text)) fields.push(h)
        }
      }
      if (h.answeredAt && ymd(h.answeredAt) === day) notes.push({ at: h.answeredAt, line: `Get an answer on ${t.title}: ${h.answer}` })
    }
    const at = [...fields, ...notes].map((x) => x.at).concat(t.history.filter((h) => ymd(h.at) === day).map((h) => h.at)).sort().pop()
    const also = [...new Set(fields.map((f) => FIELD[f.text.split(' ')[0]]))].concat(notes.length ? ['notes'] : [])
    let line = ''
    if (created) line = `Add ${t.title}${last === 'done' ? ' and finish it' : ''}`
    else if (first && first !== last) line = phrase(t, `${STATUSES.find((x) => x.id === first)!.label} → ${STATUSES.find((x) => x.id === last)!.label}`) + (also.length ? ` (also ${also.join(', ')})` : '')
    else if (fields.length === 1 && !notes.length) line = phrase(t, fields[0].text)
    else if (fields.length) line = `Update ${t.title}: ${also.join(', ')}`
    else if (notes.length) line = notes.sort((a, b) => a.at.localeCompare(b.at)).pop()!.line
    if (line) rows.push({ at: at!, project: t.project || 'No project', line })
  }
  rows.sort((a, b) => a.at.localeCompare(b.at))
  const projects = [...new Set(rows.map((r) => r.project))].sort()
  return { day, count: rows.length, groups: projects.map((project) => ({ project, lines: rows.filter((r) => r.project === project).map((r) => r.line) })), ...(journal.trim() && { journal: journal.trim() }) }
}

export function dailyText(d: Daily, heading: string): string {
  const j = d.journal ? ['Journal', d.journal] : []
  if (!d.count) return [heading, ...(j.length ? [] : ['- Nothing changed']), ...j].join('\n')
  return [heading, ...d.groups.flatMap((g) => [g.project, ...g.lines.map((l) => `- ${l}`)]), ...j].join('\n')
}
