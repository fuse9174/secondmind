import { useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CASES, convertCase, LINE_OPS, lineOp, type CaseKind, type LineOp } from '@/lib/devtools'
import { Controls, InPane, OutPane, Split } from './Pane'

export default function TextTools() {
  const [mode, setMode] = useState<'case' | 'lines'>('case')
  const [kase, setKase] = useState<CaseKind>('snake_case')
  const [op, setOp] = useState<LineOp>('Sort A to Z')
  const [input, setInput] = useState('')
  const out = useMemo(() => (mode === 'case' ? convertCase(input, kase) : lineOp(input, op)), [input, mode, kase, op])
  const words = input.trim() ? input.trim().split(/\s+/).length : 0
  return (
    <div className="grid gap-3">
      <Controls>
        <Tabs value={mode} onValueChange={(v) => setMode(v as 'case' | 'lines')}><TabsList><TabsTrigger value="case">Change case</TabsTrigger><TabsTrigger value="lines">Clean up lines</TabsTrigger></TabsList></Tabs>
        {mode === 'case' ? (
          <Select value={kase} onValueChange={(v) => setKase(v as CaseKind)}><SelectTrigger className="h-9 w-48" aria-label="Case"><SelectValue /></SelectTrigger><SelectContent>{CASES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        ) : (
          <Select value={op} onValueChange={(v) => setOp(v as LineOp)}><SelectTrigger className="h-9 w-52" aria-label="Operation"><SelectValue /></SelectTrigger><SelectContent>{LINE_OPS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        )}
        <span className="ml-auto font-mono text-xs text-muted-foreground">{input ? input.split('\n').length : 0} lines · {words} words · {input.length} characters</span>
      </Controls>
      <Split>
        <InPane label="Input" value={input} onChange={setInput} example={'userProfileId\nOrderTotalAmount\nhttp server error'} placeholder="Type or paste text, one item per line" />
        <OutPane label="Result" text={out} />
      </Split>
    </div>
  )
}
