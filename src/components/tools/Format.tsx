import { useEffect, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { detect, formatAs, type Lang } from '@/lib/tools'
import { ErrorBox, useDebounced } from './shared'
import { Controls, InPane, OutPane, Split } from './Pane'

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'json', label: 'JSON' }, { id: 'xml', label: 'XML' }, { id: 'html', label: 'HTML' }, { id: 'css', label: 'CSS' }, { id: 'sql', label: 'SQL' },
]
export const langLabel = (l: Lang | null) => LANGS.find((x) => x.id === l)?.label ?? 'Plain text'
const EXAMPLE = '{"project":"Billing","tasks":[{"id":1,"title":"Add invoice export","tags":["api","csv"],"done":false},{"id":2,"title":"Fix rounding","done":true}]}'

export default function Format() {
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
      <Controls>
        <Select value={pick} onValueChange={(v) => setPick(v as 'auto' | Lang)}>
          <SelectTrigger className="h-9 w-48" aria-label="Language"><SelectValue>{pick === 'auto' ? `Auto · ${langLabel(lang)}` : langLabel(pick)}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto detect</SelectItem>
            {LANGS.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {lang !== 'sql' && lang && <Label className="gap-2"><Checkbox checked={minify} onCheckedChange={(c) => setMinify(!!c)} />Minify</Label>}
        {lang === 'json' && <Label className="gap-2"><Checkbox checked={sort} onCheckedChange={(c) => setSort(!!c)} />Sort keys</Label>}
      </Controls>
      <Split>
        <InPane label="Input" value={input} onChange={setInput} example={EXAMPLE} placeholder="Paste JSON, XML, HTML, CSS or SQL" />
        <OutPane label="Formatted output" text={out.text} lang={lang} />
      </Split>
      <ErrorBox text={out.error} />
    </div>
  )
}
