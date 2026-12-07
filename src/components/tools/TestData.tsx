import { RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Stepper } from '@/components/Stepper'
import { FIELDS, jsonToCsv, testRows, type DataField } from '@/lib/devtools'
import { Controls, OutPane, PaneBtn } from './Pane'

export default function TestData() {
  const [fields, setFields] = useState<DataField[]>(['name', 'email', 'date', 'amount'])
  const [count, setCount] = useState(5)
  const [fmt, setFmt] = useState<'json' | 'csv'>('json')
  const [seed, setSeed] = useState(0)
  const text = useMemo(() => {
    if (!fields.length) return ''
    const rows = testRows(count, FIELDS.filter((f) => fields.includes(f)))
    return fmt === 'json' ? JSON.stringify(rows, null, 2) : jsonToCsv(rows)
  }, [fields, count, fmt, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid gap-3">
      <Controls>
        {FIELDS.map((f) => <Label key={f} className="gap-2 capitalize"><Checkbox checked={fields.includes(f)} onCheckedChange={(c) => setFields(c ? [...fields, f] : fields.filter((x) => x !== f))} />{f}</Label>)}
      </Controls>
      <Controls>
        <Stepper label="Rows" min={1} max={200} value={count} onChange={setCount} />
        <Tabs value={fmt} onValueChange={(v) => setFmt(v as 'json' | 'csv')}><TabsList><TabsTrigger value="json">JSON</TabsTrigger><TabsTrigger value="csv">CSV</TabsTrigger></TabsList></Tabs>
      </Controls>
      <OutPane title="Rows" label="Rows" text={text} lang={fmt === 'json' ? 'json' : null} empty="Pick at least one field" actions={<PaneBtn icon={RefreshCw} label="Regenerate" onClick={() => setSeed((s) => s + 1)} />} />
    </div>
  )
}
