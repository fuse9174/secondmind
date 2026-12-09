import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { Check, Copy, Pin, PinOff, Plus, RotateCcw, Settings2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ExpandButton } from '@/components/ui/expand-button'
import { Hint } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Section } from '@/components/ui/section'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/lib/i18n'
import { canGo, daysToDeploy, newRelease, phaseAt, releaseNames, releaseNotes, releaseWarnings, scheduleTicks, type Warning } from '@/lib/releases'
import { STATUSES, type ReleaseConfig, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { releaseOf } from '@/lib/projects'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { ReleaseConfigDialog } from './ReleaseConfigDialog'
import { GoBadge, ReleasePicker } from './ReleasePicker'
import { ProjectBadge } from './TaskCard'
import { DueStamp, today } from './TaskCard'

const ORDER = ['dev', 'staging', 'prod']
const WARN: Record<Warning['kind'], string> = {
  late: 'Past its due date', blocked: 'Waiting on an open dependency', outside: 'Depends on work outside this release',
  uat: 'Not in progress after UAT started', after: 'Due after the deployment date', stale: 'Waiting too long', noenv: 'No environment set',
}
const day = (d: string) => format(parseISO(d), 'EEE, d MMM yyyy')

/** Dates of one release on a single scale: a time axis, one row per period (dates beside the name, never inside the bar), a diamond for deployment, a line for today. */
function Strip({ c, now }: { c: ReleaseConfig; now: string }) {
  const t = useT()
  const [hi, setHi] = useState<string | null>(null) // row under the pointer
  const dates = [c.deployDate, ...c.phases.flatMap((p) => [p.start, p.end])].filter(Boolean).sort()
  if (!dates.length) return null
  // today only joins the scale when it is near the schedule; months away it would squeeze every bar to one side
  const gap = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a))
  const showToday = gap(now, dates[0]) <= 14 && gap(dates.at(-1)!, now) <= 14
  const from = showToday && now < dates[0] ? now : dates[0]
  const to = showToday && now > dates.at(-1)! ? now : dates.at(-1)!
  const span = Math.max(1, differenceInCalendarDays(parseISO(to), parseISO(from)) + 1)
  const pct = (d: string) => (differenceInCalendarDays(parseISO(d), parseISO(from)) / span) * 100
  const rows = [...c.phases.filter((p) => p.start && p.end), ...(c.deployDate ? [{ id: 'deploy', name: 'Deployment', start: c.deployDate, end: c.deployDate }] : [])]
  const ticks = scheduleTicks(from, to)
  const multiYear = from.slice(0, 4) !== to.slice(0, 4)
  const fmt = (d: string) => format(parseISO(d), multiYear ? 'EEE, d MMM yyyy' : 'MM/dd')
  const L = 'relative col-start-1 flex min-h-11 min-w-0 flex-col justify-center px-3 py-1.5'
  return (
    <div className="grid gap-3" role="img" aria-label={t('Release schedule')}>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] overflow-hidden rounded-xl border border-section bg-card-raised sm:grid-cols-[12rem_minmax(0,1fr)]">
        <div aria-hidden className="col-start-1 row-start-1 border-r border-b bg-secondary/60" />
        <div aria-hidden className="pointer-events-none col-start-1 row-span-full row-start-1 border-r bg-secondary/40" />
        <div aria-hidden className="pointer-events-none relative col-start-2 row-span-full row-start-1">
          {ticks.filter((k) => pct(k.date) > 0.5).map((k) => <span key={k.date} className="absolute inset-y-0 border-l border-border" style={{ left: `${pct(k.date)}%` }} />)}
          {showToday && <span className="absolute inset-y-0 z-10 w-px bg-foreground/70" style={{ left: `${pct(now) + 50 / span}%` }} />}
        </div>
        <div aria-hidden className="relative col-start-2 row-start-1 h-7 border-b text-[11px] text-muted-foreground">
          {ticks.map((k) => <span key={k.date} className="absolute top-0 translate-x-1 font-mono whitespace-nowrap" style={{ left: `${pct(k.date)}%` }}>{k.label}</span>)}
          {showToday && <span className="absolute bottom-1 z-10 -translate-x-1/2 rounded-full bg-foreground px-2 py-0.5 text-[10px] leading-none text-background" style={{ left: `${pct(now) + 50 / span}%` }}>{t('Today')}</span>}
        </div>
        {rows.map((p, i) => {
          const deploy = p.id === 'deploy'
          const n = differenceInCalendarDays(parseISO(p.end), parseISO(p.start)) + 1
          const state = p.end < now ? 'past' : p.start <= now ? 'now' : 'next'
          return (
            <div key={p.id} className="contents">
              <div className={cn(L, 'z-[1] text-sm transition-colors', hi === p.id && 'bg-hover')} style={{ gridRow: i + 2 }} onMouseEnter={() => setHi(p.id)} onMouseLeave={() => setHi(null)}>
                {i < rows.length - 1 && <span aria-hidden className="absolute inset-x-0 bottom-0 border-b" />}
                <p className="font-medium break-words">{deploy ? t('Deployment') : p.name}</p>
                <p className="font-mono text-xs text-muted-foreground">{deploy ? fmt(p.start) : `${fmt(p.start)}${n > 1 ? ` – ${fmt(p.end)} · ${t('{n} days', { n })}` : ''}`}</p>
              </div>
              <div className={cn('relative col-start-2 min-h-11 transition-colors', hi === p.id && 'bg-hover')} style={{ gridRow: i + 2 }} onMouseEnter={() => setHi(p.id)} onMouseLeave={() => setHi(null)}>
                {i < rows.length - 1 && <span aria-hidden className="absolute inset-x-0 bottom-0 border-b" />}
                <Hint text={deploy ? `${t('Deployment')} · ${day(p.start)}` : `${p.name} · ${n > 1 ? `${day(p.start)} – ${day(p.end)} · ${t('{n} days', { n })}` : day(p.start)}`}>
                  {deploy
                    // clamp so the diamond is never cut by the card edge when the deployment is the first or last day
                    ? <span className={cn('absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-default bg-foreground transition-transform before:absolute before:-inset-2 before:content-[""]', hi === p.id && 'scale-150 ring-2 ring-primary')} style={{ left: `clamp(0.75rem, ${pct(p.start) + 50 / span}%, calc(100% - 0.75rem))` }} />
                    : <span className={cn('absolute top-1/2 h-4 -translate-y-1/2 cursor-default rounded-full transition-shadow before:absolute before:-inset-y-2 before:inset-x-0 before:content-[""]', state === 'past' && 'bg-muted-foreground/40', state === 'now' && 'bg-primary', state === 'next' && 'border-2 border-foreground/70 bg-card', hi === p.id && 'ring-2 ring-foreground')} style={{ left: `${pct(p.start)}%`, width: `${(n / span) * 100}%`, minWidth: 14 }} />}
                </Hint>
              </div>
            </div>
          )
        })}
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-muted-foreground/40" />{t('Done')}</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-primary" />{t('Current')}</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full border-2 border-foreground/70" />{t('Upcoming')}</span>
        <span>{day(from)} – {day(to)}</span>
      </p>
    </div>
  )
}

