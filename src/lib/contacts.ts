import type { Contact, Task } from './types'

export const blankContact = (): Contact => ({ role: '', team: '', email: '', phone: '' })

export type Person = { name: string; cfg?: Contact; requested: number; approves: number }

/** Everyone named on a task (requested by, approver), plus saved contacts. Open tasks only count towards the totals. */
export function peopleOf(tasks: Task[], contacts: Record<string, Contact>): Person[] {
  const names = new Set([...Object.keys(contacts), ...tasks.flatMap((t) => [t.stakeholder, t.approver])].map((n) => n.trim()).filter(Boolean))
  return [...names].sort((a, b) => a.localeCompare(b)).map((name) => {
    const w = byPerson(tasks, name)
    return { name, cfg: contacts[name], requested: w.requested.length, approves: w.approves.length }
  })
}

/** Tasks tied to one person: open ones they requested or approve, and finished ones in either role. */
export function byPerson(tasks: Task[], name: string): { requested: Task[]; approves: Task[]; done: Task[] } {
  const asReq = (t: Task) => t.stakeholder.trim() === name, asApp = (t: Task) => t.approver.trim() === name
  const open = tasks.filter((t) => t.status !== 'done')
  return { requested: open.filter(asReq), approves: open.filter(asApp), done: tasks.filter((t) => t.status === 'done' && (asReq(t) || asApp(t))) }
}

/** Teams A-Z, people without a team last. */
export function groupByTeam(people: Person[]): { team: string; people: Person[] }[] {
  const teams = [...new Set(people.map((p) => p.cfg?.team ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const rest = people.filter((p) => !p.cfg?.team)
  return [...teams.map((team) => ({ team, people: people.filter((p) => p.cfg?.team === team) })), ...(rest.length ? [{ team: '', people: rest }] : [])]
}
