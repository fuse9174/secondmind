import { format } from 'date-fns'
import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { explainCron, nextRuns } from '@/lib/devtools'
import { ErrorBox } from './shared'
import { Pane } from './Pane'

const PRESETS: [string, string][] = [['Every 15 minutes', '*/15 * * * *'], ['Weekdays at 09:00', '0 9 * * 1-5'], ['Daily at 02:30', '30 2 * * *'], ['First of the month', '0 0 1 * *']]

export default function Cron() {
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5')
  const r = useMemo(() => {
    try { return { text: explainCron(expr), runs: nextRuns(expr, new Date(), 5), error: '' } } catch (e) { return { text: '', runs: [], error: e instanceof Error ? e.message : String(e) } }
  }, [expr])
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Cron expression" className="h-10 max-w-sm font-mono text-sm" value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} />
        {PRESETS.map(([l, v]) => <button key={v} onClick={() => setExpr(v)} className="h-8 rounded-lg border px-2.5 text-xs text-muted-foreground transition-colors hover:bg-hover hover:text-foreground">{l}</button>)}
      </div>
      <p className="font-mono text-xs text-muted-foreground">minute · hour · day of month · month · day of week</p>
      <ErrorBox text={r.error} />
      {!r.error && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Pane title="In words" tint><p className="p-4 text-lg" aria-label="Explanation">{r.text}</p></Pane>
          <Pane title="Next runs (your time zone)"><ol aria-label="Next runs">{r.runs.map((d) => <li key={+d} className="border-b px-3 py-2 font-mono text-[13px] last:border-0">{format(d, 'EEE, MMM d yyyy · HH:mm')}</li>)}{r.runs.length === 0 && <li className="p-3 text-sm text-muted-foreground">No run in the next year</li>}</ol></Pane>
        </div>
      )}
    </div>
  )
}
