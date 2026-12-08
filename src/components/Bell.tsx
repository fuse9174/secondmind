import { format, isToday } from 'date-fns'
import { Bell as BellIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useStore } from '@/store'
import { Count } from './Count'
import { useT } from '@/lib/i18n'

/** Notification history: every change made to a task, newest first. */
export function Bell({ onOpen }: { onOpen: (taskId: string) => void }) {
  const t = useT()
  const { notes, notesSeenAt, markSeen, clearNotes, tasks } = useStore()
  const [open, setOpen] = useState(false)
  const unread = notes.filter((n) => n.at > notesSeenAt).length
  const ids = new Set(tasks.map((t) => t.id))
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) markSeen() }}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="float relative size-9 rounded-xl bg-card" aria-label={`${t('Notifications')} (${notes.length})`}>
          <BellIcon />
          {unread > 0 && <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 font-mono text-[11px] leading-5 text-primary-foreground">{unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-medium">{t('Notifications')}<Count n={notes.length} /></h2>
          <Button variant="ghost" size="sm" className="h-7 rounded-lg" disabled={!notes.length} onClick={clearNotes}>{t('Clear')}</Button>
        </div>
        <ul className="max-h-96 overflow-y-auto p-1.5">
          {[...notes].reverse().map((n) => {
            const linked = !!n.taskId && ids.has(n.taskId)
            const inner = <><span className="block text-sm">{n.text}</span><span className="block font-mono text-xs text-muted-foreground">{format(new Date(n.at), isToday(new Date(n.at)) ? 'HH:mm' : 'EEE, d MMM yyyy, HH:mm')}</span></>
            return (
              <li key={n.id}>
                {linked
                  ? <button onClick={() => { setOpen(false); onOpen(n.taskId!) }} className="w-full rounded-lg px-2.5 py-2 text-left hover-row">{inner}</button>
                  : <div className="px-2.5 py-2">{inner}</div>}
              </li>
            )
          })}
          {notes.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t('No notifications')}</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
