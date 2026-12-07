// Small developer utilities used by the Tools page. No network, nothing is verified or executed.

type Step = { kind: 'key'; key: string } | { kind: 'index'; i: number } | { kind: 'wild' } | { kind: 'desc'; key: string }

function parsePath(expr: string): Step[] {
  const s = expr.trim()
  if (!s.startsWith('$')) throw new Error('Path must start with $')
  const steps: Step[] = []
  let i = 1
  while (i < s.length) {
    if (s.startsWith('..', i)) {
      const m = /^\.\.([\w$-]+|\*)/.exec(s.slice(i))
      if (!m) throw new Error(`Expected a name after ".." at ${i}`)
      steps.push(m[1] === '*' ? { kind: 'wild' } : { kind: 'desc', key: m[1] }); i += m[0].length
    } else if (s[i] === '.') {
      const m = /^\.([\w$-]+|\*)/.exec(s.slice(i))
      if (!m) throw new Error(`Expected a name after "." at ${i}`)
      steps.push(m[1] === '*' ? { kind: 'wild' } : { kind: 'key', key: m[1] }); i += m[0].length
    } else if (s[i] === '[') {
      const m = /^\[(?:(\*)|(-?\d+)|'([^']*)'|"([^"]*)")\]/.exec(s.slice(i))
      if (!m) throw new Error(`Bad bracket expression at ${i}`)
      steps.push(m[1] ? { kind: 'wild' } : m[2] !== undefined ? { kind: 'index', i: Number(m[2]) } : { kind: 'key', key: m[3] ?? m[4] }); i += m[0].length
    } else throw new Error(`Unexpected "${s[i]}" at ${i}`)
  }
  return steps
}

const children = (v: unknown): unknown[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [])

function descend(v: unknown, key: string, out: unknown[]) {
  if (v && typeof v === 'object' && !Array.isArray(v) && key in v) out.push((v as Record<string, unknown>)[key])
  children(v).forEach((c) => descend(c, key, out))
}

/** Supports $, .key, ['key'], [0], [-1], [*], .* and ..key. Returns every match. */
export function jsonPath(value: unknown, expr: string): unknown[] {
  let cur: unknown[] = [value]
  for (const st of parsePath(expr)) {
    const next: unknown[] = []
    for (const v of cur) {
      if (st.kind === 'key') { if (v && typeof v === 'object' && !Array.isArray(v) && st.key in v) next.push((v as Record<string, unknown>)[st.key]) }
      else if (st.kind === 'index') { if (Array.isArray(v)) { const x = v[st.i < 0 ? v.length + st.i : st.i]; if (x !== undefined) next.push(x) } }
      else if (st.kind === 'wild') next.push(...children(v))
      else descend(v, st.key, next)
    }
    cur = next
  }
  return cur
}

export const toBase64 = (text: string) => {
  let bin = ''
  new TextEncoder().encode(text).forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin)
}

