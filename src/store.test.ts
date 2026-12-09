import { DEFAULT_PET } from '@/lib/pet'
import { beforeEach, describe, expect, it } from 'vitest'
import { matches, useStore } from './store'
import type { Task } from './lib/types'
import { tpl } from './lib/templates'

describe('log actions', () => {
  it('adds a decision and toggles a question', () => {
    useStore.setState({ tasks: [{ id: 'a', title: 'a', dependsOn: [], history: [] } as never] })
    useStore.getState().addLog('a', 'question', ' why? ')
    useStore.getState().addLog('a', 'note', '   ')
    let h = useStore.getState().tasks[0].history
    expect(h).toHaveLength(1)
    expect(h[0]).toMatchObject({ text: 'why?', kind: 'question', resolved: false })
    useStore.getState().toggleResolved('a', 0)
    h = useStore.getState().tasks[0].history
    expect(h[0].resolved).toBe(true)
  })
})

describe('answers and templates', () => {
  it('answering resolves with a date, reopening clears it', () => {
    useStore.setState({ tasks: [{ id: 'a', title: 'a', dependsOn: [], history: [{ at: 'x', text: 'why', kind: 'question', resolved: false }] } as never] })
    useStore.getState().answerQuestion('a', 0, '  because  ')
    let h = useStore.getState().tasks[0].history[0]
    expect(h).toMatchObject({ resolved: true, answer: 'because' })
    expect(h.answeredAt).toBeTruthy()
    useStore.getState().toggleResolved('a', 0)
    h = useStore.getState().tasks[0].history[0]
    expect(h).toMatchObject({ resolved: false, answer: undefined })
  })
  it('saves, edits, removes and resets templates', () => {
    const t = tpl({ id: 'n', label: 'N' })
    useStore.setState({ templates: [] })
    useStore.getState().saveTemplate(t)
    expect(useStore.getState().templates.at(-1)).toEqual(t)
    useStore.getState().saveTemplate({ ...t, label: 'M' })
    expect(useStore.getState().templates.filter((x) => x.id === 'n')).toHaveLength(1)
    useStore.getState().removeTemplate('n')
    expect(useStore.getState().templates.some((x) => x.id === 'n')).toBe(false)
    expect(useStore.getState().templates).toHaveLength(0) // no presets
  })
})

describe('reset', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  })
  it('empties tasks, settings and filter', () => {
    useStore.setState({ tasks: [{ id: 'a' } as never], settings: { urgentDays: 9, staleDays: 7, lang: 'en' as const, mapOpacity: 0.8, lastBackup: '', notify: false, notified: [], autoBackup: false, workDays: [1, 2, 3, 4, 5], holidays: [], clock: { x: -1, y: -1, min: false, hidden: false }, pet: DEFAULT_PET }, filter: { project: 'P', env: '', tag: '', release: '', assignee: '', q: '' } })
    useStore.getState().reset()
    const s = useStore.getState()
    expect(s.tasks).toEqual([])
    expect(s.settings.urgentDays).toBe(3)
    expect(s.filter.project).toBe('')
  })
})

describe('notifications and dependency rule', () => {
  const t = (id: string, project: string, dependsOn: string[] = []) => ({ id, title: id, project, dependsOn, status: 'backlog', history: [], checklist: [], tags: [], links: [] }) as unknown as Task
  beforeEach(() => useStore.setState({ tasks: [], notes: [] }))
  it('notes a created task and a status change with a link to the card', () => {
    useStore.getState().save({ ...t('a', 'P'), title: 'Alpha' })
    useStore.getState().setStatus('a', 'inprogress')
    const n = useStore.getState().notes
    expect(n.map((x) => x.text)).toEqual(['Created Alpha', 'Alpha: Backlog → In progress'])
    expect(n.every((x) => x.taskId === 'a')).toBe(true)
  })
  it('keeps only the last 100 and clears', () => {
    for (let i = 0; i < 105; i++) useStore.getState().notify(`n${i}`)
    expect(useStore.getState().notes).toHaveLength(100)
    expect(useStore.getState().notes[0].text).toBe('n5')
    useStore.getState().clearNotes()
    expect(useStore.getState().notes).toEqual([])
  })
  it('removes cross-project dependencies on save, also when the other task moves project', () => {
    useStore.setState({ tasks: [t('a', 'P'), t('b', 'P', ['a'])] })
    useStore.getState().save({ ...t('a', 'Q') })
    expect(useStore.getState().tasks.find((x) => x.id === 'b')!.dependsOn).toEqual([])
    expect(useStore.getState().notes.at(-1)!.text).toBe('Removed 1 dependency on other projects')
  })
  it('search matches title, notes, tags and links', () => {
    const f = { project: '', env: '', tag: '', release: '', assignee: '', type: '', q: 'figma' }
    expect(matches({ ...t('a', ''), links: ['https://figma.com/x'] }, f)).toBe(true)
    expect(matches({ ...t('a', '') }, f)).toBe(false)
  })
  it('filters by release, keeps release configs, and clamps minimap opacity', () => {
    const f = { project: '', env: '', tag: '', release: 'v2', assignee: '', q: '' }
    const pr = { P: { color: '#000', description: '', owner: '', status: 'active' as const, start: '', end: '', release: 'v2' } }
    expect(matches(t('a', 'P'), f, pr)).toBe(true) // task -> project -> release
    expect(matches(t('a', 'Q'), f, pr)).toBe(false)
    const st = useStore.getState()
    st.saveRelease('v2', { deployDate: '2026-12-20', phases: [], approvals: [], rollback: '', go: '', closedAt: '' })
    expect(useStore.getState().releases.v2.deployDate).toBe('2026-12-20')
    st.removeRelease('v2')
    expect(useStore.getState().releases.v2).toBeUndefined()
    st.setMapOpacity(5); expect(useStore.getState().settings.mapOpacity).toBe(1)
    st.setMapOpacity(0.1); expect(useStore.getState().settings.mapOpacity).toBe(0.3)
  })
})
