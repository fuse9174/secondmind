import { Check, Copy, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { linkKind, type LinkKind } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useVisible } from '@/store'
import { LINKS, safe } from './linkKinds'

type Row = { url: string; kind: LinkKind; tasks: Task[] }

const shown = (u: string) => u.replace(/^https?:\/\//i, '').replace(/\/$/, '')

/** Every link from every card, one row per URL, grouped by the app it points to. */
export function Links({ onOpen }: { onOpen: (t: Task) => void }) {
  const visible = useVisible()
  const [q, setQ] = useState('')
  const [app, setApp] = useState<LinkKind | ''>('')
  const [copied, setCopied] = useState('')
  const rows = useMemo(() => {
    const m = new Map<string, Row>()
    for (const t of visible) for (const url of t.links) (m.get(url) ?? m.set(url, { url, kind: linkKind(url), tasks: [] }).get(url)!).tasks.push(t)
    return [...m.values()].sort((a, b) => a.url.localeCompare(b.url))
  }, [visible])
  const kinds = (Object.keys(LINKS) as LinkKind[]).filter((k) => rows.some((r) => r.kind === k))
  const needle = q.trim().toLowerCase()
  const list = rows.filter((r) => (!app || r.kind === app) && (!needle || `${r.url} ${r.tasks.map((t) => `${t.project} ${t.title}`).join(' ')}`.toLowerCase().includes(needle)))
  const copy = (url: string) => { navigator.clipboard?.writeText(url); setCopied(url); setTimeout(() => setCopied(''), 1200) }

  if (!rows.length) return <p className="text-sm text-muted-foreground">No links yet. Add URLs under Links when you edit a task.</p>
  const chip = 'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search links" className="h-8 pl-8" />
        </div>
        <button onClick={() => setApp('')} className={cn(chip, !app && 'bg-foreground text-background hover:bg-foreground')}>All <span className="font-mono text-xs opacity-70">{rows.length}</span></button>
        {kinds.map((k) => {
          const { icon: Icon, label } = LINKS[k]
          return (
            <button key={k} onClick={() => setApp(app === k ? '' : k)} aria-pressed={app === k} className={cn(chip, app === k && 'bg-foreground text-background hover:bg-foreground')}>
              <Icon className="size-4" />{label} <span className="font-mono text-xs opacity-70">{rows.filter((r) => r.kind === k).length}</span>
            </button>
          )
        })}
      </div>
      {kinds.filter((k) => list.some((r) => r.kind === k)).map((k) => {
        const { icon: Icon, label } = LINKS[k]
        const items = list.filter((r) => r.kind === k)
        return (
          <div key={k}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-medium"><Icon className="size-4 text-muted-foreground" />{label}<span className="font-mono text-xs text-muted-foreground">{items.length}</span></h2>
            <ul className="divide-y rounded-xl border bg-card">
              {items.map((r) => (
                <li key={r.url} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-sm">
                  <div className="min-w-0 flex-1 basis-64">
                    {safe(r.url) ? <a href={r.url} target="_blank" rel="noreferrer" className="block truncate underline underline-offset-4">{shown(r.url)}</a> : <span className="block truncate">{r.url}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.tasks.map((t) => (
                      <button key={t.id} onClick={() => onOpen(t)} className={cn('max-w-64 truncate rounded-md bg-secondary px-2 py-0.5 text-xs hover:bg-secondary/70', t.status === 'done' && 'text-muted-foreground line-through')}>
                        {t.project && <span className="text-muted-foreground">{t.project} · </span>}{t.title}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => copy(r.url)} aria-label="Copy link" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">{copied === r.url ? <Check className="size-4" /> : <Copy className="size-4" />}</button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      {list.length === 0 && <p className="text-sm text-muted-foreground">No links match</p>}
    </section>
  )
}
