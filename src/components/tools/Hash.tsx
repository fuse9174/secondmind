import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { hashHex, type HashAlgo } from '@/lib/devtools'
import { ErrorBox, useDebounced } from './shared'
import { Controls, InPane, OutPane, Split } from './Pane'

const ALGOS: HashAlgo[] = ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512']

export default function Hash() {
  const [input, setInput] = useState('')
  const [algo, setAlgo] = useState<HashAlgo>('SHA-256')
  const [key, setKey] = useState('')
  const [out, setOut] = useState({ text: '', error: '' })
  const text = useDebounced(input), k = useDebounced(key)
  useEffect(() => {
    let live = true
    if (!text) { setOut({ text: '', error: '' }); return }
    hashHex(algo, text, k).then((t) => live && setOut({ text: t, error: '' })).catch((e) => live && setOut({ text: '', error: String(e) }))
    return () => { live = false }
  }, [text, algo, k])
  return (
    <div className="grid gap-3">
      <Controls>
        <Select value={algo} onValueChange={(v) => setAlgo(v as HashAlgo)}><SelectTrigger className="h-9 w-40" aria-label="Algorithm"><SelectValue /></SelectTrigger><SelectContent>{ALGOS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select>
        <Label htmlFor="hmac" className="shrink-0">HMAC key</Label>
        <Input id="hmac" className="h-9 max-w-xs font-mono text-xs" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Optional" spellCheck={false} />
      </Controls>
      <Split>
        <InPane label="Input" value={input} onChange={setInput} example="The quick brown fox jumps over the lazy dog" placeholder="Text to hash" />
        <OutPane title={k ? `HMAC ${algo}` : algo} label="Digest" text={out.text} empty="The hex digest appears here" />
      </Split>
      <ErrorBox text={out.error} />
    </div>
  )
}
