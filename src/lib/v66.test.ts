import { describe, expect, it } from 'vitest'
import { peopleOptions, pinnedOf, meOf } from './contacts'
import { groupDocs, typeOf, docRows } from './docs'
import { toFields, planImport, applyRow, DEFAULT_MAP, type JiraIssue } from './jira'
import { migrateState } from './migrate'
import { backupJson } from './backup'
import { normalizeTask } from './tasks'
import { DOC_TYPES, type Contact, type Doc } from './types'

const c = (o: Partial<Contact> = {}): Contact => ({ role: '', team: '', email: '', phone: '', ...o })
const t = (id: string, o = {}) => normalizeTask({ id, title: id, ...o })

describe('people order', () => {
  const contacts = { Zed: c({ pin: 1 }), Amy: c({ pin: 0 }), Me: c({ me: true }), Bob: c() }
  it('Me first, then pins in order, then everyone else A-Z', () => {
    const tasks = [t('a', { assignee: 'Cara', stakeholder: 'Ann' })]
    expect(pinnedOf(contacts)).toEqual(['Me', 'Amy', 'Zed'])
    expect(peopleOptions(tasks, contacts)).toEqual(['Me', 'Amy', 'Zed', 'Ann', 'Bob', 'Cara'])
    expect(meOf(contacts)).toBe('Me')
    expect(meOf({})).toBe('')
  })
})

describe('doc types', () => {
  const types = [...DOC_TYPES.slice(0, 2), { id: 'other', label: 'Other', color: '#000' }]
  const doc = (type: string): Doc => ({ title: '', type, project: '', pinned: false, addedAt: '' })
  it('a deleted type falls back to Other, groups follow the type order', () => {
    expect(typeOf(types, 'gone').id).toBe('other')
    const rows = docRows([], { 'https://a': doc('design'), 'https://b': doc('gone'), 'https://c': doc('spec') })
    expect(groupDocs(rows, 'type', types).map((g) => g.label)).toEqual(['Spec', 'Design', 'Other'])
  })
  it('migrate: defaults, keeps Other, remaps docs of unknown types; backup carries the list', () => {
    expect(migrateState({}).docTypes).toEqual(DOC_TYPES)
    const m = migrateState({ docTypes: [{ id: 'rfc', label: 'RFC', color: '#111' }], docs: { 'https://x': { type: 'rfc' }, 'https://y': { type: 'spec' } } })
    expect(m.docTypes.map((x) => x.id)).toEqual(['rfc', 'other'])
    expect(m.docs['https://x'].type).toBe('rfc')
    expect(m.docs['https://y'].type).toBe('other')
    expect(JSON.parse(backupJson({ tasks: [], releases: {}, projects: {}, docTypes: m.docTypes })).docTypes).toHaveLength(2)
  })
})

describe('jira mapping', () => {
  const issue = (f: Partial<JiraIssue['fields']> = {}): JiraIssue => ({ key: 'A-1', fields: { summary: 'S', status: { name: 'In Review', statusCategory: { key: 'indeterminate' } }, priority: { name: 'Medium' }, reporter: { displayName: 'Rae' }, components: [{ name: 'Web' }], issuetype: { name: 'Bug' }, labels: ['X'], ...f } })
  const SITE = 'a.atlassian.net'
  it('defaults keep today behaviour and leave the new fields alone', () => {
    const f = toFields(issue(), SITE)
    expect(f.status).toBe('inprogress'); expect(f.priority).toBe('low'); expect(f.tags).toEqual(['x'])
    expect(f.stakeholder).toBeUndefined(); expect(f.assignee).toBe('')
    expect(toFields(issue(), SITE, DEFAULT_MAP)).toEqual(f)
  })
  it('value and field mapping', () => {
    const map = { status: { 'in review': 'waiting' as const }, priority: { medium: 'high' as const }, targets: { ...DEFAULT_MAP.targets, reporter: 'stakeholder' as const, component: 'env' as const, issueType: 'tag' as const, assignee: 'ignore' as const } }
    const f = toFields(issue(), SITE, map)
    expect(f).toMatchObject({ status: 'waiting', priority: 'high', stakeholder: 'Rae', env: 'Web', tags: ['x', 'bug'] })
    expect(f.assignee).toBeUndefined()
  })
  it('an update keeps local people the map does not touch, and reports mapped changes', () => {
    const map = { ...DEFAULT_MAP, targets: { ...DEFAULT_MAP.targets, reporter: 'stakeholder' as const, assignee: 'ignore' as const } }
    const local = t('L', { links: ['https://a.atlassian.net/browse/A-1'], assignee: 'Me', stakeholder: 'Old', status: 'backlog' })
    const p = planImport([local], [issue()], SITE, map)
    expect(p.rows[0].changes).toContain('Requested by: Old → Rae')
    const next = applyRow(p.rows[0])
    expect(next.assignee).toBe('Me'); expect(next.stakeholder).toBe('Rae')
  })
})
