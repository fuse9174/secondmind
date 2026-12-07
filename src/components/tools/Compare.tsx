import { ArrowLeftRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { detect, diffRows, formatAs, type DiffRow, type Lang, type Side } from '@/lib/tools'
import { cn, transition } from '@/lib/utils'
import { Code, ErrorBox, useDebounced } from './shared'
import { Controls, InPane, PaneBtn, Split } from './Pane'
import { langLabel as label } from './Format'

function Cell({ side, kind, lang }: { side: Side; kind: 'del' | 'add'; lang: Lang | null }) {
  if (!side) return <div className="bg-secondary/40" />
  const tone = side.changed ? (kind === 'del' ? 'bg-destructive/10' : 'bg-[var(--good)]/15') : ''
  const mark = kind === 'del' ? 'bg-destructive/25' : 'bg-[var(--good)]/35'
  return (
    <div className={cn('flex min-w-0', tone)}>
      <span className="w-10 shrink-0 select-none pr-2 text-right text-muted-foreground">{side.n}</span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
        {side.parts.map((p, i) => <span key={i} className={cn(p.changed && side.parts.length > 1 && mark)}><Code text={p.text} lang={lang} /></span>)}
      </span>
    </div>
  )
}

export default function Compare() {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [ws, setWs] = useState(false)
  const [first, setFirst] = useState(true)
  const [open, setOpen] = useState<Set<number>>(new Set())
  const da = useDebounced(a), db = useDebounced(b)
  const la = detect(da), lb = detect(db)
  const lang = la && la === lb ? la : null // formatting only makes sense when both sides are the same kind
  const [prepared, setPrepared] = useState({ a: '', b: '', error: '' })

  useEffect(() => {
    let live = true
    const run = async () => {
      if (!first || !lang) return { a: da, b: db, error: '' }
      try { return { a: await formatAs(lang, da), b: await formatAs(lang, db), error: '' } } catch (e) { return { a: da, b: db, error: `Showing unformatted text: ${e instanceof Error ? e.message : e}` } }
    }
    run().then((r) => { if (live) { setPrepared(r); setOpen(new Set()) } })
    return () => { live = false }
  }, [da, db, first, lang])

  const d = useMemo(() => (prepared.a || prepared.b ? diffRows(prepared.a, prepared.b, ws) : null), [prepared, ws])
  const view = useMemo(() => {
    if (!d) return []
    const out: ({ row: DiffRow } | { skip: number; from: number })[] = []
    const changed = (r: DiffRow) => r.l?.changed || r.r?.changed
    let i = 0
    while (i < d.rows.length) {
      if (changed(d.rows[i])) { out.push({ row: d.rows[i] }); i++; continue }
      let j = i
      while (j < d.rows.length && !changed(d.rows[j])) j++
      const head = i === 0 ? 0 : 3, tail = j === d.rows.length ? 0 : 3
      if (j - i > head + tail + 2 && !open.has(i)) {
        d.rows.slice(i, i + head).forEach((row) => out.push({ row }))
        out.push({ skip: j - i - head - tail, from: i })
        d.rows.slice(j - tail, j).forEach((row) => out.push({ row }))
      } else d.rows.slice(i, j).forEach((row) => out.push({ row }))
      i = j
    }
    return out
  }, [d, open])

  return (
    <div className="grid gap-3">
      <Controls>
        <PaneBtn icon={ArrowLeftRight} label="Swap" onClick={() => { setA(b); setB(a) }} />
        <Label className="gap-2"><Checkbox checked={ws} onCheckedChange={(c) => setWs(!!c)} />Ignore whitespace</Label>
        <Label className="gap-2"><Checkbox checked={first} onCheckedChange={(c) => setFirst(!!c)} />Format first</Label>
        {first && lang && <span className="text-xs text-muted-foreground">Both sides are {label(lang)}</span>}
        {d && <span className="ml-auto font-mono text-sm" data-testid="summary"><span className="text-[var(--good)]">+{d.added}</span> <span className="text-destructive">−{d.removed}</span></span>}
      </Controls>
      <Split>
        {([['A', a, setA, la, 'Original'], ['B', b, setB, lb, 'Changed']] as const).map(([k, v, set, l, t]) => (
          <InPane key={k} title={`${t}${v.trim() ? ' · ' + label(l) : ''}`} label={`Text ${k}`} value={v} onChange={set} className="[&_textarea]:min-h-48"
            example={k === 'A' ? '{"id":1,"name":"Ana","role":"analyst"}' : '{"id":1,"name":"Ana","role":"lead","team":"core"}'} />
        ))}
      </Split>
      <ErrorBox text={prepared.error} />
      {d && (
        <div className="float max-h-[48vh] overflow-auto rounded-2xl border border-section bg-card font-mono text-xs leading-5" data-testid="diff">
          {d.added + d.removed === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Both texts are the same</p> : view.map((v, i) =>
            'row' in v ? (
              <div key={i} className="grid grid-cols-2 divide-x"><Cell side={v.row.l} kind="del" lang={lang ?? la} /><Cell side={v.row.r} kind="add" lang={lang ?? lb} /></div>
            ) : (
              <button key={i} onClick={() => transition(() => setOpen(new Set(open).add(v.from)))} className="w-full bg-secondary/60 py-1 text-center text-muted-foreground hover:bg-hover">
                {v.skip} unchanged lines
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

