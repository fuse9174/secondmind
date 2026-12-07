import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Copy, Eraser } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { detect, diffRows, formatAs, type DiffRow, type Lang, type Side } from '@/lib/tools'
import { cn } from '@/lib/utils'
import { area, Code, useDebounced } from './tools/shared'
import { Convert } from './tools/Convert'
import { Curl } from './tools/Curl'
import { Encode } from './tools/Encode'
import { Query } from './tools/Query'
import { Regex } from './tools/Regex'

const LANGS: { id: Lang; label: string }[] = [
  { id: 'json', label: 'JSON' }, { id: 'xml', label: 'XML' }, { id: 'html', label: 'HTML' }, { id: 'css', label: 'CSS' }, { id: 'sql', label: 'SQL' },
]
const label = (l: Lang | null) => LANGS.find((x) => x.id === l)?.label ?? 'Plain text'

function Format() {
  const [input, setInput] = useState('')
  const [pick, setPick] = useState<'auto' | Lang>('auto')
  const [minify, setMinify] = useState(false)
  const [sort, setSort] = useState(false)
  const [out, setOut] = useState({ text: '', error: '' })
  const text = useDebounced(input)
  const lang = pick === 'auto' ? detect(text) : pick

  useEffect(() => {
    let live = true
    const run = async () => {
      if (!lang) return { text: '', error: text.trim() ? 'Could not tell what this is. Pick a language above.' : '' }
      try { return { text: await formatAs(lang, text, { minify, sort }), error: '' } } catch (e) { return { text: '', error: e instanceof Error ? e.message : String(e) } }
    }
    run().then((r) => live && setOut(r))
    return () => { live = false }
  }, [text, lang, minify, sort])

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Select value={pick} onValueChange={(v) => setPick(v as 'auto' | Lang)}>
          <SelectTrigger className="h-9 w-48" aria-label="Language"><SelectValue>{pick === 'auto' ? `Auto · ${label(lang)}` : label(pick)}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto detect</SelectItem>
            {LANGS.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {lang !== 'sql' && lang && <Label className="gap-2"><Checkbox checked={minify} onCheckedChange={(c) => setMinify(!!c)} />Minify</Label>}
        {lang === 'json' && <Label className="gap-2"><Checkbox checked={sort} onCheckedChange={(c) => setSort(!!c)} />Sort keys</Label>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <div className="flex h-7 items-center justify-between">
            <Label htmlFor="fmt-in">Input</Label>
            <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!input} onClick={() => setInput('')}><Eraser /> Clear</Button>
          </div>
          <Textarea id="fmt-in" className={area} spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON, XML, HTML, CSS or SQL" />
        </div>
        <div className="grid gap-1.5">
          <div className="flex h-7 items-center justify-between">
            <Label>Output</Label>
            <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!out.text} onClick={() => navigator.clipboard.writeText(out.text)}><Copy /> Copy</Button>
          </div>
          <pre id="fmt-out" aria-label="Formatted output" className={cn(area, 'overflow-auto rounded-xl border border-input p-3 shadow-xs')}><Code text={out.text} lang={lang} /></pre>
        </div>
      </div>
      {out.error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{out.error}</p>}
    </div>
  )
}

function Cell({ side, kind, lang }: { side: Side; kind: 'del' | 'add'; lang: Lang | null }) {
  if (!side) return <div className="bg-secondary/40" />
  const tone = side.changed ? (kind === 'del' ? 'bg-destructive/10' : 'bg-[var(--hatch-green)]/15') : ''
  const mark = kind === 'del' ? 'bg-destructive/25' : 'bg-[var(--hatch-green)]/35'
  return (
    <div className={cn('flex min-w-0', tone)}>
      <span className="w-10 shrink-0 select-none pr-2 text-right text-muted-foreground">{side.n}</span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
        {side.parts.map((p, i) => <span key={i} className={cn(p.changed && side.parts.length > 1 && mark)}><Code text={p.text} lang={lang} /></span>)}
      </span>
    </div>
  )
}

function Compare() {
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" className="h-9 rounded-xl" onClick={() => { setA(b); setB(a) }}><ArrowLeftRight /> Swap</Button>
        <Label className="gap-2"><Checkbox checked={ws} onCheckedChange={(c) => setWs(!!c)} />Ignore whitespace</Label>
        <Label className="gap-2"><Checkbox checked={first} onCheckedChange={(c) => setFirst(!!c)} />Format first</Label>
        {first && lang && <span className="text-xs text-muted-foreground">Both sides are {label(lang)}</span>}
        {d && <span className="ml-auto font-mono text-sm" data-testid="summary"><span className="text-[var(--hatch-green)]">+{d.added}</span> <span className="text-destructive">−{d.removed}</span></span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {([['A', a, setA, la], ['B', b, setB, lb]] as const).map(([k, v, set, l]) => (
          <div key={k} className="grid gap-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor={`cmp-${k}`}>Text {k}</Label>
              {v.trim() && <span className="text-xs text-muted-foreground">{label(l)}</span>}
            </div>
            <Textarea id={`cmp-${k}`} className={cn(area, 'h-48')} spellCheck={false} value={v} onChange={(e) => set(e.target.value)} />
          </div>
        ))}
      </div>
      {prepared.error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{prepared.error}</p>}
      {d && (
        <div className="float max-h-[48vh] overflow-auto rounded-2xl border border-section bg-card font-mono text-xs leading-5" data-testid="diff">
          {d.added + d.removed === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Both texts are the same</p> : view.map((v, i) =>
            'row' in v ? (
              <div key={i} className="grid grid-cols-2 divide-x"><Cell side={v.row.l} kind="del" lang={lang ?? la} /><Cell side={v.row.r} kind="add" lang={lang ?? lb} /></div>
            ) : (
              <button key={i} onClick={() => setOpen(new Set(open).add(v.from))} className="w-full bg-secondary/60 py-1 text-center text-muted-foreground hover:bg-hover">
                {v.skip} unchanged lines
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

const TABS = [['format', 'Format'], ['compare', 'Compare'], ['convert', 'Convert'], ['query', 'JSON path'], ['encode', 'Encode'], ['regex', 'Regex'], ['curl', 'cURL']] as const

export default function Tools() {
  const [tab, setTab] = useState('format')
  return (
    <section className="grid gap-4">
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 overflow-x-auto">
        <TabsList>{TABS.map(([id, label]) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}</TabsList>
      </Tabs>
      {tab === 'format' && <Format />}
      {tab === 'compare' && <Compare />}
      {tab === 'convert' && <Convert />}
      {tab === 'query' && <Query />}
      {tab === 'encode' && <Encode />}
      {tab === 'regex' && <Regex />}
      {tab === 'curl' && <Curl />}
    </section>
  )
}