export function ReleasePanel({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const all = useStore((s) => s.tasks)
  const releases = useStore((s) => s.releases)
  const projects = useStore((s) => s.projects)
  const saveRelease = useStore((s) => s.saveRelease)
  const closeRelease = useStore((s) => s.closeRelease)
  const removeRelease = useStore((s) => s.removeRelease)
  const notify = useStore((s) => s.notify)
  const staleDays = useStore((s) => s.settings.staleDays)
  const now = today()
  const relOf = useMemo(() => (x: Task) => releaseOf(x, projects), [projects])
  // open releases first, closed ones after
  const names = useMemo(() => releaseNames(Object.values(projects).map((p) => p.release), releases).sort((a, b) => Number(!!releases[a]?.closedAt) - Number(!!releases[b]?.closedAt)), [projects, releases])
  const noneCount = tasks.filter((x) => !relOf(x)).length
  const hasNone = noneCount > 0
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const x of tasks) { const r = relOf(x); m[r] = (m[r] ?? 0) + 1 } return m }, [tasks, relOf])
  const pick = useStore((s) => s.releaseUi.pick)
  const setPick = (p: string | null) => useStore.getState().setReleaseUi({ pick: p })
  const sel = pick !== null && (pick === '' ? hasNone : names.includes(pick)) ? pick : names[0] ?? (hasNone ? '' : null)
  const pinned = useStore((s) => sel !== null && s.pinnedReleases.includes(sel))
  const togglePin = useStore((s) => s.togglePinRelease)
  const [cfg, setCfg] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [item, setItem] = useState('')

  const mine = sel === null ? [] : tasks.filter((x) => relOf(x) === sel)
  const c = sel ? releases[sel] : undefined
  const warnings = useMemo(() => (sel ? releaseWarnings(mine, sel, c, all, now, staleDays, relOf) : []), [mine, sel, c, all, now, staleDays, relOf])
  const ok = canGo(warnings)
  const closed = !!c?.closedAt
  const openN = mine.filter((x) => x.status !== 'done').length
  const close = () => { if (!sel) return; if (openN > 0 && !confirm(t('{n} tasks are still open. Close anyway?', { n: openN }))) return; setPick(sel); closeRelease(sel, true) }
  const doneN = mine.filter((x) => x.status === 'done').length
  const left = daysToDeploy(c ?? { deployDate: '' }, now)
  const phase = c ? phaseAt(c, now) : null
  const envs = [...new Set(mine.map((x) => x.env || '—'))].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b))
  const notes = sel ? releaseNotes(mine, sel) : ''
  const put = (p: Partial<ReleaseConfig>) => sel && c && saveRelease(sel, { ...c, ...p })
  const addRelease = () => {
    const n = newName.trim()
    if (!n) return
    if (!releases[n]) saveRelease(n, newRelease())
    setPick(n); setAdding(false); setNewName('')
  }
  const copy = () => { navigator.clipboard?.writeText(notes); notify(t('Copied release notes for {name}', { name: sel ?? '' })) }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {sel !== null && <ReleasePicker names={names} releases={releases} sel={sel} counts={counts} noneCount={noneCount} now={now} onPick={setPick} />}
        {adding ? (
          <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); addRelease() }}>
            <Input autoFocus className="h-9 w-36" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('Release name')} aria-label={t('Release name')} />
            <Button type="submit" size="sm" className="h-9 rounded-xl">{t('Add')}</Button>
            <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={t('Cancel')} onClick={() => setAdding(false)}><X className="size-4" /></Button>
          </form>
        ) : <Button variant="ghost" size="sm" className="h-9 rounded-xl" onClick={() => setAdding(true)}><Plus />{t('New release')}</Button>}
      </div>

      {sel === null && <p className="float panel rounded-2xl border border-section p-10 text-center text-sm text-muted-foreground">{t('No releases yet. Give a task a release, or choose New release.')}</p>}

      {sel !== null && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section card className="lg:col-span-2" title={<span className="inline-flex items-center gap-2">{sel || t('No release')}<GoBadge go={c?.go} /></span>} count={mine.length} action={sel ? <span className="flex flex-wrap gap-2">{closed ? <ExpandButton icon={<RotateCcw />} label={t('Reopen')} onClick={() => { setPick(sel); closeRelease(sel, false) }} /> : <ExpandButton icon={<Check />} label={t('Close release')} onClick={close} />}<ExpandButton icon={pinned ? <PinOff /> : <Pin />} label={t(pinned ? 'Unpin' : 'Pin')} aria-pressed={pinned} onClick={() => togglePin(sel)} /><ExpandButton icon={<Settings2 />} label={t('Configure')} disabled={closed} onClick={() => setCfg(true)} /></span> : undefined}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">{t('Deployment')}</dt><dd className="mt-0.5 font-medium">{c?.deployDate ? day(c.deployDate) : t('No deployment date')}{!closed && left !== null && <span className={cn('block font-mono text-xs font-normal', left < 0 ? 'text-muted-foreground' : left <= 3 ? 'text-destructive' : 'text-muted-foreground')}>{left < 0 ? t('deployed {n} days ago', { n: -left }) : left === 0 ? t('deploys today') : t('deploys in {n} days', { n: left })}</span>}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{closed ? t('Released') : t('Now')}</dt><dd className="mt-0.5 font-medium">{closed ? day(c!.closedAt) : phase ? phase.name : '—'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t('Progress')}</dt><dd className="mt-0.5 font-medium">{doneN} / {mine.length}<span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">{mine.length ? Math.round((doneN / mine.length) * 100) : 0}%</span></dd></div>
              <div><dt className="text-xs text-muted-foreground">{t('Projects')}</dt><dd className="mt-0.5 flex flex-wrap gap-1">{Object.entries(projects).filter(([, pr]) => pr.release === sel).map(([n]) => <ProjectBadge key={n} project={n} />)}{!Object.values(projects).some((pr) => pr.release === sel) && '—'}</dd></div>
            </dl>
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={doneN} aria-valuemax={mine.length}><div className="h-full bg-emerald-600" style={{ width: `${mine.length ? (doneN / mine.length) * 100 : 0}%` }} /></div>
            {c ? <Strip c={c} now={now} /> : sel ? <Button variant="outline" className="justify-self-start rounded-xl" onClick={() => setCfg(true)}>{t('Set deployment date and periods')}</Button> : null}
          </Section>

          <Section card title={t('Warnings')} count={warnings.length}>
            {warnings.length === 0 ? <p className="text-sm text-muted-foreground">{t('Nothing in the way.')}</p> : (
              <div className="grid max-h-72 gap-3 overflow-y-auto">
                {(Object.keys(WARN) as Warning['kind'][]).map((k) => {
                  const list = warnings.filter((w) => w.kind === k)
                  return list.length ? (
                    <div key={k}>
                      <h4 className="mb-1 text-xs text-muted-foreground">{t(WARN[k])}<Count n={list.length} /></h4>
                      <ul>{list.map((w) => <li key={w.task.id}><button onClick={() => onOpen(w.task)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover-row"><span className="min-w-0 flex-1 truncate">{w.task.title}</span><DueStamp task={w.task} /></button></li>)}</ul>
                    </div>
                  ) : null
                })}
              </div>
            )}
          </Section>

          <Section card title={t('By environment')}>
            <ul className="grid gap-1.5 text-sm">
              {envs.map((e) => {
                const l = mine.filter((x) => (x.env || '—') === e); const d = l.filter((x) => x.status === 'done').length
                return <li key={e} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3"><span className="truncate">{e}</span><div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-emerald-600" style={{ width: `${(d / l.length) * 100}%` }} /></div><span className="font-mono text-xs text-muted-foreground">{d}/{l.length}</span></li>
              })}
              {envs.length === 0 && <li className="text-muted-foreground">{t('Nothing here')}</li>}
            </ul>
            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {STATUSES.map((s) => { const n = mine.filter((x) => x.status === s.id).length; return n ? <li key={s.id} className="flex items-center gap-1.5"><span className={cn('size-1.5 rounded-full', s.dot)} />{t(s.label)}<span className="font-mono">({n})</span></li> : null })}
            </ul>
          </Section>

          {c && sel && (
            <>
              <Section card title={t('Ready to deploy')}>
                <fieldset disabled={closed} className="contents">
                <ul className="grid gap-1.5">
                  {c.approvals.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={a.done} aria-label={a.label} onCheckedChange={(v) => put({ approvals: c.approvals.map((x) => (x.id === a.id ? { ...x, done: !!v } : x)) })} />
                      <span className={cn('min-w-0 flex-1 truncate', a.done && 'text-muted-foreground')}>{a.label}</span>
                      <Button variant="ghost" size="icon" className="size-7" aria-label={t('Remove {name}', { name: a.label })} onClick={() => put({ approvals: c.approvals.filter((x) => x.id !== a.id) })}><X className="size-3.5" /></Button>
                    </li>
                  ))}
                </ul>
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (item.trim()) { put({ approvals: [...c.approvals, { id: crypto.randomUUID(), label: item.trim(), done: false }] }); setItem('') } }}>
                  <Input className="h-9" value={item} onChange={(e) => setItem(e.target.value)} placeholder={t('Add a sign-off or check')} aria-label={t('Add a sign-off or check')} />
                  <Button type="submit" variant="outline" size="icon" className="size-9" aria-label={t('Add')}><Plus className="size-4" /></Button>
                </form>
                <label className="grid gap-1 text-sm">{t('Rollback plan')}
                  <Textarea rows={3} value={c.rollback} onChange={(e) => put({ rollback: e.target.value })} placeholder={t('How to undo this release if it fails')} />
                </label>
                <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                  <span className="text-sm font-medium">{t('Go / No-go')}</span>
                  <div role="radiogroup" aria-label={t('Go / No-go')} className="inline-flex rounded-xl border p-0.5">
                    {(['go', 'nogo'] as const).map((k) => (
                      <button key={k} role="radio" aria-checked={c.go === k} onClick={() => { if (c.go === k) return put({ go: '' }); if (k === 'go' && !ok && !confirm(t('Blocking warnings remain. Mark Go anyway?'))) return; put({ go: k }) }}
                        className={cn('h-8 rounded-lg px-3 text-sm', c.go === k ? (k === 'go' ? 'bg-emerald-700 text-white' : 'bg-destructive text-white') : 'text-muted-foreground hover:bg-hover')}>{k === 'go' ? t('Go') : t('No-go')}</button>
                    ))}
                  </div>
                  <span className="w-full text-xs text-muted-foreground sm:w-auto">{t('A note for your team. It does not block anything.')} {c.go === 'go' && !ok ? t('Go, overridden: blocking warnings remain') : ok ? t('No blocking warnings') : t('Blocking warnings remain')}</span>
                </div>
                {(!c.rollback.trim() || c.approvals.some((a) => !a.done)) && <p className="text-xs text-muted-foreground">{[!c.rollback.trim() && t('No rollback plan yet'), c.approvals.some((a) => !a.done) && t('{n} sign-offs open', { n: c.approvals.filter((a) => !a.done).length })].filter(Boolean).join(' · ')}</p>}
                </fieldset>
              </Section>

              <Section card title={t('Release notes')} action={<Button variant="ghost" size="sm" className="h-7 rounded-lg" onClick={copy}><Copy />{t('Copy')}</Button>}>
                <Textarea readOnly rows={10} aria-label={t('Release notes')} value={notes} onFocus={(e) => e.currentTarget.select()} className="max-h-72 resize-none font-mono text-xs" />
                <p className="text-xs text-muted-foreground">{t('Made from the finished tasks of this release.')}</p>
              </Section>
            </>
          )}

          <Section card className="lg:col-span-2" title={t('Tasks')} count={mine.length}>
            <ul className="max-h-80 overflow-y-auto">
              {[...mine].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due || '9').localeCompare(b.due || '9')).map((x) => (
                <li key={x.id}><button onClick={() => onOpen(x)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover-row">
                  <span className={cn('size-2 shrink-0 rounded-full', STATUSES.find((s) => s.id === x.status)!.dot)} />
                  <span className={cn('min-w-0 flex-1 truncate', x.status === 'done' && 'text-muted-foreground line-through')}>{x.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{[x.project, x.env].filter(Boolean).join(' · ')}</span><DueStamp task={x} />
                </button></li>
              ))}
            </ul>
          </Section>
        </div>
      )}

      {cfg && sel && <ReleaseConfigDialog key={sel} name={sel} value={c ?? newRelease()} exists={!!c} onSave={(v) => { saveRelease(sel, v); setCfg(false) }} onDelete={() => { removeRelease(sel); setCfg(false) }} onClose={() => setCfg(false)} />}
    </div>
  )
}
