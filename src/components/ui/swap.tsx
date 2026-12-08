import { useRef } from 'react'

/** Re-plays a short blur-and-rise when `value` changes after the first render (Copy → Copied, 3 → 4 selected). */
export function Swap({ value, children }: { value: React.Key; children: React.ReactNode }) {
  const first = useRef(true)
  const animate = !first.current
  first.current = false
  return <span key={value} className={animate ? 'swap inline-block' : 'inline-block'}>{children}</span>
}
