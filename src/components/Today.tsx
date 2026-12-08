import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { useT } from '@/lib/i18n'
import { parseLinks } from '@/lib/links'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'
import { Section } from '@/components/ui/section'
import { Textarea } from '@/components/ui/textarea'
import { Kbd } from '@/components/ui/kbd'
import { yesterday } from './DailyDialog'
import { Linked } from './Linked'
import { CardBody, today } from './TaskCard'

function Rows({ tasks, onOpen, empty }: { tasks: Task[]; onOpen: (t: Task) => void; empty: string }) {
  return tasks.length ? <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">{tasks.map((x) => <CardBody key={x.id} task={x} onClick={() => onOpen(x)} className="cursor-pointer" />)}</div> : <p className="text-sm text-muted-foreground">{empty}</p>
}

/** One page for the day: what is due, what slipped from earlier, and a free-text journal per day that feeds the daily summary. */
export function Today({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const journal = useStore((s) => s.journal)
  const setJournal = useStore((s) => s.setJournal)
  const now = today()
  const [day, setDay] = useState(now)
  const open = tasks.filter((x) => x.status !== 'done')
  const due = open.filter((x) => x.due === now)
  const over = open.filter((x) => x.due && x.due < now).sort((a, b) => a.due.localeCompare(b.due))
  const started = tasks.filter((x) => x.startedAt && format(new Date(x.startedAt), 'yyyy-MM-dd') === yesterday()).length
  const finished = tasks.filter((x) => x.finishedAt && format(new Date(x.finishedAt), 'yyyy-MM-dd') === yesterday()).length
  const text = journal[day] ?? ''
  const earlier = Object.keys(journal).filter((d) => d !== day).sort().reverse().slice(0, 10)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <h2 className="text-xl lg:col-span-2">{format(parseISO(day), 'EEE, d MMM yyyy')}</h2>
      <div className="grid min-w-0 content-start gap-4">
        <Section card className="grid-cols-[minmax(0,1fr)]" title={t('Due today')} count={due.length}><Rows tasks={due} onOpen={onOpen} empty={t('Nothing due today')} /></Section>
        <Section card className="grid-cols-[minmax(0,1fr)]" title={t('Carried over')} count={over.length}><Rows tasks={over} onOpen={onOpen} empty={t('Nothing is overdue')} /></Section>
      </div>
      <Section card title={t('Journal')} className="min-w-0 grid-cols-[minmax(0,1fr)]">
        <Textarea aria-label={t('Journal')} rows={8} value={text} onChange={(e) => setJournal(day, e.target.value)} placeholder={t('What happened, what you decided. Link a task with [[Title]]')} className="min-h-40 resize-y" />
        {parseLinks(text).length > 0 && <Linked text={text} onOpen={onOpen} className="rounded-xl bg-hover p-3" />}
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {t('Yesterday: started {s}, finished {f}', { s: started, f: finished })} · <Kbd>Ctrl</Kbd><Kbd>Shift</Kbd><Kbd>Y</Kbd> {t('copies the summary')}
        </p>
        {earlier.length > 0 && (
          <div className="grid gap-1 border-t border-section pt-3">
            <h3 className="text-sm font-medium">{t('Earlier entries')}</h3>
            {[now, ...earlier].filter((d) => d !== day).map((d) => (
              <button key={d} type="button" onClick={() => setDay(d)} className={cn('flex min-w-0 gap-3 rounded-lg px-2 py-1 text-left text-sm hover:bg-hover')}>
                <span className="w-36 shrink-0 font-mono text-xs text-muted-foreground">{format(parseISO(d), 'EEE, d MMM yyyy')}</span>
                <span className="truncate">{(journal[d] ?? '').split('\n')[0] || t('Empty')}</span>
              </button>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
