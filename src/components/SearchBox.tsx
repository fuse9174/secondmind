import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { matches, useStore } from '@/store'
import { useT } from '@/lib/i18n'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { StatusChip, DueStamp } from './TaskCard'

const MAX = 8

/** Typing lists matches to pick from; nothing on the pages changes until "Show all" is chosen. */
export function SearchBox({ onOpen, inputRef }: { onOpen: (t: Task) => void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const applied = useStore((s) => s.filter.q)
  const setFilter = useStore((s) => s.setFilter)
  const [draft, setDraft] = useState('')
  const [show, setShow] = useState(false)
  const [at, setAt] = useState(-1) // highlighted row; the last row is "Show all"
  const box = useRef<HTMLDivElement>(null)
  const found = useMemo(() => (draft.trim() ? tasks.filter((x) => matches(x, { project: '', env: '', tag: '', release: '', q: draft })) : []), [tasks, draft])
  const rows = found.slice(0, MAX)
  const last = rows.length // index of the "Show all" row
  useEffect(() => {
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setShow(false) }
    addEventListener('mousedown', off)
    return () => removeEventListener('mousedown', off)
  }, [])
  const apply = () => { setFilter({ q: draft.trim() }); setShow(false); setDraft('') }
  const pick = (task: Task) => { setShow(false); setDraft(''); onOpen(task) }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setShow(true); setAt((a) => Math.min(last, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(-1, a - 1)) }
    else if (e.key === 'Enter' && draft.trim()) { e.preventDefault(); at >= 0 && at < last ? pick(rows[at]) : apply() }
    else if (e.key === 'Escape') { if (show) setShow(false); else { setDraft(''); e.currentTarget instanceof HTMLElement && e.currentTarget.blur() } }
  }
  return (
    <div ref={box} className="relative flex items-center gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input ref={inputRef} value={draft} onChange={(e) => { setDraft(e.target.value); setShow(true); setAt(-1) }} onFocus={() => setShow(true)} onKeyDown={key}
          role="combobox" aria-expanded={show && !!draft.trim()} aria-controls="search-list" aria-autocomplete="list" aria-label={t('Search tasks')} placeholder={t('Search')}
          className="float h-9 w-44 rounded-xl border bg-card pr-8 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/10 sm:w-56" />
        {draft && <button onClick={() => { setDraft(''); inputRef.current?.focus() }} aria-label={t('Clear search')} className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-hover"><X className="size-3.5" /></button>}
        {show && draft.trim() && (
          <div id="search-list" role="listbox" className="float absolute top-11 left-0 z-40 w-[min(26rem,calc(100vw-2rem))] animate-in overflow-hidden rounded-xl border bg-popover p-1 duration-150 fade-in slide-in-from-top-1 sm:right-0 sm:left-auto">
            {rows.map((x, i) => (
              <button key={x.id} role="option" aria-selected={at === i} onMouseEnter={() => setAt(i)} onClick={() => pick(x)}
                className={cn('grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-3 py-2 text-left text-sm', at === i && 'bg-hover')}>
                <span className="truncate">{x.title}</span><DueStamp task={x} />
                <span className="flex items-center gap-2 text-xs text-muted-foreground"><StatusChip status={x.status} /><span className="truncate">{[x.project, x.env].filter(Boolean).join(' · ')}</span></span>
              </button>
            ))}
            {rows.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">{t('No task matches')}</p>}
            {found.length > 0 && (
              <button role="option" aria-selected={at === last} onMouseEnter={() => setAt(last)} onClick={apply} className={cn('mt-1 w-full rounded-lg border-t px-3 py-2 text-left text-sm', at === last && 'bg-hover')}>
                {t('Show all {n} matches', { n: found.length })}
              </button>
            )}
          </div>
        )}
      </div>
      {applied && (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border bg-card px-3 text-sm">
          <span className="max-w-32 truncate">“{applied}”</span>
          <button onClick={() => setFilter({ q: '' })} aria-label={t('Clear search')} className="grid size-5 place-items-center rounded-md text-muted-foreground hover:bg-hover"><X className="size-3.5" /></button>
        </span>
      )}
    </div>
  )
}
