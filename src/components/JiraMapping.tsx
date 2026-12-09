import { Plus, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEFAULT_MAP, JIRA_SOURCES, JIRA_TARGETS, resolveMap, type JiraMap, type JiraTarget } from '@/lib/jira'
import { useT } from '@/lib/i18n'
import { STATUSES, type Priority, type Status } from '@/lib/types'
import { useStore } from '@/store'

const PRIORITIES: { id: Priority | 'none'; label: string }[] = [{ id: 'high', label: 'High' }, { id: 'low', label: 'Low' }, { id: 'none', label: 'None' }]
const pick = 'h-8 w-full min-w-0'

/** Which app field each Jira field fills, and which app status or priority each Jira name means. Empty value lists keep the built-in rules. */
export function JiraMapping() {
  const t = useT()
  const jira = useStore((s) => s.settings.jira) ?? { site: '', email: '', token: '' }
  const setSettings = useStore((s) => s.setSettings)
  const map = resolveMap(jira.map)
  const [st, setSt] = useState(''), [pr, setPr] = useState('')
  const save = (m: JiraMap) => setSettings({ jira: { ...jira, map: m } })
  const del = (k: 'status' | 'priority', name: string) => { const { [name]: _, ...rest } = map[k]; save({ ...map, [k]: rest }) }
  const valueRow = (k: 'status' | 'priority', name: string, value: string, opts: { id: string; label: string }[], set: (v: string) => void) => (
    <li key={name} className="flex items-center gap-1.5">
      <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
      <Select value={value} onValueChange={set}><SelectTrigger className="h-8 w-36" aria-label={`${name} → ${k}`}><SelectValue /></SelectTrigger><SelectContent>{opts.map((o) => <SelectItem key={o.id} value={o.id}>{t(o.label)}</SelectItem>)}</SelectContent></Select>
      <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`${t('Remove')} ${name}`} onClick={() => del(k, name)}><X className="size-4" /></Button>
    </li>
  )
  return (
    <details className="group rounded-lg border border-section p-2 text-sm">
      <summary className="cursor-pointer select-none font-medium">{t('Field mapping')}</summary>
      <div className="mt-3 grid gap-4">
        <p className="text-xs text-muted-foreground">{t('Choose where each Jira field goes. Status and priority names you list here override the built-in rules.')}</p>
        <div className="grid gap-1.5">
          {JIRA_SOURCES.map((s) => (
            <label key={s.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
              <span className="truncate text-xs text-muted-foreground">{t('Jira')} {t(s.label).toLowerCase()}</span>
              <Select value={map.targets[s.id]} onValueChange={(v) => save({ ...map, targets: { ...map.targets, [s.id]: v as JiraTarget } })}><SelectTrigger className={pick} aria-label={`${t('Jira')} ${s.label}`}><SelectValue /></SelectTrigger><SelectContent>{JIRA_TARGETS.map((x) => <SelectItem key={x.id} value={x.id}>{t(x.label)}</SelectItem>)}</SelectContent></Select>
            </label>
          ))}
        </div>
        <div className="grid gap-1.5">
          <h4 className="text-xs font-medium">{t('Status names')}</h4>
          <ul className="grid gap-1.5">{Object.entries(map.status).map(([n, v]) => valueRow('status', n, v, STATUSES, (x) => save({ ...map, status: { ...map.status, [n]: x as Status } })))}</ul>
          <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const n = st.trim().toLowerCase(); if (n) { save({ ...map, status: { ...map.status, [n]: map.status[n] ?? 'backlog' } }); setSt('') } }}>
            <Input className="h-8" value={st} onChange={(e) => setSt(e.target.value)} placeholder={t('Jira status, e.g. In review')} aria-label={t('Jira status name')} />
            <Button type="submit" variant="outline" size="icon" className="size-8 shrink-0" aria-label={t('Add status')}><Plus className="size-4" /></Button>
          </form>
        </div>
        <div className="grid gap-1.5">
          <h4 className="text-xs font-medium">{t('Priority names')}</h4>
          <ul className="grid gap-1.5">{Object.entries(map.priority).map(([n, v]) => valueRow('priority', n, v || 'none', PRIORITIES, (x) => save({ ...map, priority: { ...map.priority, [n]: x === 'none' ? '' : (x as Priority) } })))}</ul>
          <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const n = pr.trim().toLowerCase(); if (n) { save({ ...map, priority: { ...map.priority, [n]: map.priority[n] ?? 'low' } }); setPr('') } }}>
            <Input className="h-8" value={pr} onChange={(e) => setPr(e.target.value)} placeholder={t('Jira priority, e.g. Critical')} aria-label={t('Jira priority name')} />
            <Button type="submit" variant="outline" size="icon" className="size-8 shrink-0" aria-label={t('Add priority')}><Plus className="size-4" /></Button>
          </form>
        </div>
        <Button type="button" variant="ghost" size="sm" className="h-8 justify-self-start rounded-lg" onClick={() => save(DEFAULT_MAP)}><RotateCcw />{t('Reset to default')}</Button>
      </div>
    </details>
  )
}
