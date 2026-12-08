import { Menu, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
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
  const sheet = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLButtonElement>(null)
  // drag the sheet down to close: from the grab area at any time, or from anywhere once its content is scrolled to the top
  useEffect(() => {
    const el = sheet.current
    if (!el) return
    let y0 = 0, t0 = 0, dy = 0, v = 0, grab = false, on = false
    const start = (e: TouchEvent) => { y0 = e.touches[0].clientY; t0 = e.timeStamp; dy = 0; v = 0; on = false; grab = !!(e.target as HTMLElement).closest('[data-grab]') }
    const move = (e: TouchEvent) => {
      const d = e.touches[0].clientY - y0
      if (!on) { if (d > 6 && (grab || el.scrollTop <= 0)) on = true; else return }
      e.preventDefault()
      v = (d - dy) / Math.max(1, e.timeStamp - t0); t0 = e.timeStamp; dy = Math.max(0, d)
      el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`
      if (scrim.current) { scrim.current.style.transition = 'none'; scrim.current.style.opacity = String(Math.max(0, 1 - dy / el.offsetHeight)) }
    }
    const end = () => {
      if (!on) return
      on = false
      const shut = dy > 110 || v > 0.6
      el.style.transition = ''; if (scrim.current) { scrim.current.style.transition = ''; scrim.current.style.opacity = '' }
      void el.offsetHeight // commit the dragged position so the class transition runs from it
      el.style.transform = ''
      if (shut) onClose()
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end) }
  }, [onClose])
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
  const items = [...tabs.map((x) => ({ ...x, sel: !open && view === x.id, on: view === x.id, run: () => go(x.id) })), { id: 'more', label: 'More', icon: Menu, sel: open || !tabs.some((x) => x.id === view), on: open, run: onOpen }]
  const idx = Math.max(0, items.findIndex((x) => x.sel))
  return (
    <div className="lg:hidden">
      <nav aria-label={t('Views')} className="tabbar panel-pop fixed inset-x-0 bottom-0 z-40 border-t pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="relative grid grid-cols-5">
          <span aria-hidden className="absolute top-0 h-8 w-14 rounded-full bg-foreground transition-[left] duration-300 ease-[cubic-bezier(.3,1.2,.4,1)]" style={{ left: `calc(${idx} * 20% + 10% - 1.75rem)` }} />
          {items.map((x) => (
            <button key={x.id} onClick={x.run} aria-current={x.on && x.id !== 'more' ? 'page' : undefined} aria-expanded={x.id === 'more' ? open : undefined}
              className="group relative z-10 flex min-h-14 flex-col items-center gap-1 rounded-xl text-xs text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none">
              <span className={cn('grid h-8 w-14 place-items-center transition-[color,transform] duration-200 group-active:scale-90', x.sel && 'text-background')}><x.icon className="size-6" aria-hidden /></span>
              <span className={cn('transition-colors', x.sel && 'font-medium text-foreground')}>{t(x.label)}</span>
            </button>
          ))}
        </div>
      </nav>
      <button ref={scrim} tabIndex={-1} aria-hidden={!open} aria-label={t('Close')} onClick={onClose} className={cn('fixed inset-0 z-40 touch-none bg-black/45 transition-opacity duration-300', open ? 'opacity-100' : 'pointer-events-none opacity-0')} />
      <div ref={sheet} role="dialog" aria-modal={open} aria-label={t('Menu')} inert={!open}
        className={cn('panel-dialog fixed inset-x-0 bottom-[var(--kb,0px)] z-40 max-h-[calc(var(--vvh,100dvh)*0.88)] overflow-y-auto overscroll-contain rounded-t-3xl border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] transition-[transform,visibility] duration-300 ease-[cubic-bezier(.32,.72,0,1)]', open ? 'visible translate-y-0' : 'invisible translate-y-full')}>
        <div data-grab className="-mx-4 -mt-4 mb-1 touch-none px-4 pt-4">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden />
          <div className="mb-1 flex items-center justify-between px-1"><h2 className="text-lg font-medium">{t('Menu')}</h2>{right}</div>
        </div>
        <Group title={t('Views')}><div className="grid grid-cols-4 gap-2">{[...tabs, ...more].map((x) => <Tile key={x.id} it={x} />)}</div></Group>
        {saved.length > 0 && <Group title={t('Saved views')}><div className="grid grid-cols-2 gap-2">{saved.map((k) => <Row key={k.key} k={k} />)}</div></Group>}
        {kids.length > 0 && <Group title={t('Pinned projects and releases')}><div className="grid grid-cols-2 gap-2">{kids.map((k) => <Row key={k.key} k={k} />)}</div></Group>}
        <Group title={t('Library')}><div className="grid grid-cols-3 gap-2">{library.map((x) => <Tile key={x.id} it={x} />)}</div></Group>
        <div className="mt-4 grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 border-t pt-3">{footer}</div>
      </div>
    </div>
  )
}
