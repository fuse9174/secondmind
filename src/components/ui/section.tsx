import { cn } from '@/lib/utils'

/** A bordered block with a small heading, so each part of a dialog or page reads as its own section. */
export function Section({ title, count, action, className, children }: { title?: React.ReactNode; count?: number; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('grid min-w-0 content-start animate-in gap-2 rounded-xl border border-section p-3 text-card-foreground duration-200 fade-in slide-in-from-top-1', className)}>
      {(title || action) && (
        <div className="flex min-h-6 items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{title}{count !== undefined && <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">({count})</span>}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
