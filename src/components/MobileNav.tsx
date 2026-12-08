import { Menu, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type NavItem = { id: string; label: string; icon: LucideIcon }
export type Kid = { key: string; label: string; dot?: string; on: boolean; open: () => void }

/** Phone navigation (below lg): a bottom tab bar with four daily pages and More, which opens the whole sidebar as a bottom sheet. */
export function MobileNav({ view, tabs, more, library, kids, saved, footer, right, open, onOpen, onClose, go }: {
  view: string; tabs: NavItem[]; more: NavItem[]; library: NavItem[]; kids: Kid[]; saved: Kid[]; footer: ReactNode; right: ReactNode
  open: boolean; onOpen: () => void; onClose: () => void; go: (id: string) => void
}) {
  const t = useT()
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open, onClose])
  const pick = (id: string) => { onClose(); go(id) }
  const Tile = ({ it }: { it: NavItem }) => (
    <button onClick={() => pick(it.id)} aria-current={view === it.id ? 'page' : undefined}
      className={cn('flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl bg-secondary px-1 py-2 text-xs focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', view === it.id && 'bg-foreground text-background')}>
      <it.icon className="size-5" aria-hidden />{t(it.label)}
    </button>
  )
  const Row = ({ k }: { k: Kid }) => (
    <button onClick={() => { onClose(); k.open() }} aria-current={k.on ? 'page' : undefined}
      className={cn('flex h-11 min-w-0 items-center gap-2.5 rounded-xl bg-secondary px-3 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', k.on && 'bg-foreground text-background')}>
      <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40" style={k.dot ? { background: k.dot } : undefined} /><span className="truncate">{k.label}</span>
    </button>
  )
  const Group = ({ title, children }: { title: string; children: ReactNode }) => <><p className="mt-4 mb-1.5 px-1 text-xs text-muted-foreground">{title}</p>{children}</>
  const inMore = !tabs.some((x) => x.id === view)
  return (
    <div className="lg:hidden">
      <nav aria-label={t('Views')} className="panel-pop fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t px-1.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {[...tabs.map((x) => ({ ...x, on: view === x.id, run: () => go(x.id) })), { id: 'more', label: 'More', icon: Menu, on: inMore || open, run: onOpen }].map((x) => (
          <button key={x.id} onClick={x.run} aria-current={x.on && x.id !== 'more' ? 'page' : undefined} aria-expanded={x.id === 'more' ? open : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none">
            <span className={cn('grid h-8 w-14 place-items-center rounded-full transition-colors', x.on && 'bg-foreground text-background')}><x.icon className="size-5" aria-hidden /></span>
            <span className={cn(x.on && 'font-medium text-foreground')}>{t(x.label)}</span>
          </button>
        ))}
      </nav>
      {open && (
        <>
          <button aria-label={t('Close')} className="fixed inset-0 z-40 bg-black/45" onClick={onClose} />
          <div role="dialog" aria-modal="true" aria-label={t('Menu')} className="panel-dialog fixed inset-x-0 bottom-0 z-40 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-200">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden />
            <div className="mb-1 flex items-center justify-between px-1"><h2 className="text-lg font-medium">{t('Menu')}</h2>{right}</div>
            <Group title={t('Views')}><div className="grid grid-cols-4 gap-2">{[...tabs, ...more].map((x) => <Tile key={x.id} it={x} />)}</div></Group>
            {saved.length > 0 && <Group title={t('Saved views')}><div className="grid grid-cols-2 gap-2">{saved.map((k) => <Row key={k.key} k={k} />)}</div></Group>}
            {kids.length > 0 && <Group title={t('Pinned projects and releases')}><div className="grid grid-cols-2 gap-2">{kids.map((k) => <Row key={k.key} k={k} />)}</div></Group>}
            <Group title={t('Library')}><div className="grid grid-cols-3 gap-2">{library.map((x) => <Tile key={x.id} it={x} />)}</div></Group>
            <div className="mt-4 grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 border-t pt-3">{footer}</div>
          </div>
        </>
      )}
    </div>
  )
}
