import { diffLines, diffWordsWithSpace } from 'diff'

export type Lang = 'json' | 'xml' | 'html' | 'css' | 'sql'

/** JSON.parse errors mention an offset; turn it into line and column. */
function jsonError(text: string, e: unknown): Error {
  const msg = e instanceof Error ? e.message : String(e)
  const m = /position (\d+)/.exec(msg)
  if (!m) return new Error(msg)
  const before = text.slice(0, Number(m[1]))
  return new Error(`Line ${before.split('\n').length}, column ${before.length - before.lastIndexOf('\n')}: ${msg.replace(/ in JSON at position.*$/, '')}`)
}

const sortKeys = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortKeys)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sortKeys(x)]))
  : v

export function formatJson(text: string, o: { minify?: boolean; sort?: boolean } = {}): string {
  let v: unknown
  try { v = JSON.parse(text) } catch (e) { throw jsonError(text, e) }
  return JSON.stringify(o.sort ? sortKeys(v) : v, null, o.minify ? 0 : 2)
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** Indents XML or HTML; throws on mismatched tags. Text-only elements stay on one line. */
export function formatMarkup(text: string, o: { html?: boolean; minify?: boolean } = {}): string {
  const tokens = text.match(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g) ?? []
  const items: { kind: 'open' | 'close' | 'self' | 'text'; s: string }[] = []
  const stack: string[] = []
  for (const raw of tokens) {
    if (!raw.startsWith('<') || raw.startsWith('<!--') || raw.startsWith('<![CDATA[')) {
      const s = raw.trim()
      if (s) items.push({ kind: 'text', s: o.minify ? s.replace(/\s+/g, ' ') : s })
      continue
    }
    const name = /^<\/?([^\s/>]+)/.exec(raw)?.[1] ?? ''
    if (raw.startsWith('</')) {
      if (stack.pop() !== name) throw new Error(`Unexpected closing tag </${name}>`)
      items.push({ kind: 'close', s: raw })
    } else if (raw.startsWith('<?') || raw.startsWith('<!') || raw.endsWith('/>') || (o.html && VOID.has(name.toLowerCase()))) {
      items.push({ kind: 'self', s: raw })
    } else {
      stack.push(name)
      items.push({ kind: 'open', s: raw })
    }
  }
  if (stack.length) throw new Error(`Tag <${stack.at(-1)}> is never closed`)
  if (o.minify) return items.map((i) => i.s).join('')
  const out: string[] = []
  let depth = 0
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    if (it.kind === 'close') depth--
    const pad = '  '.repeat(Math.max(depth, 0))
    if (it.kind === 'open' && items[i + 1]?.kind === 'text' && items[i + 2]?.kind === 'close') {
      out.push(pad + it.s + items[i + 1].s + items[i + 2].s)
      i += 2
      continue
    }
    out.push(pad + it.s)
    if (it.kind === 'open') depth++
  }
  return out.join('\n')
}

/** Splits on braces and semicolons outside strings, comments and parentheses. */
export function formatCss(text: string, minify = false): string {
  let out = '', depth = 0, paren = 0, quote = '', i = 0
  const nl = () => (minify ? '' : '\n' + '  '.repeat(depth))
  while (i < text.length) {
    const c = text[i]
    if (quote) { out += c; if (c === '\\') out += text[++i] ?? ''; else if (c === quote) quote = ''; i++; continue }
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? text.length : e + 2; if (!minify) out += text.slice(i, end); i = end; continue }
    if (c === '"' || c === "'") { quote = c; out += c }
    else if (c === '(') { paren++; out += c }
    else if (c === ')') { paren--; out += c }
    else if (paren > 0) out += c
    else if (c === '{') { depth++; out = out.trimEnd() + (minify ? '{' : ' {') + nl() }
    else if (c === '}') { depth = Math.max(0, depth - 1); out = out.trimEnd().replace(/\s+$/, '') + nl() + '}' + nl() }
    else if (c === ';') { out += ';' + nl() }
    else if (/\s/.test(c)) { if (!/\s$/.test(out) && out) out += minify ? '' : ' ' }
    else out += c
    i++
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

export async function formatSql(text: string): Promise<string> {
  const { format } = await import('sql-formatter')
  return format(text, { language: 'sql', tabWidth: 2, keywordCase: 'upper' })
}

export async function formatAs(lang: Lang, text: string, o: { minify?: boolean; sort?: boolean } = {}): Promise<string> {
  if (!text.trim()) return ''
  if (lang === 'json') return formatJson(text, o)
  if (lang === 'xml' || lang === 'html') return formatMarkup(text, { html: lang === 'html', minify: o.minify })
  if (lang === 'css') return formatCss(text, o.minify)
  return formatSql(text)
}

export type Part = { text: string; changed: boolean }
export type Side = { n: number; parts: Part[]; changed: boolean } | null
export type DiffRow = { l: Side; r: Side }

const lines = (v: string) => (v.endsWith('\n') ? v.slice(0, -1) : v).split('\n')

/** Side-by-side line diff; changed line pairs get word-level parts. */
export function diffRows(a: string, b: string, ignoreWhitespace = false): { rows: DiffRow[]; added: number; removed: number } {
  const rows: DiffRow[] = []
  let ln = 0, rn = 0, added = 0, removed = 0
  const plain = (t: string, changed: boolean): Part[] => [{ text: t, changed }]
  const nl = (v: string) => (v && !v.endsWith('\n') ? v + '\n' : v) // a missing final newline would mark the last line as changed
  const ws = (v: string) => (ignoreWhitespace ? v.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).join('\n') : v) // shows collapsed spacing
  const chunks = diffLines(nl(ws(a)), nl(ws(b)))
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i]
    if (!c.added && !c.removed) {
      lines(c.value).forEach((t) => rows.push({ l: { n: ++ln, parts: plain(t, false), changed: false }, r: { n: ++rn, parts: plain(t, false), changed: false } }))
      continue
    }
    const del = c.removed ? lines(c.value) : []
    const next = chunks[i + 1]
    const add = c.added ? lines(c.value) : next?.added ? lines(next.value) : []
    if (c.removed && next?.added) i++
    removed += del.length; added += add.length
    for (let k = 0; k < Math.max(del.length, add.length); k++) {
      const d = del[k], p = add[k]
      let lp: Part[] | undefined, rp: Part[] | undefined
      if (d !== undefined && p !== undefined) {
        const w = diffWordsWithSpace(d, p)
        lp = w.filter((x) => !x.added).map((x) => ({ text: x.value, changed: !!x.removed }))
        rp = w.filter((x) => !x.removed).map((x) => ({ text: x.value, changed: !!x.added }))
      }
      rows.push({
        l: d === undefined ? null : { n: ++ln, parts: lp ?? plain(d, true), changed: true },
        r: p === undefined ? null : { n: ++rn, parts: rp ?? plain(p, true), changed: true },
      })
    }
  }
  return { rows, added, removed }
}
