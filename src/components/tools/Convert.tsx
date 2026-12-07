import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { convert, detectFormat, type Fmt } from '@/lib/convert'
import { ErrorBox, useDebounced } from './shared'
import { Controls, InPane, OutPane, Split } from './Pane'

const FMTS: Fmt[] = ['json', 'yaml', 'xml', 'csv']
const NAME = { json: 'JSON', yaml: 'YAML', xml: 'XML', csv: 'CSV' }
const OPPOSITE: Record<Fmt, Fmt> = { json: 'yaml', yaml: 'json', xml: 'json', csv: 'json' }
const EXAMPLE = 'name,role,team\nAna,analyst,core\n"Bo, Jr",developer,platform'

export default function Convert() {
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
      <Controls>
        {pick('From', from, setFrom, src ? NAME[src] : 'unknown')}
        <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        {pick('To', to, setTo, dst ? NAME[dst] : 'unknown')}
      </Controls>
      <Split>
        <InPane label="Input" value={input} onChange={(v) => { setInput(v); if (v === EXAMPLE) setFrom('csv') }} example={EXAMPLE} placeholder="Paste JSON, YAML, XML or CSV" />
        <OutPane label="Converted output" text={out.text} lang={dst === 'csv' ? null : dst} />
      </Split>
      <ErrorBox text={out.error} />
    </div>
  )
}
