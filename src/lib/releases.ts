import { addDays, addMonths, differenceInCalendarDays, format, parseISO, startOfMonth } from 'date-fns'
import { isBlocked, isStale } from './tasks'
import type { Phase, ReleaseConfig, Task } from './types'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const id = () => crypto.randomUUID()

/** Code freeze, then a UAT window, ending the day before deployment. Dates are a starting point the user edits. */
export function defaultPhases(deployDate: string): Phase[] {
  if (!deployDate) return [{ id: id(), name: 'UAT', start: '', end: '' }]
  const d = parseISO(deployDate)
  return [
    { id: id(), name: 'Code freeze', start: ymd(addDays(d, -6)), end: ymd(addDays(d, -6)) },
    { id: id(), name: 'UAT', start: ymd(addDays(d, -5)), end: ymd(addDays(d, -1)) },
  ]
}

export const newRelease = (deployDate = ''): ReleaseConfig => ({
  deployDate, phases: defaultPhases(deployDate), rollback: '', go: '', closedAt: '',
  approvals: [],
})

/** Days until deployment (negative once past); null when no date is set. */
export const daysToDeploy = (c: Pick<ReleaseConfig, 'deployDate'>, today: string) => (c.deployDate ? differenceInCalendarDays(parseISO(c.deployDate), parseISO(today)) : null)

/** The phase that covers today, if any. */
export const phaseAt = (c: ReleaseConfig, today: string) => c.phases.find((p) => p.start && p.end && p.start <= today && today <= p.end) ?? null

export type Warning = { kind: 'late' | 'blocked' | 'outside' | 'uat' | 'after' | 'stale' | 'noenv'; task: Task }
/** What stops the go decision. The rest are advice. */
export const BLOCKING: Warning['kind'][] = ['late', 'blocked', 'outside', 'uat']

/** Problems in the open tasks of one release. `all` is every task (dependencies may live outside the release). */
export function releaseWarnings(tasks: Task[], name: string, c: ReleaseConfig | undefined, all: Task[], now: string, staleDays: number, relOf: (t: Task) => string): Warning[] {
  const open = tasks.filter((t) => t.status !== 'done')
  const uat = c?.phases.find((p) => /uat/i.test(p.name) && p.start)
  const out: Warning[] = []
  for (const t of open) {
    if (t.due && t.due < now) out.push({ kind: 'late', task: t })
    if (isBlocked(t, all)) out.push({ kind: 'blocked', task: t })
    if (t.dependsOn.some((d) => { const x = all.find((y) => y.id === d); return x && x.status !== 'done' && relOf(x) !== name })) out.push({ kind: 'outside', task: t })
    if (uat && now >= uat.start && t.status !== 'inprogress') out.push({ kind: 'uat', task: t })
    if (c?.deployDate && t.due && t.due > c.deployDate) out.push({ kind: 'after', task: t })
    if (isStale(t, staleDays, now)) out.push({ kind: 'stale', task: t })
    if (!t.env) out.push({ kind: 'noenv', task: t })
  }
  return out
}

export const canGo = (w: Warning[]) => !w.some((x) => BLOCKING.includes(x.kind))

/** Markdown release notes from the finished tasks. */
export function releaseNotes(tasks: Task[], name: string): string {
  const done = tasks.filter((t) => t.status === 'done').sort((a, b) => a.project.localeCompare(b.project) || a.title.localeCompare(b.title))
  const lines = done.map((t) => `- ${t.title}${t.project ? ` (${t.project})` : ''}${t.tags.length ? ` ${t.tags.map((g) => `#${g}`).join(' ')}` : ''}`)
  return [`# ${name}`, '', ...(lines.length ? lines : ['No finished tasks yet.'])].join('\n')
}

/** Release names from projects and saved configs, soonest deployment first, then by name. */
export function releaseNames(fromProjects: string[], releases: Record<string, ReleaseConfig>): string[] {
  const names = [...new Set([...fromProjects.filter(Boolean), ...Object.keys(releases)])]
  return names.sort((a, b) => (releases[a]?.deployDate || '9').localeCompare(releases[b]?.deployDate || '9') || a.localeCompare(b, undefined, { numeric: true }))
}

/** Axis ticks for the release schedule: weekly (MM/dd) up to ~45 days, month starts beyond. */
export function scheduleTicks(from: string, to: string): { date: string; label: string }[] {
  const a = parseISO(from), b = parseISO(to)
  const out: { date: string; label: string }[] = []
  if (differenceInCalendarDays(b, a) <= 45) {
    for (let d = a; d <= b; d = addDays(d, 7)) out.push({ date: ymd(d), label: format(d, 'MM/dd') })
    return out
  }
  for (let m = startOfMonth(a) < a ? addMonths(startOfMonth(a), 1) : a; m <= b; m = addMonths(m, 1)) out.push({ date: ymd(m), label: format(m, m.getMonth() === 0 ? 'MMM yyyy' : 'MMM') })
  return out
}

export type ReleaseView = 'open' | 'released' | 'all'
/** Picker list: Upcoming (soonest first), No date, Released (newest first), filtered by a name search and the Open / Released view. */
export function groupReleases(names: string[], releases: Record<string, ReleaseConfig>, query: string, view: ReleaseView): { key: 'Upcoming' | 'No date' | 'Released'; names: string[] }[] {
  const q = query.trim().toLowerCase()
  const hit = names.filter((n) => n.toLowerCase().includes(q))
  const open = hit.filter((n) => !releases[n]?.closedAt)
  const groups = [
    { key: 'Upcoming' as const, names: view === 'released' ? [] : open.filter((n) => releases[n]?.deployDate).sort((a, b) => releases[a].deployDate.localeCompare(releases[b].deployDate) || a.localeCompare(b, undefined, { numeric: true })) },
    { key: 'No date' as const, names: view === 'released' ? [] : open.filter((n) => !releases[n]?.deployDate).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) },
    { key: 'Released' as const, names: view === 'open' ? [] : hit.filter((n) => releases[n]?.closedAt).sort((a, b) => releases[b].closedAt.localeCompare(releases[a].closedAt) || a.localeCompare(b)) },
  ]
  return groups.filter((g) => g.names.length)
}
