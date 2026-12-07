import { useMemo, useState } from 'react'
import { curlToFetch } from '@/lib/devtools'
import { ErrorBox, useDebounced } from './shared'
import { InPane, OutPane, Split } from './Pane'

const EXAMPLE = "curl -X POST https://api.example.com/items \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -d '{\"name\":\"invoice\"}'"

export default function Curl() {
  const [input, setInput] = useState('')
  const d = useDebounced(input)
  const r = useMemo(() => {
    if (!d.trim()) return { text: '', error: '' }
    try { return { text: curlToFetch(d), error: '' } } catch (e) { return { text: '', error: e instanceof Error ? e.message : String(e) } }
  }, [d])
  return (
    <div className="grid gap-3">
      <Split>
        <InPane title="cURL command" label="cURL command" value={input} onChange={setInput} example={EXAMPLE} placeholder="curl https://…" />
        <OutPane title="fetch" label="fetch code" text={r.text} lang="js" />
      </Split>
      <ErrorBox text={r.error} />
    </div>
  )
}
