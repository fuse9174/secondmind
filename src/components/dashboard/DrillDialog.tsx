import { useMemo } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { drill } from '@/lib/drill'
import { useT } from '@/lib/i18n'
import type { Task } from '@/lib/types'
import { useStore, useVisible } from '@/store'
import { Count } from '../Count'
import { DueStamp, StatusChip, today } from '../TaskCard'

export type Drill = { title: string; hint?: string; parts: { label?: string; key: string }[] } | null

/** The tasks behind a dashboard number. Computed live from the same filter the dashboard uses. */
export function DrillDialog({ drill: d, onClose, onOpen }: { drill: Drill; onClose: () => void; onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const urgentDays = useStore((s) => s.settings.urgentDays)
  const sections = useMemo(() => (d ? d.parts.map((p) => ({ label: p.label, list: drill(p.key, tasks, { today: today(), urgentDays }) })) : []), [d, tasks, urgentDays])
  const total = sections.reduce((n, s) => n + s.list.length, 0)
  return (
    <Dialog open={!!d} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{d?.title}<Count n={total} /></DialogTitle>
          <DialogDescription>{d?.hint ?? t('Tasks behind this number. Search and filters apply.')}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 gap-4 overflow-y-auto pr-1">
          {total === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{t('Nothing here')}</p>}
          {sections.filter((s) => s.list.length).map((s, i) => (
            <section key={i}>
              {s.label && <h3 className="mb-1 px-1 text-sm font-medium">{s.label}<Count n={s.list.length} /></h3>}
              <ul>
                {s.list.map((x) => (
                  <li key={x.id}>
                    <button onClick={() => { onClose(); onOpen(x) }} className="grid w-full grid-cols-[minmax(0,1fr)_6.5rem_5.5rem] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover-row sm:grid-cols-[minmax(0,1fr)_6.5rem_7rem_5.5rem]">
                      <span className="truncate">{x.title}</span>
                      <StatusChip status={x.status} />
                      <span className="hidden truncate text-xs text-muted-foreground sm:block">{x.project}</span>
                      <DueStamp task={x} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
