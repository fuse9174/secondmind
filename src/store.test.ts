import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './store'

describe('log actions', () => {
  it('adds a decision and toggles a question', () => {
    useStore.setState({ tasks: [{ id: 'a', history: [] } as never] })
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
    useStore.setState({ tasks: [{ id: 'a', history: [{ at: 'x', text: 'why', kind: 'question', resolved: false }] } as never] })
    useStore.getState().answerQuestion('a', 0, '  because  ')
    let h = useStore.getState().tasks[0].history[0]
    expect(h).toMatchObject({ resolved: true, answer: 'because' })
    expect(h.answeredAt).toBeTruthy()
    useStore.getState().toggleResolved('a', 0)
    h = useStore.getState().tasks[0].history[0]
    expect(h).toMatchObject({ resolved: false, answer: undefined })
  })
  it('saves, edits, removes and resets templates', () => {
    const t = { id: 'n', label: 'N', title: '', notes: '', checklist: [], tags: [], priority: '' as const }
    useStore.getState().resetTemplates()
    useStore.getState().saveTemplate(t)
    expect(useStore.getState().templates.at(-1)).toEqual(t)
    useStore.getState().saveTemplate({ ...t, label: 'M' })
    expect(useStore.getState().templates.filter((x) => x.id === 'n')).toHaveLength(1)
    useStore.getState().removeTemplate('n')
    expect(useStore.getState().templates.some((x) => x.id === 'n')).toBe(false)
    useStore.getState().saveTemplate(t); useStore.getState().resetTemplates()
    expect(useStore.getState().templates).toHaveLength(4)
  })
})

describe('reset', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  })
  it('empties tasks, settings and filter', () => {
    useStore.setState({ tasks: [{ id: 'a' } as never], settings: { urgentDays: 9, staleDays: 7 }, filter: { project: 'P', env: '', tag: '' } })
    useStore.getState().reset()
    const s = useStore.getState()
    expect(s.tasks).toEqual([])
    expect(s.settings.urgentDays).toBe(3)
    expect(s.filter.project).toBe('')
  })
})
