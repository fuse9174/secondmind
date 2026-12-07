import { Search } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { cn, transition } from '@/lib/utils'
import { GROUPS, TOOLS } from './tools/registry'

const comps = Object.fromEntries(TOOLS.map((t) => [t.id, lazy(t.load)]))
const KEY = 'tool'

/** Searchable tool list on the left, one workspace on the right. */
export default function Tools() {
  const [id, setId] = useState(() => (TOOLS.some((t) => t.id === localStorage.getItem(KEY)) ? localStorage.getItem(KEY)! : 'format'))
  const [q, setQ] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? TOOLS.filter((t) => `${t.name} ${t.desc} ${t.keywords}`.toLowerCase().includes(s)) : TOOLS
  }, [q])
  const tool = TOOLS.find((t) => t.id === id)!
  const Tool = comps[id]
  const pick = (next: string) => { if (next !== id) transition(() => { setId(next); localStorage.setItem(KEY, next) }) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); search.current?.focus() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  const row = (t: (typeof TOOLS)[number]) => (
    <button key={t.id} onClick={() => pick(t.id)} aria-current={t.id === id ? 'true' : undefined}
      className={cn('relative flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none max-lg:border max-lg:px-2.5',
        t.id === id && 'bg-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-primary max-lg:before:hidden max-lg:border-foreground/40')}>
      <t.icon className="size-4 shrink-0" />{t.name}
    </button>
  )
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="grid min-w-0 content-start gap-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a tool" aria-label="Find a tool"
            className="h-9 w-full rounded-xl border border-input bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/10" />
        </div>
        <nav aria-label="Tools" className="flex gap-1.5 overflow-x-auto lg:grid lg:gap-4 lg:overflow-visible">
          <div className="flex gap-1.5 lg:hidden">{list.map(row)}</div>
          <div className="hidden gap-4 lg:grid">
            {GROUPS.map((g) => {
              const items = list.filter((t) => t.group === g)
              return items.length ? <div key={g} className="grid gap-0.5"><h2 className="px-3 pb-1 text-xs text-muted-foreground">{g}</h2>{items.map(row)}</div> : null
            })}
          </div>
          {list.length === 0 && <p className="px-3 text-sm text-muted-foreground">No tool matches "{q}"</p>}
        </nav>
      </aside>
      <section className="grid min-w-0 content-start gap-4" aria-label={tool.name}>
        <div>
          <h2 className="text-2xl tracking-tight">{tool.name}</h2>
          <p className="text-sm text-muted-foreground">{tool.desc}</p>
        </div>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading</p>}><div key={id} className="animate-in duration-200 fade-in"><Tool /></div></Suspense>
      </section>
    </div>
  )
}
