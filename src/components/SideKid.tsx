import { PinOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'

/** A pinned project or release under its parent row in the sidebar: indented, with an unpin button on hover or focus. */
export function SideKid({ label, dot, hint, on, onOpen, onUnpin }: { label: string; dot?: string; hint?: string; on: boolean; onOpen: () => void; onUnpin: () => void }) {
  const t = useT()
  return (
    <div className="group/kid relative max-lg:hidden lg:ml-3 group-data-[min=true]/side:lg:ml-0">
      <button onClick={onOpen} aria-current={on ? 'page' : undefined} title={hint ? `${label} · ${hint}` : label}
        className={cn('flex h-8 w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-full px-3 pr-9 text-sm whitespace-nowrap text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none group-data-[min=true]/side:lg:justify-center group-data-[min=true]/side:lg:px-0', on && 'bg-secondary text-foreground')}>
        <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={dot ? { background: dot } : undefined} />
        <span className="truncate group-data-[min=true]/side:lg:hidden">{label}</span>
      </button>
      <button onClick={onUnpin} aria-label={`${t('Unpin')} ${label}`} title={t('Unpin')}
        className="absolute top-1/2 right-2 hidden size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground group-focus-within/kid:grid group-hover/kid:grid hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 group-data-[min=true]/side:lg:hidden"><PinOff className="size-3.5" /></button>
    </div>
  )
}
