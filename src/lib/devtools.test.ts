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

import { csvToJson, jsonToCsv, parseCsv, uuidV4, uuidV7, ulid, parseTimestamp, explainCron, nextRuns, parseCron, jsonToTs, jsonToSchema, convertCase, lineOp, testRows, hashHex } from './devtools'
import { searchStatus } from './http'

describe('csv', () => {
  it('handles quotes, commas, newlines and CRLF', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"\nthere']])
  })
  it('round trips through JSON', () => {
    const rows = [{ name: 'Ana, B', note: 'a "q"' }, { name: 'Bo', note: '' }]
    expect(csvToJson(jsonToCsv(rows))).toEqual(rows)
  })
  it('rejects an unclosed quote and non-object rows', () => {
    expect(() => parseCsv('a\n"oops')).toThrow('Unclosed')
    expect(() => jsonToCsv([1, 2])).toThrow('array of objects')
  })
})

describe('ids', () => {
  it('makes well-formed uuids and ulids', () => {
    expect(uuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(uuidV7(1700000000000)).toMatch(/^018bcfe5-6800-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(ulid()).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/)
  })
})

describe('hash and timestamp', () => {
  it('hashes known values, with and without a key', async () => {
    expect(await hashHex('SHA-256', 'abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(await hashHex('SHA-256', 'The quick brown fox jumps over the lazy dog', 'key')).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8')
  })
  it('reads seconds, milliseconds and ISO dates', () => {
    expect(parseTimestamp('1700000000')).toBe(1700000000000)
    expect(parseTimestamp('1700000000000')).toBe(1700000000000)
    expect(parseTimestamp('2023-11-14T22:13:20Z')).toBe(1700000000000)
    expect(parseTimestamp('nope')).toBeNull()
  })
})

describe('cron', () => {
  it('explains common expressions', () => {
    expect(explainCron('*/15 * * * *')).toBe('Every 15 minutes')
    expect(explainCron('0 9 * * 1-5')).toBe('At 09:00, on Monday, Tuesday, Wednesday, Thursday, Friday')
    expect(explainCron('30 2 1 * *')).toBe('At 02:30, on day 1 of the month')
  })
  it('lists the next runs', () => {
    const r = nextRuns('0 9 * * *', new Date(2026, 11, 7, 10, 0), 2)
    expect(r.map((d) => [d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()])).toEqual([[11, 8, 9, 0], [11, 9, 9, 0]])
  })
  it('rejects bad input', () => {
    expect(() => parseCron('61 * * * *')).toThrow('Bad minute')
    expect(() => parseCron('* * *')).toThrow('5 fields')
  })
})

describe('json to types', () => {
  it('makes keys optional when items differ', () => {
    const ts = jsonToTs({ users: [{ id: 1, name: 'a' }, { id: 2 }], ok: true })
    expect(ts).toContain('interface Root')
    expect(ts).toContain('users: UsersItem[]')
    expect(ts).toContain('name?: string')
    expect(ts).toContain('id: number')
  })
  it('builds a schema with required keys and integer types', () => {
    const s = jsonToSchema([{ a: 1, b: 'x' }, { a: 2 }]) as { items: { required: string[]; properties: Record<string, { type: string }> } }
    expect(s.items.required).toEqual(['a'])
    expect(s.items.properties.a.type).toBe('integer')
  })
})

describe('text and data', () => {
  it('converts case from any starting style', () => {
    expect(convertCase('userProfile_id', 'snake_case')).toBe('user_profile_id')
    expect(convertCase('hello big world', 'camelCase')).toBe('helloBigWorld')
    expect(convertCase('HTTPServer error', 'kebab-case')).toBe('http-server-error')
  })
  it('sorts numerically and dedupes lines', () => {
    expect(lineOp('b\na\nb\n10\n9', 'Sort A to Z')).toBe('9\n10\na\nb\nb')
    expect(lineOp('b\na\nb', 'Remove duplicates')).toBe('b\na')
  })
  it('generates rows with the requested fields', () => {
    const rows = testRows(3, ['name', 'email', 'amount'], () => 0.5)
    expect(rows).toHaveLength(3)
    expect(Object.keys(rows[0])).toEqual(['name', 'email', 'amount'])
    expect(String(rows[0].email)).toContain('@example.com')
  })
  it('searches http statuses by code or word', () => {
    expect(searchStatus('40').every((h) => String(h.code).startsWith('40'))).toBe(true)
    expect(searchStatus('teapot')[0].code).toBe(418)
  })
})
