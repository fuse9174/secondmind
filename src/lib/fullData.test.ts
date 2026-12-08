import { describe, expect, it } from 'vitest'
import full from '../../examples/health-app-full.json'
import { migrateState } from './migrate'
import { isBlocked, isStale, linkKind, wouldCycle } from './tasks'
import { releaseNames, releaseWarnings, type Warning } from './releases'
import { DOC_TYPES, TYPES } from './types'

const m = migrateState(full)
const tasks = m.tasks
const has = <T,>(xs: T[], f: (x: T) => boolean) => xs.some(f)

describe('examples/health-app-full.json', () => {
  it('covers every status, type, priority, urgent value and link kind', () => {
    expect(new Set(tasks.map((t) => t.status))).toEqual(new Set(['backlog', 'inprogress', 'waiting', 'done']))
    for (const x of TYPES) expect(has(tasks, (t) => t.type === x.id)).toBe(true)
    expect(new Set(tasks.map((t) => t.priority))).toEqual(new Set(['', 'high', 'low']))
    expect(new Set(tasks.map((t) => t.urgent))).toEqual(new Set([null, true, false]))
    expect(new Set(tasks.flatMap((t) => t.links.map(linkKind))).size).toBeGreaterThanOrEqual(6)
  })
  it('has stale, blocked and open-question tasks, and no task without an id twice', () => {
    expect(has(tasks, (t) => isStale(t, 7, '2026-12-08'))).toBe(true)
    expect(has(tasks, (t) => isBlocked(t, tasks))).toBe(true)
    expect(has(tasks, (t) => t.history.some((h) => h.kind === 'question' && h.resolved === false))).toBe(true)
    expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length)
  })
  it('keeps references valid and has no dependency cycle', () => {
    const ids = new Set(tasks.map((t) => t.id))
    for (const t of tasks) {
      for (const d of t.dependsOn) expect(ids.has(d)).toBe(true)
      for (const d of t.dependsOn) expect(wouldCycle(tasks.filter((x) => x.id !== t.id), t.id, d) || d === t.id).toBe(false)
    }
    for (const [name, p] of Object.entries(m.projects)) if (p.release) expect(releaseNames([p.release], m.releases)).toContain(p.release), expect(name).toBeTruthy()
  })
  it('keeps pinned projects through migrateState, and has docs of every type', () => {
    expect(Object.values(m.projects).filter((p) => p.pinned).length).toBe(2)
    for (const x of DOC_TYPES) expect(Object.values(m.docs).some((d) => d.type === x.id)).toBe(true)
  })
  it('has many releases: open and closed, Go and No-go, no date, and project-only', () => {
    const names = releaseNames(Object.values(m.projects).map((p) => p.release), m.releases)
    expect(names.length).toBeGreaterThanOrEqual(14)
    expect(has(Object.values(m.releases), (r) => !!r.closedAt)).toBe(true)
    expect(new Set(Object.values(m.releases).map((r) => r.go))).toEqual(new Set(['', 'go', 'nogo']))
    expect(has(Object.values(m.releases), (r) => !r.deployDate)).toBe(true)
    expect(names.some((n) => !m.releases[n])).toBe(true)
  })
  it('triggers the release warning kinds the data can reach', () => {
    const projOf = Object.fromEntries(Object.entries(m.projects).map(([k, p]) => [k, p.release]))
    const relOf = (t: { project: string }) => projOf[t.project] ?? ''
    const kinds = new Set<Warning['kind']>()
    for (const name of Object.keys(m.releases)) {
      const mine = tasks.filter((t) => relOf(t) === name)
      for (const w of releaseWarnings(mine, name, m.releases[name], tasks, '2026-12-08', 7, relOf)) kinds.add(w.kind)
    }
    for (const k of ['late', 'blocked', 'uat', 'after', 'stale', 'noenv'] as const) expect(kinds.has(k)).toBe(true)
  })
})
