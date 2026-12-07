import { describe, expect, it } from 'vitest'
import { parseCapture } from './capture'

const today = '2026-12-07' // Monday
describe('parseCapture', () => {
  it('makes one task per non-empty line and strips bullets and numbering', () => {
    const r = parseCapture('- Call vendor\n\n2) [ ] Send minutes\n* * Odd', today)
    expect(r.map((x) => x.title)).toEqual(['Call vendor', 'Send minutes', 'Odd'])
  })
  it('reads tags, project, priority and due words and removes them from the title', () => {
    const [t] = parseCapture('Fix login #auth #bug @Billing_API ! due tomorrow', today)
    expect(t).toEqual({ title: 'Fix login', tags: ['auth', 'bug'], project: 'Billing API', priority: 'high', due: '2026-12-08' })
  })
  it('resolves weekdays to the next one after today and accepts ISO dates', () => {
    expect(parseCapture('a due fri', today)[0].due).toBe('2026-12-11')
    expect(parseCapture('a due mon', today)[0].due).toBe('2026-12-14')
    expect(parseCapture('a due 2027-01-05', today)[0].due).toBe('2027-01-05')
  })
  it('keeps unknown due words in the title', () => {
    expect(parseCapture('ship due soon', today)[0]).toMatchObject({ title: 'ship due soon', due: '' })
  })
  it('treats !high and a lone ! the same, but not exclamations inside words', () => {
    expect(parseCapture('a !high', today)[0].priority).toBe('high')
    expect(parseCapture('Wow! great', today)[0]).toMatchObject({ title: 'Wow! great', priority: '' })
  })
})
