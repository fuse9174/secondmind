import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { CopyBtn, Pane, PaneBtn } from './Pane'

const EXAMPLE = 'https://api.example.com:8443/v2/orders?status=open&limit=20&q=late%20invoices#results'

export default function UrlParse() {
  const [input, setInput] = useState(EXAMPLE)
  const u = useMemo(() => { try { return new URL(input) } catch { return null } }, [input])
  const params = u ? [...u.searchParams] : []
  const setParams = (next: [string, string][]) => { if (!u) return; const n = new URL(u); n.search = new URLSearchParams(next).toString(); setInput(n.toString()) }
  const parts: [string, string][] = u ? [['Protocol', u.protocol], ['Host', u.hostname], ['Port', u.port || '(default)'], ['Path', u.pathname], ['Query', u.search || '(none)'], ['Hash', u.hash || '(none)']] : []
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <Input aria-label="URL" className="h-10 font-mono text-[13px]" value={input} onChange={(e) => setInput(e.target.value)} placeholder="https://example.com/path?x=1" spellCheck={false} />
        <CopyBtn text={input} />
      </div>
      {!u && input.trim() && <p role="alert" className="text-sm text-destructive">Not a full URL. Start with https:// or another scheme.</p>}
      {u && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Pane title="Parts"><dl>{parts.map(([k, v]) => <div key={k} className="flex gap-3 border-b px-3 py-2 text-sm last:border-0"><dt className="w-24 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 truncate font-mono text-[13px]">{v}</dd></div>)}</dl></Pane>
          <Pane title={`Query parameters (${params.length})`} actions={<PaneBtn icon={Plus} label="Add" onClick={() => setParams([...params, ['', '']])} />}>
            <ul>
              {params.map(([k, v], i) => (
                <li key={i} className="flex items-center gap-2 border-b p-2 last:border-0">
                  <Input aria-label={`Name ${i + 1}`} className="h-8 font-mono text-xs" value={k} onChange={(e) => setParams(params.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} />
                  <Input aria-label={`Value ${i + 1}`} className="h-8 font-mono text-xs" value={v} onChange={(e) => setParams(params.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} />
                  <button aria-label={`Remove ${k || 'parameter'}`} onClick={() => setParams(params.filter((_, j) => j !== i))} className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-hover"><X className="size-4" /></button>
                </li>
              ))}
              {params.length === 0 && <li className="p-3 text-sm text-muted-foreground">No query parameters</li>}
            </ul>
          </Pane>
        </div>
      )}
    </div>
  )
}
