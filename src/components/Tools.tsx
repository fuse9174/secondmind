import { useMemo, useState } from 'react'
import { ArrowLeftRight, Copy, Eraser } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { diffRows, formatAs, type DiffRow, type Lang, type Part, type Side } from '@/lib/tools'
import { cn } from '@/lib/utils'

const LANGS: { id: Lang; label: string }[] = [
  { id: 'json', label: 'JSON' }, { id: 'xml', label: 'XML' }, { id: 'html', label: 'HTML' }, { id: 'css', label: 'CSS' }, { id: 'sql', label: 'SQL' },
]
const area = 'h-[52vh] resize-none rounded-xl bg-card-raised font-mono text-xs leading-5 whitespace-pre'

function LangSelect({ value, onChange, none }: { value: string; onChange: (v: string) => void; none?: boolean }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-32" aria-label="Language"><SelectValue /></SelectTrigger>
      <SelectContent>
        {none && <SelectItem value="none">None</SelectItem>}
        {LANGS.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function Format() {
  const [lang, setLang] = useState<Lang>('json')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const run = async (o: { minify?: boolean; sort?: boolean } = {}) => {
    try { setOutput(await formatAs(lang, input, o)); setError('') } catch (e) { setOutput(''); setError(e instanceof Error ? e.message : String(e)) }
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <LangSelect value={lang} onChange={(v) => setLang(v as Lang)} />
        <Button className="h-9 rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => run()}>Format</Button>
        {lang !== 'sql' && <Button variant="outline" className="h-9 rounded-xl" onClick={() => run({ minify: true })}>Minify</Button>}
        {lang === 'json' && <Button variant="outline" className="h-9 rounded-xl" onClick={() => run({ sort: true })}>Sort keys</Button>}
        <Button variant="ghost" className="h-9 rounded-xl" onClick={() => { setInput(''); setOutput(''); setError('') }}><Eraser /> Clear</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="fmt-in">Input</Label>
          <Textarea id="fmt-in" className={area} spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste text here" />
        </div>
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="fmt-out">Output</Label>
            <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!output} onClick={() => navigator.clipboard.writeText(output)}><Copy /> Copy</Button>
          </div>
          <Textarea id="fmt-out" className={area} spellCheck={false} readOnly value={output} />
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{error}</p>}
    </div>
  )
}

function Cell({ side, kind }: { side: Side; kind: 'del' | 'add' }) {
  if (!side) return <div className="bg-secondary/40" />
  const tone = side.changed ? (kind === 'del' ? 'bg-destructive/10' : 'bg-[var(--hatch-green)]/15') : ''
  const mark = kind === 'del' ? 'bg-destructive/25' : 'bg-[var(--hatch-green)]/35'
  return (
    <div className={cn('flex min-w-0', tone)}>
      <span className="w-10 shrink-0 select-none pr-2 text-right text-muted-foreground">{side.n}</span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
        {side.parts.map((p: Part, i) => <span key={i} className={cn(p.changed && side.parts.length > 1 && mark)}>{p.text}</span>)}
      </span>
    </div>
  )
}

function Compare() {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [fmt, setFmt] = useState('none')
  const [ws, setWs] = useState(false)
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [prepared, setPrepared] = useState<{ a: string; b: string } | null>(null)
  const [error, setError] = useState('')

  const compare = async () => {
    try {
      const f = (v: string) => (fmt === 'none' ? v : formatAs(fmt as Lang, v))
      setPrepared({ a: await f(a), b: await f(b) }); setError(''); setOpen(new Set())
    } catch (e) { setPrepared(null); setError(`Could not format: ${e instanceof Error ? e.message : e}`) }
  }
  const d = useMemo(() => (prepared ? diffRows(prepared.a, prepared.b, ws) : null), [prepared, ws])

  // long runs of unchanged lines collapse to one clickable row
  const view = useMemo(() => {
    if (!d) return []
    const out: ({ row: DiffRow } | { skip: number; from: number; to: number })[] = []
    let i = 0
    while (i < d.rows.length) {
      if (d.rows[i].l?.changed || d.rows[i].r?.changed) { out.push({ row: d.rows[i] }); i++; continue }
      let j = i
      while (j < d.rows.length && !(d.rows[j].l?.changed || d.rows[j].r?.changed)) j++
      const keepHead = i === 0 ? 0 : 3, keepTail = j === d.rows.length ? 0 : 3
      if (j - i > keepHead + keepTail + 2 && !open.has(i)) {
        d.rows.slice(i, i + keepHead).forEach((row) => out.push({ row }))
        out.push({ skip: j - i - keepHead - keepTail, from: i, to: j })
        d.rows.slice(j - keepTail, j).forEach((row) => out.push({ row }))
      } else d.rows.slice(i, j).forEach((row) => out.push({ row }))
      i = j
    }
    return out
  }, [d, open])

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="h-9 rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={compare}>Compare</Button>
        <Button variant="outline" className="h-9 rounded-xl" onClick={() => { setA(b); setB(a); setPrepared(null) }}><ArrowLeftRight /> Swap</Button>
        <span className="text-sm text-muted-foreground">Format both as</span>
        <LangSelect none value={fmt} onChange={setFmt} />
        <Label className="gap-2"><Checkbox checked={ws} onCheckedChange={(c) => setWs(!!c)} />Ignore whitespace</Label>
        {d && <span className="ml-auto font-mono text-sm"><span className="text-[var(--hatch-green)]">+{d.added}</span> <span className="text-destructive">−{d.removed}</span></span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {([['A', a, setA], ['B', b, setB]] as const).map(([k, v, set]) => (
          <div key={k} className="grid gap-1.5">
            <Label htmlFor={`cmp-${k}`}>Text {k}</Label>
            <Textarea id={`cmp-${k}`} className={cn(area, 'h-48')} spellCheck={false} value={v} onChange={(e) => set(e.target.value)} />
          </div>
        ))}
      </div>
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{error}</p>}
      {d && (
        <div className="float max-h-[48vh] overflow-auto rounded-2xl border bg-card font-mono text-xs leading-5" data-testid="diff">
          {d.added + d.removed === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Both texts are the same</p> : view.map((v, i) =>
            'row' in v ? (
              <div key={i} className="grid grid-cols-2 divide-x"><Cell side={v.row.l} kind="del" /><Cell side={v.row.r} kind="add" /></div>
            ) : (
              <button key={i} onClick={() => setOpen(new Set(open).add(v.from))} className="w-full bg-secondary/60 py-1 text-center text-muted-foreground hover:bg-secondary">
                {v.skip} unchanged lines
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

export default function Tools() {
  const [tab, setTab] = useState('format')
  return (
    <section className="grid gap-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="format">Format</TabsTrigger><TabsTrigger value="compare">Compare</TabsTrigger></TabsList>
      </Tabs>
      {tab === 'format' ? <Format /> : <Compare />}
    </section>
  )
}
