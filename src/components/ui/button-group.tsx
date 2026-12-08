import { cn } from '@/lib/utils'

/** Buttons joined into one control: shared borders, rounded only at the outer corners. Put Buttons (variant outline) inside. */
export function ButtonGroup({ className, ...p }: React.ComponentProps<'div'>) {
  return <div role="group" className={cn('inline-flex shrink-0 [&>*]:rounded-none [&>*:first-child]:rounded-l-xl [&>*:last-child]:rounded-r-xl [&>*:not(:first-child)]:-ml-px [&>*:focus-visible]:relative [&>*:focus-visible]:z-10', className)} {...p} />
}
