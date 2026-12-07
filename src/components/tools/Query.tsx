import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { jsonPath } from '@/lib/devtools'
import { ErrorBox, useDebounced } from './shared'
import { Controls, InPane, OutPane, Split } from './Pane'

const EXAMPLE = '{"store":{"book":[{"id":1,"title":"Dune","price":9.5},{"id":2,"title":"Emma","price":7}],"owner":{"id":9}}}'

export default function Query() {
  const [json, setJson] = useState('')
  const [path, setPath] = useState('$..id')
  const dj = useDebounced(json), dp = useDebounced(path)
  const r = useMemo(() => {
    if (!dj.trim()) return { text: '', count: 0, error: '' }
    try {
      const hits = jsonPath(JSON.parse(dj), dp)
      const single = hits.length === 1 && !/\*|\.\./.test(dp)
      return { text: JSON.stringify(single ? hits[0] : hits, null, 2), count: hits.length, error: '' }
    } catch (e) { return { text: '', count: 0, error: e instanceof Error ? e.message : String(e) } }
  }, [dj, dp])
  return (
    <div className="grid gap-3">
      <Controls>
        <Label htmlFor="jp" className="shrink-0">Path</Label>
        <Input id="jp" className="h-9 max-w-md font-mono text-xs" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} placeholder="$.store.book[*].title" />
        {dj.trim() && !r.error && <span className="font-mono text-sm text-muted-foreground">{r.count} {r.count === 1 ? 'match' : 'matches'}</span>}
      </Controls>
      <Split>
        <InPane title="JSON" label="JSON" value={json} onChange={setJson} example={EXAMPLE} placeholder="Paste JSON" />
        <OutPane title="Result" label="Query result" text={r.text} lang="json" />
      </Split>
      <ErrorBox text={r.error} />
    </div>
  )
}
