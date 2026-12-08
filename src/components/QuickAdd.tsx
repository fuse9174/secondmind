import { format, parseISO } from 'date-fns'
import { CalendarClock, CalendarDays, Flag, Folder, Server, Shapes, Tag, Timer, UserRound, type LucideIcon } from 'lucide-react'
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Collapse } from '@/components/ui/collapse'
import { Section } from '@/components/ui/section'
import { parseCapture, setToken, suggest, tokenize, type Slot, type Suggestion, type TokenKind } from '@/lib/capture'
import { cn } from '@/lib/utils'
import { tagColor } from '@/lib/tags'
import { useStore } from '@/store'
import { blank } from './TaskDialog'
import { today } from './TaskCard'
import { useT } from '@/lib/i18n'
import { STATUSES, TYPES } from '@/lib/types'

export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const [text, setText] = useState('')
  const { tasks, settings, projects, contacts, save } = useStore()
  const [caret, setCaret] = useState(0)
  const [pos, setPos] = useState(0)
  const [shut, setShut] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  const want = useRef<number | null>(null)
  // put the caret after an inserted suggestion once the new text is in the box
  useLayoutEffect(() => { if (want.current !== null) { ta.current?.focus(); ta.current?.setSelectionRange(want.current, want.current); want.current = null } }, [text])
  // size the box to its text ourselves: field-sizing is missing in Safari and Firefox, and a scrolling textarea drifts away from the chip layer behind it
  useLayoutEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px' } }, [text, open])
  const found = useMemo(() => parseCapture(text, today()), [text])
  const known = useMemo(() => new Set([...Object.keys(projects), ...tasks.map((x) => x.project)]), [projects, tasks])
  const src = useMemo(() => ({
    projects: [...new Set([...Object.keys(projects), ...tasks.map((x) => x.project)].filter(Boolean))],
    tags: [...new Set(tasks.flatMap((x) => x.tags))], envs: [...new Set(tasks.map((x) => x.env).filter(Boolean))],
    people: [...new Set([...Object.keys(contacts), ...tasks.flatMap((x) => [x.stakeholder, x.approver, x.assignee])].filter(Boolean))],
  }), [projects, tasks, contacts])
  const sug = shut ? null : suggest(text, caret, src)
  const items = sug?.items ?? []
  const segs = useMemo(() => tokenize(text, today()), [text])
  const lineAt = (at: number) => text.slice(text.lastIndexOf('\n', at - 1) + 1, (text.indexOf('\n', at) + 1 || text.length + 1) - 1)
  const cur = useMemo(() => parseCapture(lineAt(caret), today())[0], [text, caret]) // eslint-disable-line react-hooks/exhaustive-deps
  /** A chip sets one token on the line the caret is on, then the caret goes back to the box. */
  const put = (slot: Slot, token: string) => {
    const r = setToken(text, caret, slot, token)
    const at = token ? r.caret + 1 : r.caret // a space after the token, so the suggestion list stays closed
    setText(token ? r.text.slice(0, r.caret) + ' ' + r.text.slice(r.caret) : r.text); setCaret(at); setPos(0); setShut(false); want.current = at
  }
  const take = (it: Suggestion) => {
    if (!sug) return
    const next = text.slice(0, sug.from) + it.insert + ' ' + text.slice(caret), at = sug.from + it.insert.length + 1
    setText(next); setCaret(at); setPos(0)
    want.current = at
  }
  const add = () => {
    if (!found.length) return
    found.forEach((c) => save({
      ...blank(tasks, settings.urgentDays), project: '', env: '', title: c.title, tags: c.tags, priority: c.priority, links: c.links,
      ...(c.urgent !== null && { urgent: c.urgent }), ...(c.project && { project: c.project }), ...(c.due && { due: c.due }), ...(c.start && { start: c.start }), ...(c.env && { env: c.env }),
      ...(c.status && { status: c.status }), ...(c.stakeholder && { stakeholder: c.stakeholder }), ...(c.approver && { approver: c.approver }),
      ...(c.assignee && { assignee: c.assignee }), ...(c.type && { type: c.type }), ...(c.estimate !== null && { estimate: c.estimate }),
    }))
    setText(''); onClose()
  }
  const chips = (c: (typeof found)[number]) => [
    c.priority && (c.urgent ? t('High') + ' · ' + t('Urgent') : c.priority === 'high' ? t('High') : t('Low')), c.start && t('Start') + ' ' + c.start, c.due && t('Due') + ' ' + c.due,
    c.status && t(STATUSES.find((x) => x.id === c.status)!.label), c.project && '@' + c.project, c.env && c.env,
    c.stakeholder && t('Stakeholder') + ' ' + c.stakeholder, c.approver && t('Approver') + ' ' + c.approver, c.assignee && t('Assignee') + ' ' + c.assignee,
    c.type && t(TYPES.find((x) => x.id === c.type)!.label), c.estimate !== null && `${c.estimate}h`, ...c.tags.map((g) => '#' + g), ...c.links.map(() => t('Link')),
  ].filter(Boolean) as string[]
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl" onEscapeKeyDown={(e) => { if (items.length) { e.preventDefault(); setShut(true) } }}>
        <DialogHeader>
          <DialogTitle>{t('Quick add')}</DialogTitle>
          <DialogDescription>{t('One task per line')}</DialogDescription>
        </DialogHeader>
        <div className="relative">
            <div className="grid max-h-[40vh] overflow-y-auto rounded-xl border border-input bg-card-raised shadow-xs focus-within:border-foreground/40 focus-within:ring-2 focus-within:ring-foreground/10">
              <div aria-hidden className={cn(box, 'pointer-events-none')}>
                {segs.map((s, n) => s.kind ? <mark key={n} className="tok" style={{ '--c': kindColor(s.kind, s.value) } as React.CSSProperties}>{s.text}</mark> : <Fragment key={n}>{s.text}</Fragment>)}
                {'\u200b'}
              </div>
              <textarea ref={ta} autoFocus role="combobox" aria-expanded={items.length > 0} aria-controls="qa-list" aria-autocomplete="list" aria-label={t('Tasks')} value={text} spellCheck={false}
                onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart); setPos(0); setShut(false) }}
                onSelect={(e) => setCaret(e.currentTarget.selectionStart)} onBlur={() => setShut(true)} onFocus={() => setShut(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); add(); return }
                  if (!items.length) return
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setPos((p) => (p + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length) }
                  else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); take(items[Math.min(pos, items.length - 1)]) }
                }}
                placeholder={'- Send meeting notes due tomorrow\n- Review API spec #docs @Billing_API !high env:dev'}
                className={cn(box, 'col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none selection:bg-primary/25 placeholder:text-muted-foreground')} />
            </div>
            {items.length > 0 && (
              <ul id="qa-list" role="listbox" aria-label={t('Suggestions')} className="absolute top-full right-0 left-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95">
                {items.map((it, n) => (
                  <li key={it.kind + it.insert} role="option" aria-selected={n === pos} onMouseDown={(e) => { e.preventDefault(); take(it) }} onMouseEnter={() => setPos(n)}
                    className={cn('flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5', n === pos && 'bg-hover')}>
                    <span className="size-2 shrink-0 rounded-full" style={{ background: kindColor(it.kind === 'new' ? 'project' : it.kind, it.value) }} />
                    <span className="truncate">{it.kind === 'new' ? t('New project') + ' ' : ''}{it.label}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{t(KIND_LABEL[it.kind])}</span>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <Chips cur={cur} src={src} put={put} />
        <details className="rounded-xl border border-section px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t('Cheatsheet')}</summary>
          <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-xs">
            {SYNTAX.map(([k, v]) => <Fragment key={k}><dt><Kbd>{k}</Kbd></dt><dd className="text-muted-foreground">{t(v)}</dd></Fragment>)}
          </dl>
        </details>
        <Collapse open={found.length > 0}>
         {found.length > 0 && (
          <Section title={t('Preview')}><ul className="max-h-52 overflow-y-auto text-sm" aria-label={t('Preview')}>
            {found.map((c, i) => (
              <li key={i} className="grid gap-1 rounded-lg px-2 py-1.5">
                <span className="truncate">{c.title}</span>
                <span className="flex flex-wrap gap-1">
                  {chips(c).map((x) => <span key={x} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">{x}</span>)}
                  {c.project && !known.has(c.project) && <span className="rounded-md border border-[var(--q3-dot)] px-1.5 py-0.5 text-xs">{t('New project')}</span>}
                </span>
              </li>
            ))}
          </ul></Section>
        )}
        </Collapse>
        <DialogFooter>
          <span className="mr-auto hidden items-center gap-1 text-xs text-muted-foreground sm:flex"><Kbd>Ctrl</Kbd><Kbd>Enter</Kbd>{t('to add')}</span>
          <Button className="rounded-xl bg-foreground text-background hover:bg-foreground/90" disabled={!found.length} onClick={add}>{found.length === 1 ? t('Add 1 task') : t('Add {n} tasks', { n: found.length || '' })}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const SYNTAX: [string, string][] = [
  ['#tag', 'Tag'], ['@Project_name', 'Project'], ['!  !high  !low  !!', 'Priority (!! is high and urgent)'], ['due fri', 'Due: today, tomorrow, fri, next mon, in 3d or 2026-12-31'],
  ['start:mon', 'Planned start, same words as due'], ['to:Ann', 'Assignee'], ['type:bug', 'Type: feature, bug, chore, research'], ['~3h', 'Estimate in hours'], ['env:dev', 'Environment'], ['status:progress', 'Status: backlog, progress, waiting, done'], ['ask:Ann  ok:Bob', 'Stakeholder and approver'], ['link:https://…', 'Link (repeat for more)'],
]

/** Same box for the textarea and the chip layer behind it, so the text lines up exactly. */
const box = 'col-start-1 row-start-1 min-h-36 w-full px-3 py-2 text-base leading-normal whitespace-pre-wrap [overflow-wrap:anywhere] [word-break:normal] [tab-size:4] md:text-sm'
const KIND_LABEL: Record<TokenKind | 'new', string> = { project: 'Project', tag: 'Tag', env: 'Environment', status: 'Status', person: 'Person', due: 'Due', start: 'Start', priority: 'Priority', link: 'Link', type: 'Type', estimate: 'Estimate', new: 'Project' }
const kindColor = (k: TokenKind, v = '') =>
  k === 'status' ? STATUSES.find((s) => s.id === v)?.hex ?? '#7b8794' : k === 'tag' ? `hsl(${tagColor(v).hue} 55% 45%)`
  : { project: 'var(--primary)', env: 'var(--muted-foreground)', person: 'var(--muted-foreground)', due: 'var(--q3-dot)', start: 'var(--q3-dot)', priority: 'var(--destructive)', link: 'var(--muted-foreground)', type: 'var(--muted-foreground)', estimate: 'var(--muted-foreground)', tag: '', status: '' }[k]

type Cur = ReturnType<typeof parseCapture>[number] | undefined
const rowCls = 'truncate rounded-md px-2 py-1 text-left text-sm hover:bg-hover'
const chipCls = 'inline-flex h-8 max-w-44 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

/** One property button: shows what the current line already has, opens a small picker, and closes after a choice. */
function Prop({ icon: Icon, label, value, children }: { icon: LucideIcon; label: string; value: string; children: (done: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} onMouseDown={(e) => e.preventDefault()} className={cn(chipCls, !value && 'text-muted-foreground')}>
          <Icon className="size-4 shrink-0" /><span className="truncate">{value || label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">{children(() => setOpen(false))}</PopoverContent>
    </Popover>
  )
}

/** Existing values first; whatever you type can also be used as it is. */
function Pick({ options, onPick, onClear, current }: { options: string[]; onPick: (v: string) => void; onClear?: () => void; current: string }) {
  const t = useT()
  const [q, setQ] = useState('')
  const hits = options.filter((o) => o.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
  const fresh = q.trim() && !options.some((o) => o.toLowerCase() === q.trim().toLowerCase())
  return (
    <form className="grid w-52 gap-1" onSubmit={(e) => { e.preventDefault(); const v = fresh ? q.trim() : hits[0]; if (v) onPick(v) }}>
      <Input autoFocus className="h-8" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Search')} />
      {hits.map((o) => <button key={o} type="button" onClick={() => onPick(o)} className={cn(rowCls, o === current && 'bg-secondary')}>{o}</button>)}
      {fresh && <button type="submit" className={rowCls}>{t('Use')} “{q.trim()}”</button>}
      {current && onClear && <button type="button" onClick={onClear} className={cn(rowCls, 'text-muted-foreground')}>{t('Clear')}</button>}
    </form>
  )
}

/** Clickable shortcuts for the tokens, so nobody has to remember the syntax. */
function Chips({ cur, src, put }: { cur: Cur; src: { projects: string[]; tags: string[]; envs: string[]; people: string[] }; put: (slot: Slot, token: string) => void }) {
  const t = useT()
  const us = (v: string) => v.replace(/\s+/g, '_')
  const list = (items: [string, string][], now: string, slot: Slot) => (done: () => void) => (
    <div className="grid w-36 gap-1">
      {items.map(([v, l]) => <button key={l} type="button" onClick={() => { put(slot, v); done() }} className={cn(rowCls, now === l && 'bg-secondary')}>{t(l)}</button>)}
      {now && <button type="button" onClick={() => { put(slot, ''); done() }} className={cn(rowCls, 'text-muted-foreground')}>{t('Clear')}</button>}
    </div>
  )
  const day = (slot: 'due' | 'start', prefix: string, now: string) => (done: () => void) => (
    <>
      <Calendar mode="single" selected={now ? parseISO(now) : undefined} defaultMonth={now ? parseISO(now) : undefined} onSelect={(d) => { put(slot, d ? prefix + format(d, 'yyyy-MM-dd') : ''); done() }} />
      {now && <div className="mt-1 border-t pt-2"><Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => { put(slot, ''); done() }}>{t('Clear')}</Button></div>}
    </>
  )
  const prio = cur?.priority ? (cur.urgent ? t('High') + ' · ' + t('Urgent') : cur.priority === 'high' ? t('High') : t('Low')) : ''
  const pick = (slot: Slot, prefix: string, options: string[], now: string) => (done: () => void) => (
    <Pick options={options} current={now} onPick={(v) => { put(slot, prefix + us(v)); done() }} onClear={() => { put(slot, ''); done() }} />
  )
  return (
    <div role="group" aria-label={t('Properties')} className="flex flex-wrap gap-1.5">
      <Prop icon={Folder} label={t('Project')} value={cur?.project ?? ''}>{pick('project', '@', src.projects, cur?.project ?? '')}</Prop>
      <Prop icon={CalendarDays} label={t('Due date')} value={cur?.due ? t('Due') + ' ' + cur.due.slice(5) : ''}>{day('due', 'due ', cur?.due ?? '')}</Prop>
      <Prop icon={CalendarClock} label={t('Start date')} value={cur?.start ? t('Start') + ' ' + cur.start.slice(5) : ''}>{day('start', 'start:', cur?.start ?? '')}</Prop>
      <Prop icon={Flag} label={t('Priority')} value={prio}>{list([['!high', 'High'], ['!low', 'Low'], ['!!', 'High · Urgent']], prio === t('High') + ' · ' + t('Urgent') ? 'High · Urgent' : cur?.priority === 'high' ? 'High' : cur?.priority === 'low' ? 'Low' : '', 'priority')}</Prop>
      <Prop icon={Shapes} label={t('Type')} value={cur?.type ? t(TYPES.find((x) => x.id === cur.type)!.label) : ''}>{list(TYPES.map((x) => ['type:' + x.id, x.label] as [string, string]), TYPES.find((x) => x.id === cur?.type)?.label ?? '', 'type')}</Prop>
      <Prop icon={UserRound} label={t('Assignee')} value={cur?.assignee ?? ''}>{pick('assignee', 'to:', src.people, cur?.assignee ?? '')}</Prop>
      <Prop icon={Timer} label={t('Estimate')} value={cur?.estimate != null ? `${cur.estimate}h` : ''}>
        {(done) => (
          <form className="flex w-40 items-center gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); const n = +(new FormData(e.currentTarget).get('h') ?? ''); put('estimate', n > 0 ? `~${n}h` : ''); done() }}>
            <Input autoFocus name="h" type="number" min={0} step={0.5} className="h-8" aria-label={t('Estimate in hours')} defaultValue={cur?.estimate ?? ''} />{t('hours')}
          </form>
        )}
      </Prop>
      <Prop icon={Server} label={t('Environment')} value={cur?.env ?? ''}>{pick('env', 'env:', src.envs, cur?.env ?? '')}</Prop>
      <Prop icon={Tag} label={t('Tags')} value={cur?.tags.length ? cur.tags.map((g) => '#' + g).join(' ') : ''}>
        {(done) => <Pick options={src.tags.filter((g) => !cur?.tags.includes(g))} current="" onPick={(v) => { put('tag', '#' + us(v)); done() }} />}
      </Prop>
    </div>
  )
}
