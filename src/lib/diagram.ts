export type DiagramNode = { id: string; x: number; y: number; title: string; meta: string; status: string; stripe: string; done: boolean }
export type DiagramEdge = { from: string; to: string; open: boolean }
export type DiagramBand = { text: string; x: number; y: number }
export type DiagramColors = { bg: string; card: string; line: string; text: string; muted: string; accent: string }

export const NODE_W = 264, NODE_H = 140
const PAD = 40

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Greedy word wrap to at most `lines` lines, ending in an ellipsis when it does not fit. */
export function wrap(text: string, max: number, lines: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w
  }
  if (cur) out.push(cur)
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, max - 1).replace(/\s+$/, '') + '…' }
  return out.map((l) => (l.length > max ? l.slice(0, max - 1) + '…' : l))
}

/** A standalone SVG of the dependency graph: cards, arrows, band labels. Open dependencies are dashed. */
export function diagramSvg(nodes: DiagramNode[], edges: DiagramEdge[], bands: DiagramBand[], c: DiagramColors): string {
  const xs = [...nodes.map((n) => n.x), ...bands.map((b) => b.x)], ys = [...nodes.map((n) => n.y), ...bands.map((b) => b.y)]
  const minX = Math.min(0, ...xs) - PAD, minY = Math.min(0, ...ys) - PAD
  const maxX = Math.max(NODE_W, ...nodes.map((n) => n.x + NODE_W)) + PAD, maxY = Math.max(NODE_H, ...nodes.map((n) => n.y + NODE_H)) + PAD
  const at = new Map(nodes.map((n) => [n.id, n]))
  const font = 'font-family="Geist Variable, ui-sans-serif, system-ui, sans-serif"'
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}" ${font}>`,
    `<defs>${(['open', 'done'] as const).map((k) => `<marker id="arrow-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${k === 'open' ? c.accent : c.muted}"/></marker>`).join('')}</defs>`,
    `<rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="${c.bg}"/>`,
  ]
  for (const b of bands) out.push(`<text x="${b.x}" y="${b.y + 12}" font-size="12" fill="${c.muted}">${esc(b.text)}</text>`)
  for (const e of edges) {
    const a = at.get(e.from), z = at.get(e.to)
    if (!a || !z) continue
    const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = z.x, y2 = z.y + NODE_H / 2, dx = Math.max(40, Math.abs(x2 - x1) / 2)
    out.push(`<path d="M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}" fill="none" stroke="${e.open ? c.accent : c.muted}" stroke-width="1.5"${e.open ? ' stroke-dasharray="6 4"' : ''} marker-end="url(#arrow-${e.open ? 'open' : 'done'})"/>`)
  }
  for (const n of nodes) {
    out.push(`<g data-id="${esc(n.id)}"><rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${NODE_H}" rx="12" fill="${c.card}" stroke="${c.line}"/>`,
      `<path d="M${n.x + 12} ${n.y}H${n.x + 6}A6 6 0 0 0 ${n.x} ${n.y + 6}V${n.y + NODE_H - 6}A6 6 0 0 0 ${n.x + 6} ${n.y + NODE_H}H${n.x + 12}z" fill="${n.stripe}"/>`,
      `<text x="${n.x + 22}" y="${n.y + 24}" font-size="12" fill="${c.muted}">${esc(n.status)}</text>`,
      wrap(n.title, 32, 3).map((l, i) => `<text x="${n.x + 22}" y="${n.y + 50 + i * 19}" font-size="14" font-weight="500" fill="${n.done ? c.muted : c.text}"${n.done ? ' text-decoration="line-through"' : ''}>${esc(l)}</text>`).join(''),
      `<text x="${n.x + 22}" y="${n.y + NODE_H - 14}" font-size="12" fill="${c.muted}">${esc(wrap(n.meta, 34, 1)[0] ?? '')}</text></g>`)
  }
  out.push('</svg>')
  return out.join('\n')
}
