import { ListFilter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { transition } from '@/lib/utils'
import { useStore, type Filter } from '@/store'
import { useT } from '@/lib/i18n'
import { TYPES } from '@/lib/types'

type Key = 'project' | 'env' | 'release' | 'tag' | 'assignee' | 'type'
const FIELDS: { k: Key; label: string }[] = [{ k: 'project', label: 'Project' }, { k: 'env', label: 'Environment' }, { k: 'release', label: 'Release' }, { k: 'tag', label: 'Tag' }, { k: 'assignee', label: 'Assignee' }, { k: 'type', label: 'Type' }]

/** Project, environment and tag filters behind one button. */
export function FilterMenu() {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  const setStoreFilter = useStore((s) => s.setFilter)
  const setFilter = (p: Partial<Filter>) => transition(() => setStoreFilter(p))
  const active = FIELDS.filter((f) => filter[f.k]).length
  const projects = useStore((s) => s.projects)
  const options = (k: keyof Filter) => [...new Set(k === 'release' ? Object.values(projects).map((p) => p.release) : tasks.flatMap((t) => (k === 'tag' ? t.tags : [t[k as 'project' | 'env' | 'assignee' | 'type']])).filter(Boolean))].filter(Boolean).sort()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="float h-9 rounded-xl bg-card" aria-label={active ? `${t('Filter')} (${active})` : t('Filter')}>
          <ListFilter />{t('Filter')}{active > 0 && <span className="font-mono text-xs">({active})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-72 gap-3">
        {FIELDS.map(({ k, label }) => (
          <label key={k} className="grid gap-1.5 text-sm">
            {t(label)}
            <Select value={filter[k] || 'all'} onValueChange={(v) => setFilter({ [k]: v === 'all' ? '' : v })}>
              <SelectTrigger className="w-full" aria-label={t(label)}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All')}</SelectItem>
                {options(k).map((o) => <SelectItem key={o} value={o}>{k === 'type' ? t(TYPES.find((x) => x.id === o)?.label ?? o) : o}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
        ))}
        <Button variant="ghost" className="justify-self-start rounded-lg" disabled={!active} onClick={() => setFilter({ project: '', env: '', release: '', tag: '', assignee: '', type: '' })}>{t('Clear filters')}</Button>
      </PopoverContent>
    </Popover>
  )
}
