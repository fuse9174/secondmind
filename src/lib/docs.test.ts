import { describe, expect, it } from 'vitest'
import { docRows, groupDocs } from './docs'
import { migrateState } from './migrate'
import { backupJson } from './backup'
import { normalizeTask } from './tasks'
import type { Doc, Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => normalizeTask({ id, title: id, ...o })
const doc = (o: Partial<Doc> = {}): Doc => ({ title: '', type: 'other', project: '', pinned: false, addedAt: '', ...o })

describe('docs', () => {
  const tasks = [t('a', { project: 'P', links: ['https://figma.com/x', 'https://x.dev/spec'] }), t('b', { project: 'Q', links: ['https://x.dev/spec'] })]
  const docs = { 'https://x.dev/spec': doc({ title: 'API spec', type: 'spec', pinned: true }), 'https://loose.dev/notes': doc({ title: 'Kickoff', type: 'meeting', project: 'Q' }) }
  it('one row per URL: task links plus saved docs, shared links list every task', () => {
    const r = docRows(tasks, docs)
    expect(r.map((x) => [x.url, x.tasks.length, x.project])).toEqual([['https://x.dev/spec', 2, 'P'], ['https://figma.com/x', 1, 'P'], ['https://loose.dev/notes', 0, 'Q']])
  })
  it('a project view keeps docs filed there and links used by its tasks', () => {
    expect(docRows(tasks, docs, 'Q').map((x) => x.url).sort()).toEqual(['https://loose.dev/notes', 'https://x.dev/spec'])
    expect(docRows(tasks, docs, 'P').map((x) => x.url).sort()).toEqual(['https://figma.com/x', 'https://x.dev/spec'])
  })
  it('groups with Pinned first and the empty group last', () => {
    const g = groupDocs(docRows(tasks, docs), 'type').map((x) => [x.label, x.rows.length])
    expect(g).toEqual([['Pinned', 1], ['Meeting notes', 1], ['No type', 1]])
    expect(groupDocs(docRows(tasks, docs), 'project').map((x) => x.label)).toEqual(['Pinned', 'P', 'Q'])
  })
  it('migrates and backs up docs; unknown types become other', () => {
    const m = migrateState({ tasks: [], docs: { u: { title: 'T', type: 'nonsense', pinned: 1 } } })
    expect(m.docs.u).toEqual({ title: 'T', type: 'other', project: '', pinned: true, addedAt: '' })
    expect(migrateState({ tasks: [] }).docs).toEqual({})
    expect(JSON.parse(backupJson({ tasks: [], releases: {}, projects: {}, docs: m.docs })).docs.u.title).toBe('T')
  })
})
