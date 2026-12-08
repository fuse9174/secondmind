import { Mail, Pencil, Phone, Plus, Settings2, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { blankContact, byPerson, groupByTeam, peopleOf } from '@/lib/contacts'
import { useT } from '@/lib/i18n'
import type { Contact, Task } from '@/lib/types'
import { fd } from '@/lib/utils'
import { useStore } from '@/store'
import { Count } from './Count'
import { DueStamp, StatusChip } from './TaskCard'

function ContactDialog({ name, onClose }: { name: string | null; onClose: () => void }) {
  const t = useT()
  const contacts = useStore((s) => s.contacts)
  const tasks = useStore((s) => s.tasks)
  const { saveContact, renameContact, removeContact } = useStore()
  const isNew = name === ''
  const [title, setTitle] = useState(name ?? '')
  const [c, setC] = useState<Contact>(name ? contacts[name] ?? blankContact() : blankContact())
  const set = (k: keyof Contact, v: string) => setC((x) => ({ ...x, [k]: v }))
  const teams = useMemo(() => [...new Set(Object.values(contacts).map((x) => x.team).filter(Boolean))].sort(), [contacts])
  const n = title.trim()
  const named = tasks.some((x) => x.assignee.trim() === n || x.stakeholder.trim() === n || x.approver.trim() === n)
  const taken = n !== name && (!!contacts[n] || named)
  const ok = n !== '' && !taken
  const save = () => {
    if (!ok) return
    if (name && n !== name) renameContact(name, n)
    saveContact(n, { role: c.role.trim(), team: c.team.trim(), email: c.email.trim(), phone: c.phone.trim() })
    onClose()
  }
  const field = 'grid gap-1.5'
  return (
    <Dialog open={name !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>{isNew ? t('New contact') : t('Edit contact')}</DialogTitle></DialogHeader>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          <div className={field}><Label htmlFor="ct-name">{t('Name')}</Label><Input id="ct-name" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={taken} />{taken && <p className="text-xs text-destructive">{t('This person already exists')}</p>}</div>
          <div className={field}><Label htmlFor="ct-role">{t('Role')}</Label><Input id="ct-role" value={c.role} onChange={(e) => set('role', e.target.value)} placeholder={t('e.g. Product manager')} /></div>
          <div className={field}>
            <Label htmlFor="ct-team">{t('Team')}</Label>
            <Input id="ct-team" list="ct-teams" value={c.team} onChange={(e) => set('team', e.target.value)} placeholder={t('Pick one or type a new team')} />
            <datalist id="ct-teams">{teams.map((x) => <option key={x} value={x} />)}</datalist>
          </div>
          <div className={field}><Label htmlFor="ct-mail">{t('Email')}</Label><Input id="ct-mail" type="email" value={c.email} onChange={(e) => set('email', e.target.value)} /></div>
          <div className={field}><Label htmlFor="ct-phone">{t('Phone')}</Label><Input id="ct-phone" type="tel" value={c.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <DialogFooter className="sm:justify-between">
            {name && contacts[name] ? <Button type="button" variant="ghost" className="rounded-xl text-destructive hover:text-destructive" onClick={() => { removeContact(name); onClose() }}><Trash2 />{t('Remove details')}</Button> : <span />}
            <Button type="submit" disabled={!ok} className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type Tab = 'assigned' | 'requested' | 'approves' | 'done'
const TAB_LABEL: Record<Tab, string> = { assigned: 'Assigned', requested: 'Requested', approves: 'Approves', done: 'Done' }

/** Read-only card for one person: contact info, then the tasks tied to them. */
function PersonDialog({ name, tab: first, onClose, onEdit, onOpen }: { name: string; tab: Tab; onClose: () => void; onEdit: () => void; onOpen: (t: Task) => void }) {
  const t = useT()
  const cfg = useStore((s) => s.contacts[name])
  const tasks = useStore((s) => s.tasks)
  const w = useMemo(() => byPerson(tasks, name), [tasks, name])
  const [tab, setTab] = useState<Tab>(first)
  const list = w[tab]
  const meta = [cfg?.role, cfg?.team].filter(Boolean).join(' · ')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {cfg?.email && <a className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline" href={`mailto:${cfg.email}`}><Mail className="size-4" />{cfg.email}</a>}
          {cfg?.phone && <a className="inline-flex items-center gap-1.5 font-mono text-xs underline-offset-4 hover:text-foreground hover:underline" href={`tel:${cfg.phone.replace(/[^\d+]/g, '')}`}><Phone className="size-4" />{cfg.phone}</a>}
          {!cfg && <span>{t('Not configured')}</span>}
          <Button variant="outline" size="sm" className="ml-auto rounded-xl" onClick={onEdit}><Pencil />{t('Edit contact')}</Button>
        </div>
        <section aria-label={t('Related tasks')} className="grid gap-2">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList>{(Object.keys(TAB_LABEL) as Tab[]).map((k) => <TabsTrigger key={k} value={k}>{t(TAB_LABEL[k])}<Count n={w[k].length} /></TabsTrigger>)}</TabsList>
          </Tabs>
          {list.length === 0 ? <p className="rounded-xl border border-section p-4 text-center text-sm text-muted-foreground">{t('No tasks here')}</p> : (
            <ul className="grid max-h-80 gap-1 overflow-y-auto">
              {list.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onOpen(x)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-left text-sm hover-row">
                    <span className="min-w-0"><span className="block truncate font-medium">{x.title}</span>{x.project && <span className="block truncate text-xs text-muted-foreground">{x.project}</span>}</span>
                    <span className="flex items-center gap-2"><DueStamp task={x} />{x.status === 'done' && x.finishedAt && <span className="font-mono text-xs text-muted-foreground">{fd(x.finishedAt.slice(0, 10))}</span>}<StatusChip status={x.status} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  )
}

/** People named on tasks (requested by, approver), added automatically. Give them a team, email and phone. */
export function Contacts({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useStore((s) => s.tasks)
  const contacts = useStore((s) => s.contacts)
  const [edit, setEdit] = useState<string | null>(null)
  const [show, setShow] = useState<{ name: string; tab: Tab } | null>(null)
  const people = useMemo(() => peopleOf(tasks, contacts), [tasks, contacts])
  const groups = useMemo(() => groupByTeam(people), [people])
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="rounded-xl" onClick={() => setEdit('')}><Plus />{t('New contact')}</Button>
        <span className="text-sm text-muted-foreground">{t('People named as requester or approver on a task are added here automatically.')}</span>
      </div>
      {groups.length === 0 && <p className="rounded-2xl border border-section p-8 text-center text-sm text-muted-foreground">{t('No contacts yet. Name someone in Requested by or Approver on a task, or add one here.')}</p>}
      {groups.map((g) => (
        <section key={g.team} aria-label={g.team || t('No team')} className="rounded-2xl border border-section bg-card p-2">
          <h2 className="px-3 py-2 text-sm font-medium">{g.team || t('No team')}<Count n={g.people.length} /></h2>
          <ul>
            {g.people.map((p) => (
              <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-sm hover-row sm:grid-cols-[12rem_minmax(0,1fr)_auto_auto]">
                <span className="min-w-0"><button type="button" className="block max-w-full truncate text-left font-medium underline-offset-4 hover:underline" onClick={() => setShow({ name: p.name, tab: p.assigned ? 'assigned' : p.requested || !p.approves ? 'requested' : 'approves' })}>{p.name}</button>{p.cfg?.role && <span className="block truncate text-xs text-muted-foreground">{p.cfg.role}</span>}{!p.cfg && <span className="block text-xs text-muted-foreground">{t('Not configured')}</span>}</span>
                <span className="order-last col-span-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground sm:order-none sm:col-span-1">
                  {p.cfg?.email && <a className="inline-flex min-w-0 items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline" href={`mailto:${p.cfg.email}`}><Mail className="size-4 shrink-0" /><span className="truncate">{p.cfg.email}</span></a>}
                  {p.cfg?.phone && <a className="inline-flex items-center gap-1.5 font-mono text-xs underline-offset-4 hover:text-foreground hover:underline" href={`tel:${p.cfg.phone.replace(/[^\d+]/g, '')}`}><Phone className="size-4 shrink-0" />{p.cfg.phone}</a>}
                </span>
                <span className="flex gap-1.5">
                  {p.assigned > 0 && <button type="button" onClick={() => setShow({ name: p.name, tab: 'assigned' })} className="rounded-full focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><Badge variant="secondary" className="hover:bg-hover">{t('Assigned')} ({p.assigned})</Badge></button>}
                  {p.requested > 0 && <button type="button" onClick={() => setShow({ name: p.name, tab: 'requested' })} className="rounded-full focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><Badge variant="secondary" className="hover:bg-hover">{t('Requested')} ({p.requested})</Badge></button>}
                  {p.approves > 0 && <button type="button" onClick={() => setShow({ name: p.name, tab: 'approves' })} className="rounded-full focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><Badge variant="secondary" className="hover:bg-hover">{t('Approves')} ({p.approves})</Badge></button>}
                </span>
                <Button variant="ghost" size="icon" className="size-8" aria-label={`${t('Edit contact')} ${p.name}`} onClick={() => setEdit(p.name)}><Settings2 className="size-4" /></Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {show && <PersonDialog key={show.name + show.tab} name={show.name} tab={show.tab} onClose={() => setShow(null)} onEdit={() => { setEdit(show.name); setShow(null) }} onOpen={(x) => { setShow(null); onOpen(x) }} />}
      {edit !== null && <ContactDialog key={edit} name={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
