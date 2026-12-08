import { CornerDownLeft, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { rank, SHORTCUTS, type Cmd } from '@/lib/commands'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Cmd/Ctrl+K: jump to a task, page, project or saved view, or run an action. Typing filters; Enter runs the highlighted row. */
export function CommandMenu({ open, onClose, cmds }: { open: boolean; onClose: () => void; cmds: Cmd[] }) {
  const t = useT()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const rows = useMemo(() => rank(q, cmds), [q, cmds])
  useEffect(() => { if (open) { setQ(''); setAt(0) } }, [open])
  useEffect(() => { document.getElementById('cmd-row-' + at)?.scrollIntoView({ block: 'nearest' }) }, [at, rows])
  const run = (c?: Cmd) => { if (!c) return; onClose(); setTimeout(c.run, 0) } // after the dialog has released focus
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(rows.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(rows[at]) }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="top-[16%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">{t('Command menu')}</DialogTitle>
        <DialogDescription className="sr-only">{t('Type to find a task, page or action')}</DialogDescription>
        <div className="flex items-center gap-2.5 border-b px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} onKeyDown={key} role="combobox" aria-expanded aria-controls="cmd-list" aria-label={t('Command menu')} placeholder={t('Search tasks, pages and actions')}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
          <Kbd>Esc</Kbd>
        </div>
        <div id="cmd-list" role="listbox" className="max-h-[min(26rem,60vh)] overflow-y-auto p-1.5">
          {rows.map((c, i) => (
            <div key={c.id}>
              {(i === 0 || rows[i - 1].group !== c.group) && <p className={cn('px-2.5 pt-2 pb-1 text-xs text-muted-foreground', i === 0 && 'pt-1')}>{t(c.group)}</p>}
              <button id={'cmd-row-' + i} role="option" aria-selected={at === i} onMouseMove={() => setAt(i)} onClick={() => run(c)}
                className={cn('flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm', at === i && 'bg-hover')}>
                {c.dot && <span className="size-2 shrink-0 rounded-full" style={{ background: c.dot }} />}
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                {c.hint && <span className="shrink-0 text-xs text-muted-foreground">{c.hint}</span>}
                {c.keys && <span className="flex shrink-0 gap-1">{c.keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>}
              </button>
            </div>
          ))}
          {rows.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('Nothing matches')}</p>}
        </div>
        <div className="flex items-center gap-4 border-t px-4 py-2.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd>{t('move')}</span>
          <span className="flex items-center gap-1.5"><Kbd><CornerDownLeft className="size-3" /></Kbd>{t('run')}</span>
          <span className="ml-auto flex items-center gap-1.5"><Kbd>?</Kbd>{t('All shortcuts')}</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** The `?` sheet: the same table the menu keycaps come from. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>{t('Keyboard shortcuts')}</DialogTitle>
        <DialogDescription className="sr-only">{t('Keys that work when no text box has focus, except Ctrl+K and Ctrl+Shift+Y')}</DialogDescription>
        <ul className="grid gap-1">
          {SHORTCUTS.map((s) => (
            <li key={s.keys.join()} className="flex h-8 items-center justify-between gap-3 text-sm">
              <span>{t(s.label)}</span>
              <span className="flex items-center gap-1">{s.keys.map((k, i) => <span key={i} className="flex items-center gap-1">{i > 0 && s.keys[0] === 'G' && <span className="text-xs text-muted-foreground">{t('then')}</span>}<Kbd>{k}</Kbd></span>)}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
