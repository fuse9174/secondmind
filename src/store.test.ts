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
