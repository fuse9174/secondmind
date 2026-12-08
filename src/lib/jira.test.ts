import { describe, expect, it } from 'vitest'
import { adfText, applyRow, newTask, planImport, toFields, type JiraIssue } from './jira'

const issue = (key: string, f: Partial<JiraIssue['fields']> = {}): JiraIssue => ({ key, fields: { summary: 'Fix login', status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } }, priority: { name: 'High' }, assignee: { displayName: 'Aiko' }, duedate: '2026-12-20', labels: ['Auth'], project: { name: 'Backend' }, timetracking: { originalEstimateSeconds: 5400 }, ...f } })
const SITE = 'acme.atlassian.net'

describe('jira mapping', () => {
  it('maps fields', () => {
    const f = toFields(issue('ABC-1'), SITE)
    expect(f).toMatchObject({ title: 'Fix login', status: 'inprogress', priority: 'high', assignee: 'Aiko', due: '2026-12-20', tags: ['auth'], project: 'Backend', estimate: 1.5, links: ['https://acme.atlassian.net/browse/ABC-1'] })
  })
  it('status from category and name', () => {
    const st = (name: string, key: string) => toFields(issue('A-1', { status: { name, statusCategory: { key } } }), SITE).status
    expect(st('To Do', 'new')).toBe('backlog')
    expect(st('Done', 'done')).toBe('done')
    expect(st('Blocked', 'indeterminate')).toBe('waiting')
    expect(toFields(issue('A-1', { priority: { name: 'Low' } }), SITE).priority).toBe('low')
    expect(toFields(issue('A-1', { priority: null }), SITE).priority).toBe('')
  })
  it('flattens an ADF description', () => {
    expect(adfText({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }, { type: 'hardBreak' }, { type: 'text', text: 'world' }] }] }).trim()).toBe('Hello\nworld')
    expect(adfText(null)).toBe('')
  })
})

describe('planImport', () => {
  it('new, updated and unchanged rows; re-import is idempotent', () => {
    const first = planImport([], [issue('ABC-1')], SITE)
    expect(first.rows).toHaveLength(1)
    expect(first.rows[0].existing).toBeNull()
    const saved = applyRow(first.rows[0])
    expect(saved.id).not.toBe(newTask().id)
    const again = planImport([saved], [issue('ABC-1')], SITE)
    expect(again.rows).toHaveLength(0)
    expect(again.same).toBe(1)
  })
  it('lists changes and keeps local notes, checklist and history', () => {
    const local = { ...applyRow(planImport([], [issue('ABC-1')], SITE).rows[0]), notes: 'mine', checklist: [{ id: 'c', text: 'x', done: false }], tags: ['local'] }
    const p = planImport([local], [issue('ABC-1', { status: { name: 'Done', statusCategory: { key: 'done' } }, summary: 'Fix login page' })], SITE)
    expect(p.rows[0].changes).toEqual(['Title: Fix login → Fix login page', 'Status: In progress → Done', 'Tags: +auth'])
    const next = applyRow(p.rows[0])
    expect(next).toMatchObject({ id: local.id, status: 'done', title: 'Fix login page', notes: 'mine' })
    expect(next.checklist).toHaveLength(1)
    expect(next.tags).toEqual(['local', 'auth'])
  })
})
