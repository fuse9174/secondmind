import type { Contact, Task } from './types'

export const blankContact = (): Contact => ({ team: '', email: '', phone: '' })

export type Person = { name: string; cfg?: Contact; requested: number; approves: number }

/** Everyone named on a task (requested by, approver), plus saved contacts. Open tasks only count towards the totals. */
export function peopleOf(tasks: Task[], contacts: Record<string, Contact>): Person[] {
  const names = new Set([...Object.keys(contacts), ...tasks.flatMap((t) => [t.stakeholder, t.approver])].map((n) => n.trim()).filter(Boolean))
  const open = tasks.filter((t) => t.status !== 'done')
  return [...names].sort((a, b) => a.localeCompare(b)).map((name) => ({
    name, cfg: contacts[name],
    requested: open.filter((t) => t.stakeholder.trim() === name).length,
    approves: open.filter((t) => t.approver.trim() === name).length,
  }))
}

/** Teams A-Z, people without a team last. */
export function groupByTeam(people: Person[]): { team: string; people: Person[] }[] {
  const teams = [...new Set(people.map((p) => p.cfg?.team ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const rest = people.filter((p) => !p.cfg?.team)
  return [...teams.map((team) => ({ team, people: people.filter((p) => p.cfg?.team === team) })), ...(rest.length ? [{ team: '', people: rest }] : [])]
}
