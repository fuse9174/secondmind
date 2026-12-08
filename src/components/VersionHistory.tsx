import { Info } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { VERSIONS } from '@/lib/versions'
import { navRow } from '@/lib/utils'

export function VersionHistory() {
  const t = useT()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={navRow} aria-label={t('Version history')} title={t('Version history')}><Info className="size-4" /><span className="max-lg:hidden group-data-[min=true]/side:lg:hidden">{t('Version history')}</span></button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="max-h-[70vh] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto p-3">
        <h2 className="mb-2 px-1 text-sm font-medium">{t('Version history')} · {VERSIONS[0].v}</h2>
        <ul className="grid gap-1">
          {VERSIONS.map((x) => (
            <li key={x.v} className="grid grid-cols-[3rem_1fr] gap-x-2 rounded-lg px-1 py-1.5 text-sm">
              <span className="font-mono text-xs text-muted-foreground">{x.v}</span>
              <div><p>{t(x.note)}</p><p className="font-mono text-xs text-muted-foreground">{x.date}</p></div>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
