import { ListFilter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { transition } from '@/lib/utils'
import { useStore, type Filter } from '@/store'

const FIELDS: { k: 'project' | 'env' | 'tag'; label: string }[] = [{ k: 'project', label: 'Project' }, { k: 'env', label: 'Environment' }, { k: 'tag', label: 'Tag' }]

/** Project, environment and tag filters behind one button. */
export function FilterMenu() {
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  const setStoreFilter = useStore((s) => s.setFilter)
  const setFilter = (p: Partial<Filter>) => transition(() => setStoreFilter(p))
  const active = FIELDS.filter((f) => filter[f.k]).length
  const options = (k: keyof Filter) => [...new Set(tasks.flatMap((t) => (k === 'tag' ? t.tags : [t[k as 'project' | 'env']])).filter(Boolean))].sort()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="float h-9 rounded-xl bg-card" aria-label={active ? `Filter (${active})` : 'Filter'}>
          <ListFilter />Filter{active > 0 && <span className="font-mono text-xs">({active})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-72 gap-3">
        {FIELDS.map(({ k, label }) => (
          <label key={k} className="grid gap-1.5 text-sm">
            {label}
            <Select value={filter[k] || 'all'} onValueChange={(v) => setFilter({ [k]: v === 'all' ? '' : v })}>
              <SelectTrigger className="w-full" aria-label={label}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {options(k).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
        ))}
        <Button variant="ghost" className="justify-self-start rounded-lg" disabled={!active} onClick={() => setFilter({ project: '', env: '', tag: '' })}>Clear filters</Button>
      </PopoverContent>
    </Popover>
  )
}
