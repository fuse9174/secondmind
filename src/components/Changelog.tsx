import { format, parseISO } from 'date-fns'
import { Coffee, Download, FolderKanban, ListTodo, Rocket, Trash2, X, Database } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { changelogCsv, changelogMarkdown, groupByDay } from '@/lib/changelog'
import type { ChangeKind, Task } from '@/lib/types'
import { download } from '@/lib/utils'
import { useStore } from '@/store'
import { Count } from './Count'

const item = 'flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm hover-row focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
const ICON: Record<ChangeKind, typeof ListTodo> = { task: ListTodo, project: FolderKanban, release: Rocket, break: Coffee, data: Database }

/** Every change, day by day. Entries can be removed one by one, cleared, or exported as Markdown. */
export function Changelog({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const { changelog, tasks, removeChange, clearChangelog } = useStore()
  const days = groupByDay(changelog)
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-medium">{t('Changelog')}<Count n={changelog.length} /></h2>
        <div className="ml-auto flex gap-2">
          <Popover>
            <PopoverTrigger asChild><Button variant="outline" size="sm" className="rounded-xl" disabled={!changelog.length}><Download />{t('Export')}</Button></PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-1.5">
              <button className={item} onClick={() => download('changelog.md', changelogMarkdown(changelog), 'text/markdown')}>{t('Markdown (.md)')}</button>
              <button className={item} onClick={() => download('changelog.csv', changelogCsv(changelog, (id) => tasks.find((x) => x.id === id)?.title ?? ''), 'text/csv;charset=utf-8')}>{t('CSV (.csv)')}</button>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" className="rounded-xl text-destructive hover:text-destructive" disabled={!changelog.length} onClick={() => confirm(t('Clear the whole changelog?')) && clearChangelog()}><Trash2 />{t('Clear all')}</Button>
        </div>
      </div>
      {days.length === 0 && <p className="rounded-2xl border border-section p-8 text-center text-sm text-muted-foreground">{t('Changes to tasks, projects and releases, and your breaks, are recorded here.')}</p>}
      {days.map(({ day, entries }) => (
        <section key={day} aria-label={day}>
          <h3 className="mb-1 px-1 text-sm font-medium">{format(parseISO(day), 'yyyy/MM/dd (EEE)')}<Count n={entries.length} /></h3>
          <ul className="rounded-2xl border border-section bg-card">
            {entries.map((e) => {
              const Icon = ICON[e.kind] ?? ListTodo
              const task = e.taskId ? tasks.find((x) => x.id === e.taskId) : undefined
              return (
                <li key={e.id} className="flex items-center gap-3 border-b px-3 py-2 text-sm last:border-0">
                  <span className="w-11 shrink-0 font-mono text-xs text-muted-foreground">{format(new Date(e.at), 'HH:mm')}</span>
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  {task ? <button className="min-w-0 flex-1 truncate text-left underline-offset-4 hover:underline" onClick={() => onOpen(task)}>{e.text}</button> : <span className="min-w-0 flex-1 truncate">{e.text}</span>}
                  <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`${t('Remove')} ${e.text}`} onClick={() => removeChange(e.id)}><X className="size-4" /></Button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
