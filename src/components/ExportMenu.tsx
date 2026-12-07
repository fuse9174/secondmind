import { Archive, CalendarClock, CalendarRange, Download, FileText, FolderKanban, Upload } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { navRow } from '@/lib/utils'

const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover-row focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
const icon = 'size-4 text-muted-foreground'

type Props = { onBackup: () => void; onImport: () => void; onReport: () => void; onWeekly: () => void; onProject: () => void; onDaily: () => void }

export function ExportMenu({ onBackup, onImport, onReport, onWeekly, onProject, onDaily }: Props) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={navRow} aria-label="Reports and backup"><Archive className="size-4" /><span className="max-lg:hidden">Reports &amp; backup</span></button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="w-64 p-1.5">
        <button className={item} onClick={onDaily}><CalendarClock className={icon} />Daily summary<kbd className="ml-auto rounded border px-1 font-mono text-[11px] text-muted-foreground">Ctrl+Shift+Y</kbd></button>
        <button className={item} onClick={onWeekly}><CalendarRange className={icon} />Weekly status</button>
        <button className={item} onClick={onProject}><FolderKanban className={icon} />Project report</button>
        <button className={item} onClick={onReport}><FileText className={icon} />Yearly report</button>
        <div className="my-1 border-t" />
        <button className={item} onClick={onBackup}><Download className={icon} />Backup as JSON</button>
        <button className={item} onClick={onImport}><Upload className={icon} />Restore from JSON</button>
      </PopoverContent>
    </Popover>
  )
}
