import { cn } from '@/lib/utils'

/** A bordered block with a small heading, so each part of a dialog or page reads as its own section. `card`: a filled, floating card for page panels (plain outline is for dialogs). */
export function Section({ title, count, action, className, card, children, ...rest }: { title?: React.ReactNode; count?: number; action?: React.ReactNode; card?: boolean } & Omit<React.ComponentProps<'section'>, 'title'>) {
  return (
    <section {...rest} className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start animate-in gap-2 border border-section text-card-foreground duration-200 fade-in slide-in-from-top-1', card ? 'float panel rounded-2xl p-4' : 'rounded-xl p-3', className)}>
      {(title || action) && (
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{title}{count !== undefined && <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">({count})</span>}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
