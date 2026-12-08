import { Info } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { VERSIONS } from '@/lib/versions'
import { navLabel, navRow } from '@/lib/utils'

/** What the app is, who made it, and the last three changes. */
export function About() {
  const t = useT()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={navRow} aria-label={t('About')} title={t('About')}><Info className="size-4 shrink-0" /><span className={navLabel}>{t('About')}</span></button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="grid w-80 max-w-[calc(100vw-2rem)] grid-cols-[minmax(0,1fr)] gap-3 p-3">
        <div className="px-1">
          <h2 className="flex items-baseline gap-2 text-sm font-medium">{t('Tracker kits')}<span className="font-mono text-xs text-muted-foreground">{VERSIONS[0].v}</span></h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('A single-user task tracker. Everything stays in this browser.')}</p>
          <p className="mt-2 text-sm">{t('Made by Orange Cat')} 🐈</p>
        </div>
        <div className="border-t pt-2">
          <h3 className="mb-1 px-1 text-xs font-medium text-muted-foreground">{t('Recent changes')}</h3>
          <ul className="grid gap-1">
            {VERSIONS.slice(0, 3).map((x) => (
              <li key={x.v} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 rounded-lg px-1 py-1.5 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{x.v}</span>
                <div><p className="break-words">{t(x.note)}</p><p className="font-mono text-xs text-muted-foreground">{x.date}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}
