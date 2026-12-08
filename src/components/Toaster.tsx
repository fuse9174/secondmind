import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { SPRING, transition } from '@/lib/utils'
import { useStore, type Note } from '@/store'
import { useT } from '@/lib/i18n'

const LIFE = 5000
const UNDO_LIFE = 9000

function Toast({ n, onClose, onOpen }: { n: Note; onClose: () => void; onOpen: () => void }) {
  const t = useT()
  const [hover, setHover] = useState(false)
  const bye = onClose // AnimatePresence plays the exit
  const undo = useStore((s) => s.undo)
  const undoLast = useStore((s) => s.undoLast)
  const canUndo = !!undo?.noteIds.includes(n.id)
  useEffect(() => {
    if (hover) return
    const id = setTimeout(bye, canUndo ? UNDO_LIFE : LIFE)
    return () => clearTimeout(id)
  }, [hover]) // eslint-disable-line react-hooks/exhaustive-deps -- onClose is stable per toast
  return (
    <m.div role="status" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }} transition={SPRING} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      className={'pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-2 rounded-xl border border-section bg-card p-3 text-sm shadow-[var(--shadow-float-lg)] '}>
      <button onClick={onOpen} disabled={!n.taskId} className="min-w-0 flex-1 text-left enabled:hover:underline enabled:underline-offset-4">{n.text}</button>
      {canUndo && <button onClick={() => { transition(undoLast, true); bye() }} className="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium underline underline-offset-4 hover:bg-hover">{t('Undo')}</button>}
      <button onClick={bye} aria-label={t('Dismiss')} className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"><X className="size-4" /></button>
    </m.div>
  )
}

/** Bottom-right stack: every new notification shows for a few seconds, newer ones stack under the ones still showing. */
export function Toaster({ onOpen }: { onOpen: (taskId: string) => void }) {
  const [toasts, setToasts] = useState<Note[]>([])
  useEffect(() => useStore.subscribe((s, prev) => {
    if (s.notes === prev.notes) return
    const seen = new Set(prev.notes.map((x) => x.id))
    const fresh = s.notes.filter((x) => !seen.has(x.id))
    if (fresh.length) setToasts((t) => [...t, ...fresh].slice(-4))
  }), [])
  const close = (id: string) => setToasts((t) => t.filter((x) => x.id !== id))
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 max-lg:bottom-24 z-[70] flex flex-col gap-2">
      <AnimatePresence>{toasts.map((n) => <Toast key={n.id} n={n} onClose={() => close(n.id)} onOpen={() => { onOpen(n.taskId!); close(n.id) }} />)}</AnimatePresence>
    </div>
  )
}
