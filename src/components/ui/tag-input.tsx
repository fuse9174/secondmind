import { X } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Tags as removable chips; Enter or comma adds, Backspace on an empty box removes the last. */
export function TagInput({ value, onChange, suggestions = [], label, placeholder, className }: { value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; label: string; placeholder?: string; className?: string }) {
  const [q, setQ] = useState('')
  const add = (raw: string) => { const g = raw.trim().replace(/^#/, ''); if (g && !value.includes(g)) onChange([...value, g]); setQ('') }
  const hits = q ? suggestions.filter((g) => !value.includes(g) && g.toLowerCase().includes(q.toLowerCase().replace(/^#/, ''))).slice(0, 5) : []
  return (
    <div className={cn('grid gap-1', className)}>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-card-raised px-2 py-1.5 shadow-xs focus-within:border-foreground/40 focus-within:ring-2 focus-within:ring-foreground/10">
        {value.map((g) => (
          <span key={g} className="inline-flex h-6 items-center gap-1 rounded-md bg-secondary pr-1 pl-2 text-xs">
            #{g}
            <button type="button" aria-label={`Remove ${g}`} onClick={() => onChange(value.filter((x) => x !== g))} className="grid size-4 place-items-center rounded hover:bg-hover"><X className="size-3" /></button>
          </span>
        ))}
        <input aria-label={label} value={q} placeholder={value.length ? '' : placeholder} className="h-6 min-w-24 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
          onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value.slice(0, -1)) : setQ(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); e.stopPropagation(); add(q) } else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1)) }}
          onBlur={() => q.trim() && add(q)} />
      </div>
      {hits.length > 0 && <div className="flex flex-wrap gap-1">{hits.map((g) => <button key={g} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(g)} className="rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-hover">#{g}</button>)}</div>}
    </div>
  )
}
