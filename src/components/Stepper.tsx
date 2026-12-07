import { Minus, Plus } from 'lucide-react'

/** Number field with − / + buttons instead of the native spinner. */
export function Stepper({ value, onChange, min, max, label }: { value: number; onChange: (n: number) => void; min: number; max: number; label: string }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)))
  const btn = 'grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none'
  return (
    <div className="inline-flex h-10 items-center gap-1 rounded-xl border border-input px-1 focus-within:border-foreground/40 focus-within:ring-2 focus-within:ring-foreground/10">
      <button type="button" className={btn} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => set(value - 1)}><Minus className="size-4" /></button>
      <input type="number" aria-label={label} min={min} max={max} value={value} onChange={(e) => set(e.target.valueAsNumber)}
        className="h-8 w-12 bg-transparent text-center font-mono text-sm outline-none" />
      <button type="button" className={btn} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => set(value + 1)}><Plus className="size-4" /></button>
    </div>
  )
}
