import { describe, expect, it } from 'vitest'
import { convert, detectFormat, jsonToXml, xmlToJson } from './convert'
import { curlToFetch, decodeJwt, fromBase64, jsonPath, shellSplit, toBase64 } from './devtools'

const doc = { store: { book: [{ id: 1, title: 'A', tags: ['x'] }, { id: 2, title: 'B' }], owner: { id: 9 } } }

describe('jsonPath', () => {
  it('walks keys, indexes and wildcards', () => {
    expect(jsonPath(doc, '$.store.book[0].title')).toEqual(['A'])
    expect(jsonPath(doc, '$.store.book[-1].id')).toEqual([2])
    expect(jsonPath(doc, "$['store'].owner")).toEqual([{ id: 9 }])
    expect(jsonPath(doc, '$.store.book[*].title')).toEqual(['A', 'B'])
  })
  it('finds keys at any depth with ..', () => expect(jsonPath(doc, '$..id')).toEqual([1, 2, 9]))
  it('returns nothing for a missing path and throws on bad syntax', () => {
    expect(jsonPath(doc, '$.nope.x')).toEqual([])
    expect(() => jsonPath(doc, 'store')).toThrow(/start with \$/)
    expect(() => jsonPath(doc, '$.a[')).toThrow()
  })
})

describe('base64 and jwt', () => {
  it('round trips unicode', () => {
    expect(fromBase64(toBase64('héllo ✓'))).toBe('héllo ✓')
    expect(toBase64('hi')).toBe('aGk=')
  })
  const mk = (p: object) => `${toBase64(JSON.stringify({ alg: 'HS256' })).replace(/=/g, '')}.${toBase64(JSON.stringify(p)).replace(/=/g, '')}.sig`
  it('decodes claims, dates and expiry without verifying', () => {
    const j = decodeJwt(mk({ sub: 'a', exp: 1000 }), 2000)
    expect(j.payload.sub).toBe('a')
    expect(j.expired).toBe(true)
    expect(j.dates.exp).toBe('1970-01-01T00:16:40.000Z')
    expect(decodeJwt(mk({ sub: 'a' })).expired).toBeNull()
  })
  it('rejects garbage', () => {
    expect(() => decodeJwt('a.b')).toThrow(/three/)
    expect(() => decodeJwt('a.b.c')).toThrow(/valid/)
  })
})

describe('curl', () => {
  it('splits quotes and continuations', () => expect(shellSplit(`curl -H "A: b c" 'x y' \\\n z`)).toEqual(['curl', '-H', 'A: b c', 'x y', 'z']))
  it('converts a JSON POST', () => {
    const out = curlToFetch(`curl -X POST https://api.x.com/v1/a -H 'Content-Type: application/json' -d '{"a":1}'`)
    expect(out).toContain('fetch("https://api.x.com/v1/a"')
    expect(out).toContain('method: "POST"')
    expect(out).toContain('"Content-Type": "application/json"')
    expect(out).toContain('JSON.stringify({\n    "a": 1\n  })')
  })
  it('defaults to GET, POST with data, and Basic auth from -u', () => {
    expect(curlToFetch('curl -s -L https://x.io')).not.toContain('method')
    expect(curlToFetch('curl https://x.io -d a=1')).toContain('method: "POST"')
    expect(curlToFetch('curl -u me:pw https://x.io')).toContain(`"Basic ${toBase64('me:pw')}"`)
  })
  it('validates input', () => {
    expect(() => curlToFetch('wget x')).toThrow(/start with curl/)
    expect(() => curlToFetch('curl -s')).toThrow(/No URL/)
  })
})

describe('convert', () => {
  it('maps XML attributes, text and repeated tags to JSON and back', () => {
    const xml = '<a id="1"><b>x</b><b>y</b><c><d>t</d></c></a>'
    const json = xmlToJson(xml)
    expect(json).toEqual({ a: { '@id': '1', b: ['x', 'y'], c: { d: 't' } } })
    expect(jsonToXml(json)).toBe('<a id="1">\n  <b>x</b>\n  <b>y</b>\n  <c>\n    <d>t</d>\n  </c>\n</a>')
  })
  it('unescapes entities and rejects broken XML', () => {
    expect(xmlToJson('<a>1 &amp; 2</a>')).toEqual({ a: '1 & 2' })
    expect(() => xmlToJson('<a><b></a>')).toThrow()
    expect(() => xmlToJson('<a/><b/>')).toThrow(/one root/)
  })
  it('converts JSON to YAML and back', async () => {
    const y = await convert('{"a":1,"b":[true,"x"]}', 'json', 'yaml')
    expect(y).toBe('a: 1\nb:\n  - true\n  - x')
    expect(JSON.parse(await convert(y, 'yaml', 'json'))).toEqual({ a: 1, b: [true, 'x'] })
  })
  it('detects the source format', () => {
    expect(detectFormat('{"a":1}')).toBe('json')
    expect(detectFormat('<a/>')).toBe('xml')
    expect(detectFormat('a: 1\nb: 2')).toBe('yaml')
    expect(detectFormat('just words')).toBeNull()
  })
})
