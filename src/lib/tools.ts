import { diffLines, diffWordsWithSpace } from 'diff'

export type Lang = 'json' | 'xml' | 'html' | 'css' | 'sql'

const HTML_TAGS = /<(!doctype html|html|head|body|div|span|p|a|ul|ol|li|table|tr|td|th|h[1-6]|script|style|section|nav|form|input|img|br|button|label|select|option|header|footer|main)[\s>/]/i

/** Best guess of what the text is; null when it looks like plain text. */
export function detect(text: string): Lang | null {
  const t = text.trim()
  if (!t) return null
  if (/^[{[]/.test(t)) {
    try { JSON.parse(t); return 'json' } catch { if (/^\{\s*"|^\[\s*[{["\d]/.test(t)) return 'json' }
  }
  if (/^<\?xml/i.test(t)) return 'xml'
  if (/^<!doctype html|^<html/i.test(t) || (t.startsWith('<') && HTML_TAGS.test(t))) return 'html'
  if (/^<[\w:.-]+[\s\S]*<\/[\w:.-]+>\s*$|^<[\w:.-]+[^>]*\/>\s*$/.test(t)) return 'xml'
  if (/^(select|insert|update|delete|with|create|alter|drop|merge|truncate)\b/i.test(t)) return 'sql'
  if (/(^|[}\s])[^{};]+\{\s*[\w-]+\s*:[^{}]*\}/.test(t)) return 'css'
  return null
}

export type Token = { text: string; cls: string }

const SQL_KW = new Set(('select from where and or not in is null as join left right inner outer full cross on group by order having limit offset union all distinct insert into values update set delete create table alter drop index view with case when then else end like between exists asc desc primary key foreign references default unique count sum avg min max over partition merge using top returning').split(' '))

/** Splits text into coloured tokens; the token texts always join back to the input. */
export type HlLang = Lang | 'js' | 'yaml'
const JS_KW = new Set(['const', 'let', 'var', 'await', 'async', 'function', 'return', 'new', 'true', 'false', 'null', 'undefined'])

export function highlight(text: string, lang: HlLang | null): Token[] {
  if (!lang) return [{ text, cls: '' }]
  const out: Token[] = []
  const push = (t: string, cls: string) => t && (out.at(-1)?.cls === cls ? (out.at(-1)!.text += t) : out.push({ text: t, cls }))
  const scan = (re: RegExp, on: (m: RegExpExecArray) => string) => {
    let last = 0, m: RegExpExecArray | null
    re.lastIndex = 0
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index), '')
      push(m[0], on(m))
      last = m.index + m[0].length
      if (m[0] === '') re.lastIndex++
    }
    push(text.slice(last), '')
  }
  if (lang === 'json') {
    scan(/("(?:\\.|[^"\\])*")(\s*:)?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}[\],:]/g, (m) =>
      m[1] ? (m[2] ? 'key' : 'str') : /^[{}[\],:]$/.test(m[0]) ? 'punct' : /^[tfn]/.test(m[0]) ? 'kw' : 'num')
    // a key token swallows the colon; split it back so the colon stays neutral
    return out.flatMap((t) => (t.cls === 'key' && /:$/.test(t.text) ? [{ text: t.text.replace(/\s*:$/, ''), cls: 'key' }, { text: t.text.match(/\s*:$/)![0], cls: 'punct' }] : [t]))
  }
  if (lang === 'xml' || lang === 'html') {
    scan(/<!--[\s\S]*?-->|<[^>]*>/g, (m) => (m[0].startsWith('<!--') ? 'com' : 'tag'))
    // inside tag tokens: attribute names and values
    return out.flatMap((t) =>
      t.cls !== 'tag' ? [t]
      : [...t.text.matchAll(/("[^"]*"|'[^']*')|([\w:.-]+)(?==)|(<\/?[\w:.-]*|\/?>)|([\s\S])/g)].map((m) => ({ text: m[0], cls: m[1] ? 'str' : m[2] ? 'attr' : m[3] ? 'tag' : 'punct' })),
    )
  }
  if (lang === 'js') {
    scan(/\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*/g, (m) =>
      m[0].startsWith('//') ? 'com' : /^["'`]/.test(m[0]) ? 'str' : /^\d/.test(m[0]) ? 'num' : JS_KW.has(m[0]) ? 'kw' : '')
    return out
  }
  if (lang === 'yaml') {
    scan(/#[^\n]*|"(?:\\.|[^"\\])*"|'[^']*'|^[ \t-]*[\w.-]+(?=:(\s|$))|\b\d+(?:\.\d+)?\b|\b(?:true|false|null)\b/gm, (m) =>
      m[0].startsWith('#') ? 'com' : /^["']/.test(m[0]) ? 'str' : /^[ \t-]*[\w.-]+$/.test(m[0]) && !/^\d+(\.\d+)?$/.test(m[0].trim()) && !/^(true|false|null)$/.test(m[0]) ? 'key' : /^\d/.test(m[0]) ? 'num' : 'kw')
    return out
  }
  if (lang === 'sql') {
    scan(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|\b\d+(?:\.\d+)?\b|[A-Za-z_]+/g, (m) =>
      m[0].startsWith('--') || m[0].startsWith('/*') ? 'com' : m[0][0] === "'" ? 'str' : /^\d/.test(m[0]) ? 'num' : SQL_KW.has(m[0].toLowerCase()) ? 'kw' : '')
    return out
  }
  // css: selector before `{`, property before `:`, everything else is a value
  let depth = 0, inValue = false
  scan(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{};:]|#[0-9a-fA-F]{3,8}\b|-?\d*\.?\d+(?:px|em|rem|%|vh|vw|s|ms|deg)?\b|[^{};:\s"'/]+/g, (m) => {
    const x = m[0]
    if (x.startsWith('/*')) return 'com'
    if (x === '{') { depth++; inValue = false; return 'punct' }
    if (x === '}') { depth = Math.max(0, depth - 1); inValue = false; return 'punct' }
    if (x === ';') { inValue = false; return 'punct' }
    if (x === ':') { if (depth > 0) inValue = true; return 'punct' }
    if (x[0] === '"' || x[0] === "'") return 'str'
    if (depth === 0) return 'tag' // selector
    if (!inValue) return 'key' // property
    return /^[#\d.-]/.test(x) && /\d/.test(x) ? 'num' : ''
  })
  return out
}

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
