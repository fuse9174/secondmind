import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { jsonPath } from '@/lib/devtools'
import { area, Code, ErrorBox, outClass, useDebounced } from './shared'

export function Query() {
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
      <div className="flex items-center gap-3">
        <Label htmlFor="jp" className="shrink-0">Path</Label>
        <Input id="jp" className="h-9 max-w-md font-mono text-xs" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} placeholder="$.store.book[*].title" />
        {dj.trim() && !r.error && <span className="font-mono text-sm text-muted-foreground">{r.count} {r.count === 1 ? 'match' : 'matches'}</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="jp-in">JSON</Label>
          <Textarea id="jp-in" className={area} spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} placeholder="Paste JSON" />
        </div>
        <div className="grid gap-1.5">
          <Label>Result</Label>
          <pre aria-label="Query result" className={outClass}><Code text={r.text} lang="json" /></pre>
        </div>
      </div>
      <ErrorBox text={r.error} />
    </div>
  )
}
