import { describe, expect, it } from 'vitest'
import { diffRows, formatAs, formatCss, formatJson, formatMarkup } from './tools'

describe('formatJson', () => {
  it('pretty prints, minifies and sorts keys', () => {
    expect(formatJson('{"b":1,"a":[1,2]}')).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ]\n}')
    expect(formatJson('{ "b": 1,\n "a": 2 }', { minify: true })).toBe('{"b":1,"a":2}')
    expect(formatJson('{"b":1,"a":{"d":1,"c":2}}', { minify: true, sort: true })).toBe('{"a":{"c":2,"d":1},"b":1}')
  })
  it('reports where the JSON is broken', () => {
    expect(() => formatJson('{\n  "a": 1,\n  oops\n}')).toThrow(/Line 3/)
  })
})

describe('formatMarkup', () => {
  it('indents nested XML and keeps text-only elements on one line', () => {
    expect(formatMarkup('<a><b>hi</b><c/></a>')).toBe('<a>\n  <b>hi</b>\n  <c/>\n</a>')
  })
  it('treats HTML void tags as self closing only in html mode', () => {
    expect(formatMarkup('<p>a<br>b</p>', { html: true })).toBe('<p>\n  a\n  <br>\n  b\n</p>')
    expect(() => formatMarkup('<p>a<br>b</p>')).toThrow()
  })
  it('rejects mismatched and unclosed tags', () => {
    expect(() => formatMarkup('<a><b></a>')).toThrow(/closing tag/)
    expect(() => formatMarkup('<a>')).toThrow(/never closed/)
  })
  it('minifies', () => expect(formatMarkup('<a>\n  <b>x</b>\n</a>', { minify: true })).toBe('<a><b>x</b></a>'))
})

describe('formatCss', () => {
  it('indents rules and ignores braces inside strings and urls', () => {
    expect(formatCss('a{color:red;b:url(x;y)}.c::after{content:"{"}')).toBe('a {\n  color:red;\n  b:url(x;y)\n}\n.c::after {\n  content:"{"\n}')
  })
})

describe('formatAs', () => {
  it('formats SQL with upper-case keywords', async () => {
    expect(await formatAs('sql', 'select a,b from t where x=1')).toMatch(/^SELECT\n\s+a,\n\s+b\nFROM\n\s+t\nWHERE\n\s+x = 1$/)
  })
  it('returns empty for blank input', async () => expect(await formatAs('json', '  ')).toBe(''))
})

describe('diffRows', () => {
  it('counts added and removed lines and aligns changed pairs', () => {
    const d = diffRows('a\nb\nc', 'a\nB\nc\nd')
    expect(d.added).toBe(2)
    expect(d.removed).toBe(1)
    expect(d.rows).toHaveLength(4)
    expect(d.rows[1].l?.changed && d.rows[1].r?.changed).toBe(true)
    expect(d.rows[3].l).toBeNull()
  })
  it('is empty-diff for equal text and honours ignoreWhitespace', () => {
    expect(diffRows('a\nb', 'a\nb')).toMatchObject({ added: 0, removed: 0 })
    expect(diffRows('a  b', 'a b', true)).toMatchObject({ added: 0, removed: 0 })
  })
})
