import { format, parseISO } from 'date-fns'
import { Coffee, Contact, Download, FolderKanban, History, ListTodo, Rocket, Trash2, X, Database, Wind } from 'lucide-react'
import { ButtonGroup } from '@/components/ui/button-group'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { changelogCsv, changelogMarkdown, groupByDay } from '@/lib/changelog'
import type { ChangeKind, Task } from '@/lib/types'
import { download, navLabel, navRow } from '@/lib/utils'
import { useStore } from '@/store'
import { Count } from './Count'

const ICON: Record<ChangeKind, typeof ListTodo> = { contact: Contact, task: ListTodo, project: FolderKanban, release: Rocket, break: Coffee, breathe: Wind, data: Database }

/** Every change, day by day, in a popup under Settings. Entries can be removed, cleared, or exported as Markdown / CSV. */
export function Changelog({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const { changelog, tasks, removeChange, clearChangelog } = useStore()
  const [pop, setPop] = useState(false)
  const days = groupByDay(changelog)
  return (
    <Popover open={pop} onOpenChange={setPop}>
      <PopoverTrigger asChild>
        <button className={navRow} aria-label={t('Changelog')} title={t('Changelog')}><History className="size-4 shrink-0" /><span className={navLabel}>{t('Changelog')}</span></button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="grid max-h-[70vh] w-[26rem] max-w-[calc(100vw-2rem)] grid-cols-[minmax(0,1fr)] gap-3 overflow-x-hidden overflow-y-auto p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-sm font-medium">{t('Changelog')}<Count n={changelog.length} /></h2>
          <ButtonGroup>
            <span className="inline-flex h-8 items-center gap-1.5 rounded-l-xl border border-r-0 bg-card px-2.5 text-xs text-muted-foreground"><Download className="size-3.5" aria-hidden />{t('Export')}</span>
            <Button variant="outline" size="sm" className="h-8 px-3 font-mono text-xs" disabled={!changelog.length} onClick={() => download('changelog.md', changelogMarkdown(changelog), 'text/markdown')}>.md</Button>
            <Button variant="outline" size="sm" className="h-8 px-3 font-mono text-xs" disabled={!changelog.length} onClick={() => download('changelog.csv', changelogCsv(changelog, (id) => tasks.find((x) => x.id === id)?.title ?? ''), 'text/csv;charset=utf-8')}>.csv</Button>
          </ButtonGroup>
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 rounded-xl px-2.5 text-destructive hover:text-destructive" disabled={!changelog.length} onClick={() => confirm(t('Clear the whole changelog?')) && clearChangelog()}><Trash2 className="size-3.5" />{t('Clear all')}</Button>
        </div>
        {days.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">{t('Changes to tasks, projects and releases, and your breaks, are recorded here.')}</p>}
        {days.map(({ day, entries }) => (
          <section key={day} aria-label={day}>
            <h3 className="mb-1 px-1 text-xs font-medium text-muted-foreground">{format(parseISO(day), 'EEE, d MMM yyyy')}<Count n={entries.length} /></h3>
            <ul className="rounded-xl border border-section">
              {entries.map((e) => {
                const Icon = ICON[e.kind] ?? ListTodo
                const task = e.taskId ? tasks.find((x) => x.id === e.taskId) : undefined
                return (
                  <li key={e.id} className="flex items-start gap-2 border-b px-2 py-1.5 text-sm last:border-0">
                    <span className="w-10 shrink-0 pt-0.5 font-mono text-xs text-muted-foreground">{format(new Date(e.at), 'HH:mm')}</span>
                    <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    {task ? <button className="min-w-0 flex-1 text-left break-words underline-offset-4 hover:underline" onClick={() => { setPop(false); onOpen(task) }}>{e.text}</button> : <span className="min-w-0 flex-1 break-words">{e.text}</span>}
                    <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`${t('Remove')} ${e.text}`} onClick={() => removeChange(e.id)}><X className="size-4" /></Button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </PopoverContent>
    </Popover>
  )
}
