import { describe, expect, it } from 'vitest'
import { PAGES, rank, score, SHORTCUTS, type Cmd } from './commands'

const c = (label: string, group: Cmd['group'], hint?: string): Cmd => ({ id: label, label, hint, group, run: () => {} })

describe('command menu', () => {
  it('scores prefix over word start over contains over letters in order', () => {
    expect([score('sle', 'Sleep insights'), score('ins', 'Sleep insights'), score('eep', 'Sleep insights'), score('sli', 'Sleep insights')]).toEqual([3, 2, 1, 0.5])
    expect(score('xyz', 'Sleep insights')).toBe(0)
  })
  it('with no query shows only Go to and Actions', () => {
    const r = rank('', [c('Fix login', 'Tasks'), c('Timeline', 'Go to'), c('New task', 'Actions'), c('Billing', 'Projects')])
    expect(r.map((x) => x.label)).toEqual(['Timeline', 'New task'])
  })
  it('orders groups, ranks within a group and caps tasks at 8', () => {
    const tasks = Array.from({ length: 12 }, (_, i) => c('Sleep ' + i, 'Tasks'))
    const r = rank('sleep', [c('Switch to dark', 'Actions'), c('Backfill sleep data', 'Tasks'), ...tasks, c('Sleep view', 'Views')])
    expect(r.filter((x) => x.group === 'Tasks')).toHaveLength(8)
    expect(r[1].label).toBe('Sleep 0') // after the view: prefix beats word start
    expect(r.map((x) => x.group).filter((g, i, a) => a.indexOf(g) === i)).toEqual(['Views', 'Tasks']) // equal best score: the view wins the tie
    expect(rank('releas', [c('Release notes', 'Tasks'), c('Releases', 'Go to')])[0].label).toBe('Releases')
  })
  it('shortcut table has no duplicate key combos', () => {
    const k = SHORTCUTS.map((s) => s.keys.join('+'))
    expect(new Set(k).size).toBe(k.length)
    expect(new Set(PAGES.map((p) => p[1])).size).toBe(PAGES.length)
  })
})
