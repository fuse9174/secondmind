import { beforeEach, describe, expect, it } from 'vitest'
import { breathePhase } from '@/components/Breathe'
import { useStore } from '@/store'

describe('breathing exercise', () => {
  it('4 s in, 6 s out, repeating every 10 s', () => {
    expect([0, 3.9, 4, 9.9, 10, 13.9, 14].map(breathePhase)).toEqual(['in', 'in', 'out', 'out', 'in', 'in', 'out'])
  })
  beforeEach(() => useStore.getState().reset())
  it('is logged like a break: changelog entry and journal note; under 5 s is ignored', () => {
    const s = useStore.getState()
    s.logBreathe(4); expect(useStore.getState().changelog).toHaveLength(0)
    s.logBreathe(35); s.logBreathe(60)
    const { changelog, notes } = useStore.getState()
    expect(changelog.map((e) => [e.kind, e.text])).toEqual([['breathe', 'Breathing 35s'], ['breathe', 'Breathing 1m 0s']])
    expect(notes.map((n) => n.text)).toEqual(['Breathing 35s', 'Breathing 1m 0s'])
  })
  it('a break is logged the same way as before', () => {
    useStore.getState().logBreak(75)
    expect(useStore.getState().changelog[0]).toMatchObject({ kind: 'break', text: 'Break 1m 15s' })
  })
})
