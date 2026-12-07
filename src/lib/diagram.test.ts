import { describe, expect, it } from 'vitest'
import { diagramSvg, wrap } from './diagram'

const c = { bg: '#fff', card: '#fafaf9', line: '#ddd', text: '#111', muted: '#777', accent: '#b93a0e' }
const n = (id: string, x: number, title = 'Task') => ({ id, x, y: 0, title, meta: 'Billing · prod', status: 'Backlog', stripe: '#999', done: false })

describe('diagramSvg', () => {
  it('draws one card per node and one path per edge, open edges dashed', () => {
    const svg = diagramSvg([n('a', 0), n('b', 400)], [{ from: 'a', to: 'b', open: true }], [{ text: 'Linked tasks', x: 0, y: -32 }], c)
    expect(svg.match(/<g data-id/g)).toHaveLength(2)
    expect(svg).toContain('stroke-dasharray="6 4"')
    expect(svg).toContain('Linked tasks')
    expect(svg.match(/<path d="M\d+ \d+C/g)).toHaveLength(1)
  })
  it('escapes markup in titles', () => {
    const svg = diagramSvg([n('a', 0, 'Fix <script> & "quotes"')], [], [], c)
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&lt;script&gt; &amp; &quot;quotes&quot;')
  })
  it('skips edges whose end is not in the graph', () => {
    expect(diagramSvg([n('a', 0)], [{ from: 'a', to: 'zzz', open: false }], [], c)).not.toMatch(/C\d/)
  })
})

describe('wrap', () => {
  it('wraps words and ends with an ellipsis when too long', () => {
    expect(wrap('one two three four five six', 10, 2)).toEqual(['one two', 'three fou…'])
    expect(wrap('', 10, 2)).toEqual([])
  })
})
