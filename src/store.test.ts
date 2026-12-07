import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './store'

describe('reset', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  })
  it('empties tasks, settings and filter', () => {
    useStore.setState({ tasks: [{ id: 'a' } as never], settings: { urgentDays: 9 }, filter: { project: 'P', env: '', tag: '' } })
    useStore.getState().reset()
    const s = useStore.getState()
    expect(s.tasks).toEqual([])
    expect(s.settings.urgentDays).toBe(3)
    expect(s.filter.project).toBe('')
  })
})
