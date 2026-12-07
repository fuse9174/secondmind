import { useMemo, useState } from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { curlToFetch } from '@/lib/devtools'
import { area, Code, ErrorBox, outClass, useDebounced } from './shared'

export function Curl() {
  const [input, setInput] = useState('')
  const d = useDebounced(input)
  const r = useMemo(() => {
    if (!d.trim()) return { text: '', error: '' }
    try { return { text: curlToFetch(d), error: '' } } catch (e) { return { text: '', error: e instanceof Error ? e.message : String(e) } }
  }, [d])
  return (
    <div className="grid gap-3">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="cu-in" className="h-7">cURL command</Label>
          <Textarea id="cu-in" className={area} spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} placeholder={"curl -X POST https://api.example.com/items \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"name\":\"x\"}'"} />
        </div>
        <div className="grid gap-1.5">
          <div className="flex h-7 items-center justify-between">
            <Label>fetch</Label>
            <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!r.text} onClick={() => navigator.clipboard.writeText(r.text)}><Copy /> Copy</Button>
          </div>
          <pre aria-label="fetch code" className={outClass}><Code text={r.text} lang="js" /></pre>
        </div>
      </div>
      <ErrorBox text={r.error} />
    </div>
  )
}
