import { useEffect, useState } from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { convert, detectFormat, type Fmt } from '@/lib/convert'
import { area, Code, ErrorBox, outClass, useDebounced } from './shared'

const FMTS: Fmt[] = ['json', 'yaml', 'xml']
const NAME = { json: 'JSON', yaml: 'YAML', xml: 'XML' }
const OPPOSITE: Record<Fmt, Fmt> = { json: 'yaml', yaml: 'json', xml: 'json' }

export function Convert() {
  const [input, setInput] = useState('')
  const [from, setFrom] = useState<'auto' | Fmt>('auto')
  const [to, setTo] = useState<'auto' | Fmt>('auto')
  const [out, setOut] = useState({ text: '', error: '' })
  const text = useDebounced(input)
  const src = from === 'auto' ? detectFormat(text) : from
  const dst = to === 'auto' ? (src ? OPPOSITE[src] : null) : to

  useEffect(() => {
    let live = true
    const run = async () => {
      if (!text.trim()) return { text: '', error: '' }
      if (!src || !dst) return { text: '', error: 'Could not tell what this is. Pick the source format.' }
      try { return { text: await convert(text, src, dst), error: '' } } catch (e) { return { text: '', error: e instanceof Error ? e.message : String(e) } }
    }
    run().then((r) => live && setOut(r))
    return () => { live = false }
  }, [text, src, dst])

  const pick = (label: string, v: string, set: (v: never) => void, auto: string) => (
    <Select value={v} onValueChange={set as (v: string) => void}>
      <SelectTrigger className="h-9 w-44" aria-label={label}><SelectValue>{v === 'auto' ? `Auto · ${auto}` : NAME[v as Fmt]}</SelectValue></SelectTrigger>
      <SelectContent><SelectItem value="auto">Auto</SelectItem>{FMTS.map((f) => <SelectItem key={f} value={f}>{NAME[f]}</SelectItem>)}</SelectContent>
    </Select>
  )
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {pick('From', from, setFrom, src ? NAME[src] : 'unknown')}
        <span className="text-sm text-muted-foreground">to</span>
        {pick('To', to, setTo, dst ? NAME[dst] : 'unknown')}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="cv-in" className="h-7">Input</Label>
          <Textarea id="cv-in" className={area} spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON, YAML or XML" />
        </div>
        <div className="grid gap-1.5">
          <div className="flex h-7 items-center justify-between">
            <Label>Output</Label>
            <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!out.text} onClick={() => navigator.clipboard.writeText(out.text)}><Copy /> Copy</Button>
          </div>
          <pre aria-label="Converted output" className={outClass}><Code text={out.text} lang={dst} /></pre>
        </div>
      </div>
      <ErrorBox text={out.error} />
    </div>
  )
}
