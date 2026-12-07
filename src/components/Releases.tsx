import { useMemo, useState } from 'react'
import { Hourglass, Lock } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isBlocked, isStale } from '@/lib/tasks'
import { STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { ReleasePanel } from './ReleasePanel'
import { DueStamp, today } from './TaskCard'
import { useT } from '@/lib/i18n'

const ORDER = ['dev', 'staging', 'prod']
const NONE = '(none)'

/** One column per environment: how far each is, and whether prod can go. */
export function Releases({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const [mode, setMode] = useState<'release' | 'env'>('release')
  return (
    <section className="grid gap-4">
      <Tabs value={mode} onValueChange={(v) => transition(() => setMode(v as 'release' | 'env'))} className="justify-self-start">
        <TabsList><TabsTrigger value="release">{t('By release')}</TabsTrigger><TabsTrigger value="env">{t('By environment')}</TabsTrigger></TabsList>
      </Tabs>
      {mode === 'release' ? <ReleasePanel onOpen={onOpen} /> : <EnvView onOpen={onOpen} />}
    </section>
  )
}

function EnvView({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const visible = useVisible()
  const all = useStore((s) => s.tasks)
  const staleDays = useStore((s) => s.settings.staleDays)
  const [scope, setScope] = useState('all') // all | p:<project> | t:<tag>
  const now = today()
  const options = useMemo(() => ({
    projects: [...new Set(visible.map((t) => t.project).filter(Boolean))].sort(),
    tags: [...new Set(visible.flatMap((t) => t.tags))].sort(),
  }), [visible])
  const tasks = visible.filter((t) => scope === 'all' || (scope.startsWith('p:') ? t.project === scope.slice(2) : t.tags.includes(scope.slice(2))))
  const envs = [...new Set(tasks.map((t) => t.env || NONE))].sort((a, b) => {
    const rank = (e: string) => (ORDER.includes(e) ? ORDER.indexOf(e) : e === NONE ? 99 : 50)
    return rank(a) - rank(b) || a.localeCompare(b)
  })
  const prod = tasks.filter((t) => t.env === 'prod')
  const notDone = prod.filter((t) => t.status !== 'done')
  const blockers = tasks.filter((t) => t.env !== 'prod' && t.status !== 'done' && prod.some((p) => p.dependsOn.includes(t.id)))
  const ready = prod.length > 0 && notDone.length === 0 && blockers.length === 0

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={scope} onValueChange={(v) => transition(() => setScope(v))}>
          <SelectTrigger className="h-9 w-56" aria-label={t('Release scope')}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All tasks')}</SelectItem>
            {options.projects.map((p) => <SelectItem key={p} value={`p:${p}`}>{t('Project')} · {p}</SelectItem>)}
            {options.tags.map((g) => <SelectItem key={g} value={`t:${g}`}>{t('Tag')} · #{g}</SelectItem>)}
          </SelectContent>
        </Select>
        {prod.length > 0 && (
          <p className={cn('rounded-xl border px-3 py-1.5 text-sm', ready ? 'border-emerald-600/40 bg-emerald-600/10' : 'bg-card')} data-testid="ready">
            {ready ? 'Ready for prod: everything in prod is done' : `Not ready for prod: ${notDone.length} open in prod${blockers.length ? `, ${blockers.length} open elsewhere that prod depends on` : ''}`}
          </p>
        )}
      </div>
      {envs.length === 0 && <p className="float rounded-2xl border border-section bg-card p-10 text-center text-sm text-muted-foreground">{t('No tasks in this scope.')}</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {envs.map((env) => {
          const list = tasks.filter((t) => (t.env || NONE) === env)
          const done = list.filter((t) => t.status === 'done').length
          const sorted = [...list].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due || '9').localeCompare(b.due || '9'))
          return (
            <section key={env} className="float flex h-[26rem] flex-col rounded-2xl border border-section bg-card p-4" aria-label={env}>
              <header className="mb-3">
                <div className="flex items-baseline gap-2">
                  <h2 className="font-medium">{env === NONE ? 'No environment' : env}<Count n={list.length} /></h2>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{done} done</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={done} aria-valuemax={list.length}>
                  <div className="h-full bg-emerald-600" style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {STATUSES.map((s) => {
                    const n = list.filter((t) => t.status === s.id).length
                    return n ? <span key={s.id} className="flex items-center gap-1.5"><span className={cn('size-1.5 rounded-full', s.dot)} />{t(s.label)}<span className="font-mono">({n})</span></span> : null
                  })}
                </div>
              </header>
              <ul className="min-h-0 flex-1 overflow-y-auto p-1 [scrollbar-gutter:stable]">
                {sorted.map((k) => (
                  <li key={k.id}>
                    <button onClick={() => onOpen(k)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover-row">
                      <span className={cn('size-2 shrink-0 rounded-full', STATUSES.find((s) => s.id === k.status)!.dot)} />
                      <span className={cn('min-w-0 flex-1 truncate', k.status === 'done' && 'text-muted-foreground line-through')}>{k.title}</span>
                      {isStale(k, staleDays, now) && <Hourglass className="size-3.5 shrink-0 text-q3-dot" aria-label={t('Waiting too long')} />}
                      {isBlocked(k, all) && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label={t('Blocked')} />}
                      <DueStamp task={k} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </section>
  )
}
