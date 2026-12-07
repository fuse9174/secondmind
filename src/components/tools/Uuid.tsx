import { RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Stepper } from '@/components/Stepper'
import { ulid, uuidV4, uuidV7 } from '@/lib/devtools'
import { Controls, OutPane, PaneBtn } from './Pane'

const KINDS = { v4: ['UUID v4 (random)', uuidV4], v7: ['UUID v7 (time-ordered)', uuidV7], ulid: ['ULID (sortable)', ulid] } as const
type Kind = keyof typeof KINDS

export default function Uuid() {
  const [kind, setKind] = useState<Kind>('v4')
  const [count, setCount] = useState(5)
  const [seed, setSeed] = useState(0)
  // seed only forces a fresh batch
  const text = useMemo(() => Array.from({ length: count }, () => (KINDS[kind][1] as () => string)()).join('\n'), [kind, count, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid gap-3">
      <Controls>
        <Select value={kind} onValueChange={(v) => setKind(v as Kind)}><SelectTrigger className="h-9 w-56" aria-label="Kind"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(KINDS) as Kind[]).map((k) => <SelectItem key={k} value={k}>{KINDS[k][0]}</SelectItem>)}</SelectContent></Select>
        <Stepper label="How many" min={1} max={100} value={count} onChange={setCount} />
      </Controls>
      <OutPane title="Identifiers" label="Identifiers" text={text} actions={<PaneBtn icon={RefreshCw} label="Regenerate" onClick={() => setSeed((s) => s + 1)} />} />
    </div>
  )
}
