import { format, formatDistanceToNow } from 'date-fns'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { parseTimestamp } from '@/lib/devtools'
import { CopyBtn, Pane } from './Pane'

export default function Timestamp() {
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)))
  const ms = parseTimestamp(input)
  const d = ms === null ? null : new Date(ms)
  const rows: [string, string][] = d ? [
    ['Epoch seconds', String(Math.floor(ms! / 1000))],
    ['Epoch milliseconds', String(ms)],
    ['ISO 8601 (UTC)', d.toISOString()],
    ['UTC', d.toUTCString()],
    [`Local (${Intl.DateTimeFormat().resolvedOptions().timeZone})`, format(d, "EEE, MMM d yyyy HH:mm:ss xxx")],
    ['Relative', formatDistanceToNow(d, { addSuffix: true })],
  ] : []
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input aria-label="Timestamp or date" className="h-10 max-w-sm font-mono text-sm" value={input} onChange={(e) => setInput(e.target.value)} placeholder="1700000000 or 2026-12-07T09:00:00Z" spellCheck={false} />
        <Button variant="outline" className="h-10 rounded-xl" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>Now</Button>
        <span className="text-xs text-muted-foreground">Digits are seconds, or milliseconds from 12 digits. Dates are read as written.</span>
      </div>
      <Pane title="Result">
        {d ? (
          <ul>{rows.map(([k, v]) => (
            <li key={k} className="flex items-center gap-3 border-b px-3 py-2 text-sm last:border-0">
              <span className="w-56 shrink-0 text-muted-foreground">{k}</span><span className="min-w-0 flex-1 truncate font-mono text-[13px]">{v}</span><CopyBtn text={v} />
            </li>))}
          </ul>
        ) : <p role="alert" className="p-4 text-sm text-muted-foreground">{input.trim() ? 'Not a date or epoch number' : 'Enter an epoch number or a date'}</p>}
      </Pane>
    </div>
  )
}
