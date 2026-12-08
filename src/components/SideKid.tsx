import { PinOff, X } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** A pinned project, release or saved view under its parent row. Wide sidebar: indented row with a remove button on hover. Rail: only its colour dot (name in the tooltip), centred under the parent icon. */
export function SideKid({ label, dot, hint, on, onOpen, onRemove, removeLabel, cross }: { label: string; dot?: string; hint?: string; on: boolean; onOpen: () => void; onRemove: () => void; removeLabel?: string; cross?: boolean }) {
  const t = useT()
  const Icon = cross ? X : PinOff
  const full = hint ? `${label} · ${hint}` : label
  return (
    <div className="group/kid relative max-lg:hidden lg:ml-3 group-data-[min=true]/side:lg:ml-0">
      <button onClick={onOpen} aria-current={on ? 'page' : undefined} aria-label={full} title={full}
        className={cn('flex h-8 w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-full px-3 pr-9 text-sm whitespace-nowrap text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none group-data-[min=true]/side:lg:px-3.5', on && 'bg-secondary text-foreground')}>
        <span className="size-3 shrink-0 rounded-full bg-muted-foreground/40" style={dot ? { background: dot } : undefined} />
        <span className="truncate transition-opacity duration-150 group-data-[min=true]/side:lg:opacity-0">{label}</span>
      </button>
      <button onClick={onRemove} aria-label={`${removeLabel ?? t('Unpin')} ${label}`} title={removeLabel ?? t('Unpin')}
        className="absolute top-1/2 right-2 hidden size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground group-focus-within/kid:grid group-hover/kid:grid hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 group-data-[min=true]/side:lg:hidden"><Icon className="size-3.5" /></button>
    </div>
  )
}
