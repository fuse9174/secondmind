import { describe, expect, it } from 'vitest'
import { parseCapture, suggest, tokenize } from './capture'

const today = '2026-12-07' // Monday
describe('parseCapture', () => {
  it('makes one task per non-empty line and strips bullets and numbering', () => {
    const r = parseCapture('- Call vendor\n\n2) [ ] Send minutes\n* * Odd', today)
    expect(r.map((x) => x.title)).toEqual(['Call vendor', 'Send minutes', 'Odd'])
  })
  it('reads tags, project, priority and due words and removes them from the title', () => {
    const [t] = parseCapture('Fix login #auth #bug @Billing_API ! due tomorrow', today)
    expect(t).toMatchObject({ title: 'Fix login', tags: ['auth', 'bug'], project: 'Billing API', priority: 'high', due: '2026-12-08' })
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
  it('reads env, status, people, links, urgency and relative due phrases', () => {
    const [t] = parseCapture('Ship it @Billing_API env:staging status:progress ask:Ann ok:Bob link:https://a.b link:https://c.d !! due in 3d', today)
    expect(t).toMatchObject({ title: 'Ship it', project: 'Billing API', env: 'staging', status: 'inprogress', stakeholder: 'Ann', approver: 'Bob', links: ['https://a.b', 'https://c.d'], priority: 'high', urgent: true, due: '2026-12-10' })
    expect(parseCapture('a !low due next mon', today)[0]).toMatchObject({ priority: 'low', due: '2026-12-14' })
    expect(parseCapture('a due next fri', today)[0].due).toBe('2026-12-18')
    expect(parseCapture('a status:nonsense', today)[0]).toMatchObject({ title: 'a status:nonsense', status: '' })
  })
})

describe('tokenize and suggest', () => {
  const src = { projects: ['Billing API', 'Backend', 'iOS App'], tags: ['auth', 'bug'], envs: ['dev', 'prod'], people: ['Ann Lee'] }
  it('tokenizes like parseCapture and keeps every character', () => {
    const text = 'Fix #auth @Billing_API ! due fri env:dev status:progress status:nope due soon wow!'
    const segs = tokenize(text, today)
    expect(segs.map((s) => s.text).join('')).toBe(text)
    expect(segs.filter((s) => s.kind).map((s) => s.kind)).toEqual(['tag', 'project', 'priority', 'due', 'env', 'status'])
  })
  it('suggests projects as you type @, filtered, with underscores and a create row', () => {
    expect(suggest('Fix @', 5, src)!.items.map((i) => i.insert)).toEqual(['@Billing_API', '@Backend', '@iOS_App'])
    expect(suggest('Fix @ba', 7, src)!.items.map((i) => i.insert)).toEqual(['@Backend'])
    expect(suggest('x @Zed', 6, src)!.items).toEqual([{ label: 'Zed', insert: '@Zed', kind: 'new' }])
    expect(suggest('x @Ba', 5, src)!.from).toBe(2)
  })
  it('suggests tags, env, status, due words and priority; nothing for plain words', () => {
    expect(suggest('a #b', 4, src)!.items.map((i) => i.insert)).toEqual(['#bug'])
    expect(suggest('a env:', 6, src)!.items.map((i) => i.insert)).toEqual(['env:dev', 'env:prod'])
    expect(suggest('a status:w', 10, src)!.items.map((i) => i.insert)).toEqual(['status:waiting'])
    expect(suggest('a due t', 7, src)!.items.map((i) => i.insert)).toEqual(['today', 'tomorrow', 'tue', 'thu'])
    expect(suggest('a !h', 4, src)!.items.map((i) => i.insert)).toEqual(['!high'])
    expect(suggest('a ask:an', 8, src)!.items.map((i) => i.insert)).toEqual(['ask:Ann_Lee'])
    expect(suggest('hello', 5, src)).toBeNull()
  })
})
