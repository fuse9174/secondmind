import { describe, expect, it } from 'vitest'
import { toMarkdown, weekly, weekStartOf } from './weekly'
import type { Task } from './types'

const t = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, notes: '', status: 'backlog', priority: '', urgent: null, due: '', createdAt: '', startedAt: '', waitingAt: '', finishedAt: '', history: [],
  stakeholder: '', approver: '', checklist: [], dependsOn: [], links: [], project: 'P', env: '', tags: [], start: '', estimate: null, type: '', assignee: '', ...o,
})
const today = '2026-12-07' // Monday

describe('weekly', () => {
  it('starts weeks on Monday', () => expect(weekStartOf('2026-12-10')).toBe('2026-12-07'))
  const tasks = [
    t('d1', { status: 'done', finishedAt: '2026-12-08T10:00:00.000Z' }),
    t('d-old', { status: 'done', finishedAt: '2026-11-20T10:00:00.000Z' }),
    t('ip', { status: 'inprogress', due: '2026-12-09' }),
    t('w', { status: 'waiting', waitingAt: '2026-11-25T09:00:00.000Z', stakeholder: 'Ana' }),
    t('late', { due: '2026-12-01' }),
    t('soon', { due: '2026-12-18' }),
    t('far', { due: '2027-02-01' }),
  ]
  const r = weekly(tasks, '2026-12-07', today)
  it('buckets tasks', () => {
    expect(r.done.map((x) => x.task.id)).toEqual(['d1'])
    expect(r.inprogress.map((x) => x.task.id)).toEqual(['ip'])
    expect(r.waiting.map((x) => x.task.id)).toEqual(['w'])
    expect(r.next.map((x) => x.task.id).sort()).toEqual(['ip', 'late', 'soon'])
  })
  it('explains waiting rows', () => expect(r.waiting[0].note).toBe('on Ana, 12d, stale'))
  it('renders markdown grouped by project', () => {
    const md = toMarkdown(r)
    expect(md).toContain('## Done (1)')
    expect(md).toContain('**P**')
    expect(md).toContain('- w (on Ana, 12d, stale)')
    expect(md).toContain('overdue since 12-01')
  })
  it('says None for empty sections', () => expect(toMarkdown(weekly([], '2026-12-07', today))).toContain('## Done (0)\n- None'))
})
