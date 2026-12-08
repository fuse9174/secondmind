import { cn } from '@/lib/utils'

/** A key as a small cap, for shortcut hints. */
export function Kbd({ className, ...p }: React.ComponentProps<'kbd'>) {
  return <kbd className={cn('rounded border border-b-2 bg-secondary px-1.5 py-px font-mono text-[11px] leading-4 text-muted-foreground', className)} {...p} />
}
