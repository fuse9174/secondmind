import { Plus, X } from 'lucide-react'
import { Button } from './button'
import { Input } from './input'

/** A list of single-line values (links, criteria): one box per item, add and remove buttons. */
export function ListInput({ value, onChange, label, placeholder, addLabel }: { value: string[]; onChange: (v: string[]) => void; label: string; placeholder?: string; addLabel: string }) {
  const rows = value.length ? value : ['']
  const set = (i: number, v: string) => onChange(rows.map((x, j) => (j === i ? v : x)))
  return (
    <div className="grid gap-1.5">
      {rows.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input className="h-9" aria-label={`${label} ${i + 1}`} value={v} placeholder={placeholder} onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !(e.ctrlKey || e.metaKey)) { e.preventDefault(); onChange([...rows.slice(0, i + 1), '', ...rows.slice(i + 1)]) } }} />
          <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><X /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="h-8 justify-self-start rounded-lg" onClick={() => onChange([...rows, ''])}><Plus />{addLabel}</Button>
    </div>
  )
}
