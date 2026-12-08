import { useMemo, useState } from 'react'
import { ChevronRight, CircleCheck, Hourglass, Lock, Rocket, TriangleAlert } from 'lucide-react'
import { Section } from '@/components/ui/section'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isBlocked, isStale } from '@/lib/tasks'
import { STATUSES, type Task } from '@/lib/types'
import { cn, transition } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { ReleasePanel } from './ReleasePanel'
import { DueStamp, ProjectBadge, today } from './TaskCard'
import { useT } from '@/lib/i18n'

const ORDER = ['dev', 'staging', 'prod']
const NONE = '(none)'

/** One column per environment: how far each is, and whether prod can go. */
export function Releases({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const { mode } = useStore((s) => s.releaseUi)
  const setReleaseUi = useStore((s) => s.setReleaseUi)
  return (
    <section className="grid gap-4">
      <Tabs value={mode} onValueChange={(v) => transition(() => setReleaseUi({ mode: v as 'release' | 'env' }))} className="justify-self-start">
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

  const stateOf = (list: Task[]) => (list.every((x) => x.status === 'done') ? 'Done' : list.some((x) => x.status !== 'backlog') ? 'In progress' : 'Not started')
  const open = [...notDone, ...blockers]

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
        <span className="font-mono text-xs text-muted-foreground">{t('{n} tasks in scope', { n: tasks.length })}</span>
      </div>

      <Section card className="grid-cols-[minmax(0,1fr)]" data-testid="ready" title={<span className="inline-flex items-center gap-2">{ready ? <CircleCheck className="size-4 text-emerald-600" aria-hidden /> : prod.length === 0 ? <Rocket className="size-4 text-muted-foreground" aria-hidden /> : <TriangleAlert className="size-4 text-q3-dot" aria-hidden />}{t('Prod readiness')}</span>}>
        <p className="text-sm">
          {prod.length === 0 ? t('Nothing planned for prod in this scope.')
            : ready ? t('Ready for prod: everything in prod is done')
            : `${t('Not ready for prod')}: ${t('{n} open in prod', { n: notDone.length })}${blockers.length ? `, ${t('{n} open elsewhere that prod depends on', { n: blockers.length })}` : ''}`}
        </p>
        {open.length > 0 && (
          <ul className="grid max-h-64 grid-cols-[minmax(0,1fr)] gap-0.5 overflow-y-auto">
            {open.map((k) => (
              <li key={k.id}>
                <button onClick={() => onOpen(k)} className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover-row">
                  <ProjectBadge project={k.project} />
                  <span className="min-w-0 flex-1 truncate">{k.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{k.env || t('No environment')}</span>
                  <DueStamp task={k} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {envs.length === 0 && <p className="float rounded-2xl border border-section bg-card p-10 text-center text-sm text-muted-foreground">{t('No tasks in this scope.')}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
        {envs.map((env, n) => {
          const list = tasks.filter((x) => (x.env || NONE) === env)
          const done = list.filter((x) => x.status === 'done').length
          const sorted = [...list].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due || '9').localeCompare(b.due || '9'))
          const state = stateOf(list)
          return (
            <div key={env} className="relative min-w-0">
              <Section card aria-label={env} className="h-[28rem] content-start gap-3">
                <header className="grid gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-medium">{env === NONE ? t('No environment') : env}<Count n={list.length} /></h2>
                    <span className={cn('ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-[11px] leading-none font-medium', state === 'Done' ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400' : state === 'In progress' ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground')}>{t(state)}</span>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('Done')}</p>
                    <p className="font-medium">{done} / {list.length}<span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">{list.length ? Math.round((done / list.length) * 100) : 0}%</span></p>
                  </div>
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-secondary" role="img" aria-label={STATUSES.map((s) => `${t(s.label)} ${list.filter((x) => x.status === s.id).length}`).join(', ')}>
                    {STATUSES.map((s) => { const c = list.filter((x) => x.status === s.id).length; return c ? <span key={s.id} className="h-full" style={{ width: `${(c / list.length) * 100}%`, background: s.hex }} /> : null })}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {STATUSES.map((s) => {
                      const c = list.filter((x) => x.status === s.id).length
                      return c ? <span key={s.id} className="flex items-center gap-1.5"><span className="size-1.5 rounded-full" style={{ background: s.hex }} />{t(s.label)}<span className="font-mono">({c})</span></span> : null
                    })}
                  </div>
                </header>
                <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto border-t pt-2 [scrollbar-gutter:stable]">
                  {sorted.map((k) => (
                    <li key={k.id}>
                      <button onClick={() => onOpen(k)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-sm hover-row">
                        <ProjectBadge project={k.project} className="max-w-[5rem]" />
                        <span className={cn('min-w-0 flex-1 truncate', k.status === 'done' && 'text-muted-foreground line-through')}>{k.title}</span>
                        {isStale(k, staleDays, now) && <Hourglass className="size-3.5 shrink-0 text-q3-dot" aria-label={t('Waiting too long')} />}
                        {isBlocked(k, all) && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label={t('Blocked')} />}
                        <DueStamp task={k} />
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
              {n % 3 !== 2 && n < envs.length - 1 && <ChevronRight aria-hidden className="absolute top-1/2 -right-4 z-[1] hidden size-4 -translate-y-1/2 text-muted-foreground xl:block" />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
