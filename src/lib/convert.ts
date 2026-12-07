import { csvToJson, jsonToCsv } from './devtools'

export type Fmt = 'json' | 'yaml' | 'xml' | 'csv'

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }
const unescapeXml = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENT[m])
const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

type Node = { name: string; attrs: Record<string, string>; children: Node[]; text: string }

/** Guesses JSON, YAML or XML; null when none fits. */
export function detectFormat(text: string): Fmt | null {
  const t = text.trim()
  if (!t) return null
  if (/^[{[]/.test(t)) return 'json'
  if (/^<[?!\w]/.test(t)) return 'xml'
  if (/^(---\s*$|[\w"'-][^\n:]*:(\s|$)|-\s)/m.test(t)) return 'yaml'
  if (/^[^\n:]*,[^\n]*\n/.test(t)) return 'csv'
  return null
}

function parseXml(text: string): Node {
  const root: Node = { name: '#root', attrs: {}, children: [], text: '' }
  const stack = [root]
  for (const raw of text.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g) ?? []) {
    const top = stack.at(-1)!
    if (raw.startsWith('<!--') || raw.startsWith('<?') || raw.startsWith('<!DOCTYPE')) continue
    if (raw.startsWith('<![CDATA[')) { top.text += raw.slice(9, -3); continue }
    if (!raw.startsWith('<')) { top.text += unescapeXml(raw); continue }
    if (raw.startsWith('</')) {
      const name = raw.slice(2, -1).trim()
      if (stack.length < 2 || top.name !== name) throw new Error(`Unexpected closing tag </${name}>`)
      stack.pop()
      continue
    }
    const m = /^<([^\s/>]+)([\s\S]*?)(\/?)>$/.exec(raw)
    if (!m) throw new Error(`Bad tag ${raw}`)
    const attrs: Record<string, string> = {}
    for (const a of m[2].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = unescapeXml(a[2] ?? a[3])
    const node: Node = { name: m[1], attrs, children: [], text: '' }
    top.children.push(node)
    if (!m[3]) stack.push(node)
  }
  if (stack.length > 1) throw new Error(`Tag <${stack.at(-1)!.name}> is never closed`)
  if (root.children.length !== 1) throw new Error('XML needs exactly one root element')
  return root.children[0]
}

const toValue = (n: Node): unknown => {
  const text = n.text.trim()
  const attrs = Object.entries(n.attrs)
  if (!n.children.length && !attrs.length) return text
  const out: Record<string, unknown> = Object.fromEntries(attrs.map(([k, v]) => ['@' + k, v]))
  for (const c of n.children) {
    const v = toValue(c)
    out[c.name] = c.name in out ? [...(Array.isArray(out[c.name]) ? (out[c.name] as unknown[]) : [out[c.name]]), v] : v
  }
  if (text) out['#text'] = text
  return out
}

/** `@attr` keys are attributes, `#text` is mixed text, repeated tags become arrays. */
export const xmlToJson = (xml: string): unknown => { const r = parseXml(xml); return { [r.name]: toValue(r) } }

function emit(name: string, v: unknown, pad: string): string {
  if (Array.isArray(v)) return v.map((x) => emit(name, x, pad)).join('\n')
  if (v === null || typeof v !== 'object') return `${pad}<${name}>${escapeXml(String(v ?? ''))}</${name}>`
  const o = v as Record<string, unknown>
  const attrs = Object.entries(o).filter(([k]) => k.startsWith('@')).map(([k, x]) => ` ${k.slice(1)}="${escapeXml(String(x))}"`).join('')
  const kids = Object.entries(o).filter(([k]) => !k.startsWith('@') && k !== '#text')
  const text = o['#text'] === undefined ? '' : escapeXml(String(o['#text']))
  if (!kids.length) return text ? `${pad}<${name}${attrs}>${text}</${name}>` : `${pad}<${name}${attrs}/>`
  return `${pad}<${name}${attrs}>${text}\n${kids.map(([k, x]) => emit(k, x, pad + '  ')).join('\n')}\n${pad}</${name}>`
}

export function jsonToXml(v: unknown): string {
  const keys = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : []
  return keys.length === 1 && !keys[0].startsWith('@') && !Array.isArray((v as Record<string, unknown>)[keys[0]])
    ? emit(keys[0], (v as Record<string, unknown>)[keys[0]], '')
    : emit('root', v, '')
}

/** Converts between JSON, YAML, XML and CSV through a JSON value. */
export async function convert(text: string, from: Fmt, to: Fmt): Promise<string> {
  let value: unknown
  if (from === 'json') value = JSON.parse(text)
  else if (from === 'xml') value = xmlToJson(text)
  else if (from === 'csv') value = csvToJson(text)
  else value = (await import('yaml')).parse(text)
  if (to === 'json') return JSON.stringify(value, null, 2)
  if (to === 'csv') return jsonToCsv(value)
  if (to === 'yaml') return (await import('yaml')).stringify(value, { indent: 2 }).trimEnd()
  return jsonToXml(value)
}
