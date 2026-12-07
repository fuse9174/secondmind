import { CalendarRange, Download, FileText, Upload } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { navRow } from '@/lib/utils'

const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

export function ExportMenu({ onBackup, onImport, onReport, onWeekly }: { onBackup: () => void; onImport: () => void; onReport: () => void; onWeekly: () => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={navRow} aria-label="Export"><Download className="size-4" /><span className="max-lg:hidden">Export</span></button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="w-60 p-1.5">
        <button className={item} onClick={onWeekly}><CalendarRange className="size-4 text-muted-foreground" />Weekly status</button>
        <button className={item} onClick={onReport}><FileText className="size-4 text-muted-foreground" />Yearly report</button>
        <button className={item} onClick={onBackup}><Download className="size-4 text-muted-foreground" />Backup as JSON</button>
        <button className={item} onClick={onImport}><Upload className="size-4 text-muted-foreground" />Restore from JSON</button>
      </PopoverContent>
    </Popover>
  )
}
