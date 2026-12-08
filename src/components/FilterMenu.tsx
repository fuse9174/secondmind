import { ListFilter, Folder, Rocket, Server, Tag, UserRound, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn, transition } from '@/lib/utils'
import { useStore, type Filter } from '@/store'
import { useT } from '@/lib/i18n'

type Key = 'project' | 'env' | 'release' | 'tag' | 'assignee'
const FIELDS: { k: Key; label: string; Icon: LucideIcon }[] = [{ k: 'project', label: 'Project', Icon: Folder }, { k: 'env', label: 'Environment', Icon: Server }, { k: 'release', label: 'Release', Icon: Rocket }, { k: 'tag', label: 'Tag', Icon: Tag }, { k: 'assignee', label: 'Assignee', Icon: UserRound }]

/** Project, environment and tag filters behind one button. */
export function FilterMenu() {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  const setStoreFilter = useStore((s) => s.setFilter)
  const setFilter = (p: Partial<Filter>) => transition(() => setStoreFilter(p))
  const active = FIELDS.filter((f) => filter[f.k]).length
  const projects = useStore((s) => s.projects)
  const options = (k: keyof Filter) => [...new Set(k === 'release' ? Object.values(projects).map((p) => p.release) : tasks.flatMap((t) => (k === 'tag' ? t.tags : [t[k as 'project' | 'env' | 'assignee']])).filter(Boolean))].filter(Boolean).sort()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="float h-9 rounded-xl bg-card" aria-label={active ? `${t('Filter')} (${active})` : t('Filter')}>
          <ListFilter />{t('Filter')}{active > 0 && <span className="grid size-5 place-items-center rounded-full bg-foreground font-mono text-[11px] text-background">{active}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-80 gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{t('Filters')}</p>
          <Button variant="ghost" size="sm" className="-mr-1 h-7 rounded-lg px-2 text-xs text-muted-foreground" disabled={!active} onClick={() => setFilter({ project: '', env: '', release: '', tag: '', assignee: '' })}>{t('Clear filters')}</Button>
        </div>
        <div className="grid gap-1 border-t pt-3">
          {FIELDS.map(({ k, label, Icon }) => (
            <label key={k} className="grid h-9 grid-cols-[minmax(0,1fr)_10rem] items-center gap-3 text-sm">
              <span className={cn('flex min-w-0 items-center gap-2.5', filter[k] ? 'font-medium' : 'text-muted-foreground')}>
                <Icon className="size-4 shrink-0" aria-hidden />{t(label)}{filter[k] && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />}
              </span>
              <Select value={filter[k] || 'all'} onValueChange={(v) => setFilter({ [k]: v === 'all' ? '' : v })}>
                <SelectTrigger size="sm" className={cn('h-8 w-full rounded-lg', !filter[k] && 'text-muted-foreground')} aria-label={t(label)}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('All')}</SelectItem>
                  {options(k).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