export function fromBase64(b64: string): string {
  const clean = b64.trim().replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(clean + '='.repeat((4 - (clean.length % 4)) % 4))
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export const JWT_RE = /^[\w-]+\.[\w-]+\.[\w-]*$/

export type Jwt = { header: unknown; payload: Record<string, unknown>; expired: boolean | null; dates: Record<string, string> }

/** Decodes a JWT without verifying its signature. */
export function decodeJwt(token: string, nowSec = Math.floor(Date.now() / 1000)): Jwt {
  const parts = token.trim().split('.')
  if (parts.length !== 3) throw new Error('A JWT has three dot-separated parts')
  let header: unknown, payload: Record<string, unknown>
  try { header = JSON.parse(fromBase64(parts[0])); payload = JSON.parse(fromBase64(parts[1])) } catch { throw new Error('Header or payload is not valid Base64 JSON') }
  const dates: Record<string, string> = {}
  for (const k of ['exp', 'iat', 'nbf']) if (typeof payload[k] === 'number') dates[k] = new Date((payload[k] as number) * 1000).toISOString()
  return { header, payload, dates, expired: typeof payload.exp === 'number' ? payload.exp < nowSec : null }
}

/** Splits like a POSIX shell: quotes, backslashes and line continuations. */
export function shellSplit(cmd: string): string[] {
  const out: string[] = []
  let cur = '', has = false, i = 0
  const s = cmd.replace(/\\\r?\n/g, ' ')
  while (i < s.length) {
    const c = s[i]
    if (c === "'") { const e = s.indexOf("'", i + 1); if (e < 0) throw new Error('Unclosed quote'); cur += s.slice(i + 1, e); has = true; i = e + 1 }
    else if (c === '"') {
      i++; has = true
      while (i < s.length && s[i] !== '"') { if (s[i] === '\\' && /["\\$`]/.test(s[i + 1] ?? '')) i++; cur += s[i++] }
      if (i >= s.length) throw new Error('Unclosed quote')
      i++
    } else if (c === '\\') { cur += s[i + 1] ?? ''; has = true; i += 2 }
    else if (/\s/.test(c)) { if (has) out.push(cur); cur = ''; has = false; i++ }
    else { cur += c; has = true; i++ }
  }
  if (has) out.push(cur)
  return out
}

/** Turns a common `curl` command into `fetch` code. Supports -X -H -d -u -A -b and --url. */
export function curlToFetch(cmd: string): string {
  const args = shellSplit(cmd.trim())
  if (args[0] !== 'curl') throw new Error('Command must start with curl')
  let url = '', method = '', body: string | undefined
  const headers: [string, string][] = []
  const take = (a: string, names: string[], i: number): [string, number] | null => {
    for (const n of names) {
      if (a === n) return [args[i + 1] ?? '', 1]
      if (n.startsWith('--') && a.startsWith(n + '=')) return [a.slice(n.length + 1), 0]
      if (!n.startsWith('--') && a.startsWith(n) && a.length > 2) return [a.slice(2), 0]
    }
    return null
  }
  for (let i = 1; i < args.length; i++) {
    const a = args[i]
    let r: [string, number] | null
    if ((r = take(a, ['-X', '--request'], i))) { method = r[0].toUpperCase(); i += r[1] }
    else if ((r = take(a, ['-H', '--header'], i))) { const k = r[0].indexOf(':'); if (k > 0) headers.push([r[0].slice(0, k).trim(), r[0].slice(k + 1).trim()]); i += r[1] }
    else if ((r = take(a, ['-d', '--data', '--data-raw', '--data-binary', '--data-urlencode'], i))) { body = body === undefined ? r[0] : `${body}&${r[0]}`; i += r[1] }
    else if ((r = take(a, ['-u', '--user'], i))) { headers.push(['Authorization', `Basic ${toBase64(r[0])}`]); i += r[1] }
    else if ((r = take(a, ['-A', '--user-agent'], i))) { headers.push(['User-Agent', r[0]]); i += r[1] }
    else if ((r = take(a, ['-b', '--cookie'], i))) { headers.push(['Cookie', r[0]]); i += r[1] }
    else if ((r = take(a, ['--url'], i))) { url = r[0]; i += r[1] }
    else if (a.startsWith('-')) continue // flags that do not change the request (-L -s -k -i --compressed ...)
    else if (!url) url = a
  }
  if (!url) throw new Error('No URL found')
  const m = method || (body !== undefined ? 'POST' : 'GET')
  const ct = headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? ''
  const lit = (s: string) => JSON.stringify(s)
  const opts: string[] = []
  if (m !== 'GET') opts.push(`  method: ${lit(m)}`)
  if (headers.length) opts.push(`  headers: {\n${headers.map(([k, v]) => `    ${lit(k)}: ${lit(v)}`).join(',\n')}\n  }`)
  if (body !== undefined) {
    let b = lit(body)
    if (/json/i.test(ct)) { try { b = `JSON.stringify(${JSON.stringify(JSON.parse(body), null, 2).replace(/\n/g, '\n  ')})` } catch { /* keep the raw string */ } }
    opts.push(`  body: ${b}`)
  }
  return `const response = await fetch(${lit(url)}${opts.length ? `, {\n${opts.join(',\n')}\n}` : ''});\nconst data = await response.json();`
}

// ---- CSV ----

/** RFC 4180-ish: quoted fields, "" escapes, commas and newlines inside quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (q) throw new Error('Unclosed quote in CSV')
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

/** First row is the header. Short rows get empty strings. */
export function csvToJson(text: string): Record<string, string>[] {
  const [head, ...rows] = parseCsv(text)
  if (!head) return []
  return rows.filter((r) => r.some((c) => c !== '')).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function jsonToCsv(value: unknown): string {
  const rows = Array.isArray(value) ? value : [value]
  if (!rows.every((r) => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('CSV needs an array of objects')
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r as object)))]
  return [keys.map(csvCell).join(','), ...rows.map((r) => keys.map((k) => csvCell((r as Record<string, unknown>)[k])).join(','))].join('\n')
}

// ---- ids ----

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
const fmtUuid = (b: Uint8Array) => { const h = hex(b); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` }

export function uuidV4(): string {
  const b = bytes(16); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80
  return fmtUuid(b)
}

/** Time-ordered: 48-bit millisecond timestamp, then random bits. */
export function uuidV7(ms = Date.now()): string {
  const b = bytes(16)
  for (let i = 0; i < 6; i++) b[i] = Math.floor(ms / 2 ** (8 * (5 - i))) & 0xff
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80
  return fmtUuid(b)
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export function ulid(ms = Date.now()): string {
  let t = ''
  for (let i = 0; i < 10; i++) { t = CROCKFORD[ms % 32] + t; ms = Math.floor(ms / 32) }
  return t + [...bytes(16)].slice(0, 16).map((x) => CROCKFORD[x % 32]).join('')
}

// ---- hash ----

export type HashAlgo = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'
const enc = new TextEncoder()
/** Hex digest, or HMAC when a key is given. */
export async function hashHex(algo: HashAlgo, text: string, key = ''): Promise<string> {
  const data = enc.encode(text)
  if (!key) return hex(new Uint8Array(await crypto.subtle.digest(algo, data)))
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: algo }, false, ['sign'])
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', k, data)))
}

// ---- timestamp ----

/** Digits are epoch seconds, or milliseconds when 12+ digits; anything else goes through Date.parse. Null if unreadable. */
export function parseTimestamp(input: string): number | null {
  const s = input.trim()
  if (!s) return null
  const ms = /^-?\d+(\.\d+)?$/.test(s) ? (Math.abs(Number(s)) >= 1e11 ? Number(s) : Number(s) * 1000) : Date.parse(s)
  return Number.isFinite(ms) ? Math.round(ms) : null
}

// ---- cron ----

const NAMES: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
const RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]] as const
const FIELD = ['minute', 'hour', 'day of month', 'month', 'day of week']

function parseField(raw: string, [lo, hi]: readonly [number, number], name: string): Set<number> {
  const out = new Set<number>()
  const num = (s: string) => { const n = s in NAMES ? NAMES[s.toLowerCase()] : /^\d+$/.test(s) ? Number(s) : NaN; if (!Number.isInteger(n) || n < lo - (name === 'day of week' ? 0 : 0) || n > (name === 'day of week' ? 7 : hi)) throw new Error(`Bad ${name}: "${s}"`); return n }
  for (const part of raw.toLowerCase().split(',')) {
    const [range, step] = part.split('/')
    const st = step === undefined ? 1 : Number(step)
    if (!Number.isInteger(st) || st < 1) throw new Error(`Bad step in ${name}: "${part}"`)
    let a = lo, b = hi
    if (range !== '*') { const [x, y] = range.split('-'); a = num(x); b = y === undefined ? (step === undefined ? a : hi) : num(y); if (a > b) throw new Error(`Bad range in ${name}: "${part}"`) }
    for (let i = a; i <= b; i += st) out.add(name === 'day of week' && i === 7 ? 0 : i)
  }
  return out
}

export type Cron = { sets: Set<number>[]; raw: string[] }
export function parseCron(expr: string): Cron {
  const raw = expr.trim().split(/\s+/)
  if (raw.length !== 5) throw new Error('A cron expression has 5 fields: minute hour day-of-month month day-of-week')
  return { raw, sets: raw.map((r, i) => parseField(r, RANGES[i], FIELD[i])) }
}

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad = (n: number) => String(n).padStart(2, '0')

export function explainCron(expr: string): string {
  const { raw, sets } = parseCron(expr)
  const [m, h] = sets.map((s) => [...s].sort((a, b) => a - b))
  const step = /^\*\/(\d+)$/.exec(raw[0])
  let when: string
  if (raw[0] === '*' && raw[1] === '*') when = 'Every minute'
  else if (step && raw[1] === '*') when = `Every ${step[1]} minutes`
  else if (m.length === 1 && raw[1] === '*') when = `At minute ${m[0]} of every hour`
  else if (m.length <= 3 && h.length <= 6 && raw[1] !== '*' && !step) when = 'At ' + h.flatMap((hh) => m.map((mm) => `${pad(hh)}:${pad(mm)}`)).join(', ')
  else if (raw[0] === '*') when = `Every minute during hour ${h.join(', ')}`
  else when = `At minute ${m.join(', ')} past hour ${raw[1] === '*' ? 'every' : h.join(', ')}`
  const day = raw[2] !== '*' ? `on day ${[...sets[2]].sort((a, b) => a - b).join(', ')} of the month` : ''
  const mon = raw[3] !== '*' ? `in ${[...sets[3]].sort((a, b) => a - b).map((x) => MON[x - 1]).join(', ')}` : ''
  const dow = raw[4] !== '*' ? `on ${[...sets[4]].sort((a, b) => a - b).map((x) => DOW[x]).join(', ')}` : ''
  return [when, day, dow, mon].filter(Boolean).join(', ')
}

/** Next `n` run times after `from` (local time). Day of month and day of week match either when both are restricted, like classic cron. */
export function nextRuns(expr: string, from: Date, n = 5): Date[] {
  const { raw, sets } = parseCron(expr)
  const d = new Date(from); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1)
  const out: Date[] = []
  for (let i = 0; i < 366 * 1440 && out.length < n; i++, d.setMinutes(d.getMinutes() + 1)) {
    const domOk = sets[2].has(d.getDate()), dowOk = sets[4].has(d.getDay())
    const dayOk = raw[2] !== '*' && raw[4] !== '*' ? domOk || dowOk : domOk && dowOk
    if (sets[3].has(d.getMonth() + 1) && dayOk && sets[1].has(d.getHours()) && sets[0].has(d.getMinutes())) out.push(new Date(d))
  }
  return out
}

// ---- JSON to TypeScript / JSON Schema ----

const pascal = (s: string) => s.replace(/(^|[^a-zA-Z0-9]+)(.)/g, (_, __, c: string) => c.toUpperCase()) || 'Item'
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Keys missing from some array items become optional. */
export function jsonToTs(value: unknown, root = 'Root'): string {
  const decls: string[] = [], used = new Set<string>()
  const uniq = (n: string) => { let k = n, i = 2; while (used.has(k)) k = n + i++; used.add(k); return k }
  const typeOf = (vals: unknown[], name: string): string => {
    const kinds = new Set<string>()
    const objs = vals.filter(isObj), arrs = vals.filter(Array.isArray) as unknown[][]
    for (const v of vals) if (v === null) kinds.add('null'); else if (!isObj(v) && !Array.isArray(v)) kinds.add(typeof v)
    if (arrs.length) { const inner = arrs.flat(); const t = inner.length ? typeOf(inner, name + 'Item') : 'unknown'; kinds.add(/[| ]/.test(t) ? `(${t})[]` : `${t}[]`) }
    if (objs.length) {
      const iname = uniq(name)
      const keys = [...new Set(objs.flatMap((o) => Object.keys(o)))]
      const lines = keys.map((k) => { const has = objs.filter((o) => k in o); return `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${has.length < objs.length ? '?' : ''}: ${typeOf(has.map((o) => o[k]), pascal(k))};` })
      decls.push(`interface ${iname} {\n${lines.join('\n')}\n}`); kinds.add(iname)
    }
    return [...kinds].join(' | ') || 'unknown'
  }
  const t = typeOf([value], root)
  if (t !== root) decls.unshift(`type ${root} = ${t}`)
  return (t === root ? decls.reverse() : decls.slice(0, 1).concat(decls.slice(1).reverse())).join('\n\n')
}

type Schema = Record<string, unknown>
export function jsonToSchema(value: unknown): Schema {
  const of = (vals: unknown[]): Schema => {
    const parts: Schema[] = []
    const objs = vals.filter(isObj), arrs = vals.filter(Array.isArray) as unknown[][]
    const nums = vals.filter((v) => typeof v === 'number') as number[]
    if (vals.some((v) => v === null)) parts.push({ type: 'null' })
    if (vals.some((v) => typeof v === 'string')) parts.push({ type: 'string' })
    if (nums.length) parts.push({ type: nums.every(Number.isInteger) ? 'integer' : 'number' })
    if (vals.some((v) => typeof v === 'boolean')) parts.push({ type: 'boolean' })
    if (arrs.length) { const inner = arrs.flat(); parts.push(inner.length ? { type: 'array', items: of(inner) } : { type: 'array' }) }
    if (objs.length) {
      const keys = [...new Set(objs.flatMap((o) => Object.keys(o)))]
      const required = keys.filter((k) => objs.every((o) => k in o))
      parts.push({ type: 'object', properties: Object.fromEntries(keys.map((k) => [k, of(objs.filter((o) => k in o).map((o) => o[k]))])), ...(required.length ? { required } : {}) })
    }
    return parts.length === 1 ? parts[0] : parts.length ? { anyOf: parts } : {}
  }
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...of([value]) }
}

// ---- text ----

export const CASES = ['camelCase', 'PascalCase', 'snake_case', 'kebab-case', 'CONSTANT_CASE', 'Title Case', 'lower case', 'UPPER CASE'] as const
export type CaseKind = (typeof CASES)[number]
const words = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.toLowerCase())
const cap = (w: string) => w[0].toUpperCase() + w.slice(1)

export function convertCase(text: string, kind: CaseKind): string {
  return text.split('\n').map((line) => {
    const w = words(line)
    switch (kind) {
      case 'camelCase': return w.map((x, i) => (i ? cap(x) : x)).join('')
      case 'PascalCase': return w.map(cap).join('')
      case 'snake_case': return w.join('_')
      case 'kebab-case': return w.join('-')
      case 'CONSTANT_CASE': return w.join('_').toUpperCase()
      case 'Title Case': return w.map(cap).join(' ')
      case 'lower case': return w.join(' ')
      case 'UPPER CASE': return w.join(' ').toUpperCase()
    }
  }).join('\n')
}

export const LINE_OPS = ['Sort A to Z', 'Sort Z to A', 'Remove duplicates', 'Remove empty lines', 'Trim each line', 'Reverse order'] as const
export type LineOp = (typeof LINE_OPS)[number]
export function lineOp(text: string, op: LineOp): string {
  const l = text.split('\n')
  const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
  switch (op) {
    case 'Sort A to Z': return l.sort(cmp).join('\n')
    case 'Sort Z to A': return l.sort((a, b) => cmp(b, a)).join('\n')
    case 'Remove duplicates': return [...new Set(l)].join('\n')
    case 'Remove empty lines': return l.filter((x) => x.trim()).join('\n')
    case 'Trim each line': return l.map((x) => x.trim()).join('\n')
    case 'Reverse order': return l.reverse().join('\n')
  }
}

// ---- test data ----

export const FIELDS = ['name', 'email', 'phone', 'date', 'amount', 'uuid', 'boolean', 'city'] as const
export type DataField = (typeof FIELDS)[number]
const FIRST = ['Ana', 'Bo', 'Chen', 'Dara', 'Eli', 'Farah', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kai', 'Lena']
const LAST = ['Silva', 'Nguyen', 'Okafor', 'Kim', 'Rossi', 'Haddad', 'Novak', 'Tanaka', 'Moreau', 'Lindqvist']
const CITY = ['Lisbon', 'Hanoi', 'Lagos', 'Seoul', 'Turin', 'Amman', 'Brno', 'Osaka', 'Lyon', 'Malmö']

/** `rng` returns [0,1); inject a fixed one in tests. */
export function testRows(n: number, fields: DataField[], rng: () => number = Math.random): Record<string, string | number | boolean>[] {
  const pick = <T,>(a: T[]) => a[Math.floor(rng() * a.length)]
  const digits = (k: number) => Array.from({ length: k }, () => Math.floor(rng() * 10)).join('')
  return Array.from({ length: n }, () => {
    const f = pick(FIRST), l = pick(LAST)
    const make: Record<DataField, () => string | number | boolean> = {
      name: () => `${f} ${l}`,
      email: () => `${f}.${l}${digits(2)}@example.com`.toLowerCase(),
      phone: () => `+1-555-${digits(3)}-${digits(4)}`,
      date: () => new Date(Date.UTC(2024, 0, 1) + Math.floor(rng() * 1000) * 86400000).toISOString().slice(0, 10),
      amount: () => Math.round(rng() * 99900) / 100,
      uuid: () => uuidV4(),
      boolean: () => rng() < 0.5,
      city: () => pick(CITY),
    }
    return Object.fromEntries(fields.map((k) => [k, make[k]()]))
  })
}
