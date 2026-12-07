import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { searchStatus } from '@/lib/http'
import { cn } from '@/lib/utils'
import { Pane } from './Pane'

const GROUP = ['Informational', 'Success', 'Redirection', 'Client error', 'Server error']
const TONE = ['text-muted-foreground', 'text-[var(--good)]', 'text-q2-dot', 'text-q3-dot', 'text-destructive']

export default function HttpStatus() {
  const [q, setQ] = useState('')
  const list = searchStatus(q)
  return (
    <div className="grid gap-3">
      <Input aria-label="Search status codes" className="h-10 max-w-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="404, timeout, redirect" />
      {list.length === 0 && <p className="text-sm text-muted-foreground">No status code matches "{q}"</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {GROUP.map((g, i) => {
          const items = list.filter((h) => Math.floor(h.code / 100) === i + 1)
          return items.length ? (
            <Pane key={g} title={`${i + 1}xx ${g}`}>
              <ul>{items.map((h) => (
                <li key={h.code} className="flex gap-3 border-b px-3 py-2 text-sm last:border-0">
                  <span className={cn('w-10 shrink-0 font-mono', TONE[i])}>{h.code}</span>
                  <span><span className="font-medium">{h.name}</span><span className="block text-xs text-muted-foreground">{h.note}</span></span>
                </li>))}
              </ul>
            </Pane>
          ) : null
        })}
      </div>
    </div>
  )
}
