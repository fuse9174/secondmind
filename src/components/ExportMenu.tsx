import { CalendarClock, CalendarRange, Download, FileText, FolderKanban, Upload } from 'lucide-react'
import { useT } from '@/lib/i18n'

const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover-row focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
const icon = 'size-4 text-muted-foreground'

export type ReportActions = { onBackup: () => void; onImport: () => void; onReport: () => void; onWeekly: () => void; onProject: () => void; onDaily: () => void }

/** Reports and backup items: the sub page of Settings. `done` closes the popover before a dialog opens. */
export function ReportsList({ a, done }: { a: ReportActions; done: () => void }) {
  const t = useT()
  const go = (f: () => void) => () => { done(); f() }
  return (
    <div className="grid gap-0.5">
      <button className={item} onClick={go(a.onDaily)}><CalendarClock className={icon} />{t('Daily summary')}<kbd className="ml-auto rounded border px-1 font-mono text-[11px] text-muted-foreground">Ctrl+Shift+Y</kbd></button>
      <button className={item} onClick={go(a.onWeekly)}><CalendarRange className={icon} />{t('Weekly status')}</button>
      <button className={item} onClick={go(a.onProject)}><FolderKanban className={icon} />{t('Project report')}</button>
      <button className={item} onClick={go(a.onReport)}><FileText className={icon} />{t('Yearly report')}</button>
      <div className="my-1 border-t" />
      <button className={item} onClick={go(a.onBackup)}><Download className={icon} />{t('Backup as JSON')}</button>
      <button className={item} onClick={go(a.onImport)}><Upload className={icon} />{t('Restore from JSON')}</button>
    </div>
  )
}
