import { useMemo, useRef, useState } from 'react'
import { linkQuery } from '@/lib/links'
import { score } from '@/lib/commands'
import { useT } from '@/lib/i18n'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Textarea } from '@/components/ui/textarea'

const MAX = 6

/** The notes box: typing `[[` offers matching tasks (and a new one) and writes `[[Title]]`. */
export function NotesField({ value, onChange, tasks, selfId, onCreate }: { value: string; onChange: (v: string) => void; tasks: Task[]; selfId: string; onCreate: (title: string) => void }) {
  const t = useT()
  const ref = useRef<HTMLTextAreaElement>(null)
  const [caret, setCaret] = useState(0)
  const [pos, setPos] = useState(0)
  const [closed, setClosed] = useState(false)
  const q = closed ? null : linkQuery(value, caret)
  const found = useMemo(() => q
    ? tasks.filter((x) => x.id !== selfId).map((x) => ({ x, s: score(q.query, x.title) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, MAX).map((r) => r.x)
    : [], [q?.query, tasks, selfId]) // eslint-disable-line react-hooks/exhaustive-deps
  const exact = q && tasks.some((x) => x.title.toLowerCase() === q.query.trim().toLowerCase())
  const items = q ? [...found.map((x) => ({ key: x.id, label: x.title, title: x.title, create: false })), ...(q.query.trim() && !exact ? [{ key: 'new', label: t('Create "{title}" as a new task', { title: q.query.trim() }), title: q.query.trim(), create: true }] : [])] : []
  const pick = (i: number) => {
    const it = items[i]
    if (!it || !q) return
    if (it.create) onCreate(it.title)
    const next = value.slice(0, q.from) + `[[${it.title}]]` + value.slice(caret), at = q.from + it.title.length + 4
    onChange(next); setCaret(at); setPos(0)
    requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(at, at) })
  }
  return (
    <div className="relative">
      <Textarea ref={ref} aria-label="Notes" placeholder={t('Add notes, type [[ to link a task')} rows={2} value={value}
        onChange={(e) => { onChange(e.target.value); setCaret(e.target.selectionStart); setClosed(false); setPos(0) }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          if (!items.length) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setPos((p) => (p + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length) }
          else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); pick(pos) }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setClosed(true) }
        }}
        className="min-h-0 resize-none rounded-none border-0 bg-transparent px-0 py-1 shadow-none focus-visible:ring-0" />
      {items.length > 0 && (
        <ul role="listbox" aria-label={t('Link a task')} className="absolute inset-x-0 top-full z-20 mt-1 grid max-h-56 gap-0.5 overflow-y-auto rounded-xl border bg-popover p-1 text-sm shadow-float">
          {items.map((it, i) => (
            <li key={it.key} role="option" aria-selected={i === pos}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => { e.preventDefault(); pick(i) }} onMouseEnter={() => setPos(i)}
                className={cn('block w-full truncate rounded-lg px-2.5 py-1.5 text-left', i === pos && 'bg-hover', it.create && 'text-muted-foreground')}>{it.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
