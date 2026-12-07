import { describe, expect, it } from 'vitest'
import { detect, diffRows, formatAs, formatCss, formatJson, formatMarkup, highlight } from './tools'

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

describe('detect', () => {
  it.each([
    ['{"a":1}', 'json'], ['[1,2,3]', 'json'], ['{"a": 1,', 'json'],
    ['<?xml version="1.0"?><a/>', 'xml'], ['<order><id>1</id></order>', 'xml'],
    ['<!DOCTYPE html><html></html>', 'html'], ['<div class="x">hi</div>', 'html'],
    ['select * from t', 'sql'], ['WITH x AS (select 1) select * from x', 'sql'],
    ['a { color: red; }', 'css'], ['.a, .b { margin: 0 }', 'css'],
  ])('%s -> %s', (text, lang) => expect(detect(text)).toBe(lang))
  it('returns null for plain text and blanks', () => {
    expect(detect('just some words')).toBeNull()
    expect(detect('   ')).toBeNull()
    expect(detect('1 < 2 and 3 > 2')).toBeNull()
  })
})

describe('highlight', () => {
  const samples: [Parameters<typeof highlight>[1], string][] = [
    ['json', '{"a": [1, true, null, "x"], "b": -2.5e3}'],
    ['xml', '<?xml v="1"?>\n<a id="1"><!-- c --><b>t</b></a>'],
    ['html', '<div class="x" hidden>hi &amp; bye</div>'],
    ['sql', "SELECT a, 'it''s' FROM t -- note\nWHERE x = 10"],
    ['js', 'const r = await fetch("u", { a: 1 }); // c'],
    ['yaml', '# c\na: 1\nb:\n  - x\n  - true'],
    ['css', 'a:hover { color: #fff; margin: 0 4px; /* c */ }\n@media (x) { b { c: "d" } }'],
  ]
  it.each(samples)('%s tokens join back to the input', (lang, text) => expect(highlight(text, lang).map((t) => t.text).join('')).toBe(text))
  it('classifies json keys, strings, numbers and keywords', () => {
    const cls = (t: string, c: string) => highlight('{"a": ["x", 1, true]}', 'json').find((x) => x.text === t)?.cls === c
    expect(cls('"a"', 'key') && cls('"x"', 'str') && cls('1', 'num') && cls('true', 'kw')).toBe(true)
  })
  it('classifies sql keywords and strings, css selectors and properties, tag attributes', () => {
    const f = (l: Parameters<typeof highlight>[1], src: string, t: string) => highlight(src, l).find((x) => x.text === t)?.cls
    expect(f('sql', "select 'a'", 'select')).toBe('kw')
    expect(f('sql', "select 'a'", "'a'")).toBe('str')
    expect(f('css', 'a { color: red }', 'a')).toBe('tag')
    expect(f('css', 'a { color: red }', 'color')).toBe('key')
    expect(f('html', '<a href="x">', 'href')).toBe('attr')
  })
  it('classifies js and yaml tokens', () => {
    const f = (l: Parameters<typeof highlight>[1], src: string, t: string) => highlight(src, l).find((x) => x.text.trim() === t)?.cls
    expect(f('js', 'const a = "x"', 'const')).toBe('kw')
    expect(f('js', 'const a = "x"', '"x"')).toBe('str')
    expect(f('yaml', 'name: 1', 'name')).toBe('key')
    expect(f('yaml', 'name: 1', '1')).toBe('num')
  })
  it('leaves plain text alone', () => expect(highlight('hello', null)).toEqual([{ text: 'hello', cls: '' }]))
})
