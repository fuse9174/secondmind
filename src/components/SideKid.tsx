import { PinOff, X } from 'lucide-react'
import { Hint } from '@/components/ui/tooltip'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** A pinned project or release (or saved view) under its parent row in the sidebar: indented with a remove button on hover when wide, a letter chip with a tooltip when the rail is minimal. */
export function SideKid({ label, dot, hint, on, onOpen, onRemove, removeLabel, cross }: { label: string; dot?: string; hint?: string; on: boolean; onOpen: () => void; onRemove: () => void; removeLabel?: string; cross?: boolean }) {
  const t = useT()
  const Icon = cross ? X : PinOff
  const full = hint ? `${label} · ${hint}` : label
  return (
    <>
      <div className="group/kid relative max-lg:hidden lg:ml-3 group-data-[min=true]/side:lg:hidden">
        <button onClick={onOpen} aria-current={on ? 'page' : undefined} title={full}
          className={cn('flex h-8 w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-full px-3 pr-9 text-sm whitespace-nowrap text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', on && 'bg-secondary text-foreground')}>
          <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={dot ? { background: dot } : undefined} />
          <span className="truncate">{label}</span>
        </button>
        <button onClick={onRemove} aria-label={`${removeLabel ?? t('Unpin')} ${label}`} title={removeLabel ?? t('Unpin')}
          className="absolute top-1/2 right-2 hidden size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground group-focus-within/kid:grid group-hover/kid:grid hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"><Icon className="size-3.5" /></button>
      </div>
      <div className="hidden self-center group-data-[min=true]/side:lg:block">
        <Hint text={full} side="right">
          <button onClick={onOpen} aria-label={full} aria-current={on ? 'page' : undefined}
            className={cn('grid size-8 place-items-center rounded-full border-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', on && 'bg-foreground text-background hover:bg-foreground hover:text-background')}
            style={dot ? { borderColor: dot } : undefined}>{label.trim().charAt(0).toUpperCase()}</button>
        </Hint>
      </div>
    </>
  )
}
