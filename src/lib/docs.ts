import { linkKind, type LinkKind } from './tasks'
import { DOC_TYPES, OTHER_TYPE, type Doc, type DocTypeDef, type Task } from './types'

export type DocRow = { url: string; doc?: Doc; kind: LinkKind; project: string; tasks: Task[] }
export type DocGroup = 'project' | 'type' | 'app'

/** One row per URL: every link on a task plus every saved doc. A row's project is the doc's, else its first task's. `project` limits to one project ('' = none). */
export function docRows(tasks: Task[], docs: Record<string, Doc>, project?: string): DocRow[] {
  const m = new Map<string, DocRow>()
  const row = (url: string) => m.get(url) ?? m.set(url, { url, doc: docs[url], kind: linkKind(url), project: docs[url]?.project ?? '', tasks: [] }).get(url)!
  for (const url of Object.keys(docs)) row(url)
  for (const t of tasks) for (const url of t.links) { const r = row(url); r.tasks.push(t); r.project ||= t.project }
  return [...m.values()].filter((r) => project === undefined || r.project === project || r.tasks.some((t) => t.project === project)).sort((a, b) => (a.doc?.title || a.url).localeCompare(b.doc?.title || b.url))
}

/** A doc's type definition; a type that was deleted shows as Other. */
export const typeOf = (types: DocTypeDef[], id: string): DocTypeDef => types.find((x) => x.id === id) ?? types.find((x) => x.id === OTHER_TYPE) ?? DOC_TYPES[DOC_TYPES.length - 1]

/** Pinned rows come out first as their own group; the rest are grouped as asked, with "none" groups last. */
export function groupDocs(rows: DocRow[], by: DocGroup, types: DocTypeDef[] = DOC_TYPES): { key: string; label: string; rows: DocRow[] }[] {
  const pinned = rows.filter((r) => r.doc?.pinned), rest = rows.filter((r) => !r.doc?.pinned)
  const key = (r: DocRow) => (by === 'project' ? r.project : by === 'type' ? (r.doc ? typeOf(types, r.doc.type).id : '') : r.kind)
  const label = (k: string) => (by === 'type' ? types.find((x) => x.id === k)?.label ?? 'No type' : by === 'project' ? k || 'No project' : k)
  const at = (k: string) => types.findIndex((x) => x.id === k)
  const keys = [...new Set(rest.map(key))].sort((a, b) => Number(!a) - Number(!b) || (by === 'type' ? at(a) - at(b) : a.localeCompare(b)))
  return [...(pinned.length ? [{ key: '\0pinned', label: 'Pinned', rows: pinned }] : []), ...keys.map((k) => ({ key: k, label: label(k), rows: rest.filter((r) => key(r) === k) }))]
}
