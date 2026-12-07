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
