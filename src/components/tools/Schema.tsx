import { useMemo, useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { jsonToSchema, jsonToTs } from '@/lib/devtools'
import { ErrorBox, useDebounced } from './shared'
import { Controls, InPane, OutPane, Split } from './Pane'

const EXAMPLE = '{"id":42,"title":"Add invoice export","done":false,"due":null,"assignees":[{"name":"Ana","email":"ana@example.com"},{"name":"Bo"}],"tags":["api","csv"]}'

export default function Schema() {
  const [kind, setKind] = useState<'ts' | 'schema'>('ts')
  const [input, setInput] = useState('')
  const d = useDebounced(input)
  const r = useMemo(() => {
    if (!d.trim()) return { text: '', error: '' }
    try {
      const v = JSON.parse(d)
      return { text: kind === 'ts' ? jsonToTs(v) : JSON.stringify(jsonToSchema(v), null, 2), error: '' }
    } catch (e) { return { text: '', error: e instanceof Error ? e.message : String(e) } }
  }, [d, kind])
  return (
    <div className="grid gap-3">
      <Controls>
        <Tabs value={kind} onValueChange={(v) => setKind(v as 'ts' | 'schema')}><TabsList><TabsTrigger value="ts">TypeScript</TabsTrigger><TabsTrigger value="schema">JSON Schema</TabsTrigger></TabsList></Tabs>
        <span className="text-xs text-muted-foreground">Keys missing from some array items become optional</span>
      </Controls>
      <Split>
        <InPane title="Sample JSON" label="Sample JSON" value={input} onChange={setInput} example={EXAMPLE} placeholder="Paste a sample response" />
        <OutPane label="Generated types" text={r.text} lang={kind === 'schema' ? 'json' : 'js'} />
      </Split>
      <ErrorBox text={r.error} />
    </div>
  )
}
