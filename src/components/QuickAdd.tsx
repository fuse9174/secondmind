import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Collapse } from '@/components/ui/collapse'
import { Section } from '@/components/ui/section'
import { parseCapture, suggest, tokenize, type Suggestion, type TokenKind } from '@/lib/capture'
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
      ...(c.urgent !== null && { urgent: c.urgent }), ...(c.project && { project: c.project }), ...(c.due && { due: c.due }), ...(c.env && { env: c.env }),
      ...(c.status && { status: c.status }), ...(c.stakeholder && { stakeholder: c.stakeholder }), ...(c.approver && { approver: c.approver }),
      ...(c.assignee && { assignee: c.assignee }), ...(c.type && { type: c.type }), ...(c.estimate !== null && { estimate: c.estimate }),
    }))
    setText(''); onClose()
  }
  const chips = (c: (typeof found)[number]) => [
    c.priority && (c.urgent ? t('High') + ' · ' + t('Urgent') : c.priority === 'high' ? t('High') : t('Low')), c.due && t('Due') + ' ' + c.due,
    c.status && t(STATUSES.find((x) => x.id === c.status)!.label), c.project && '@' + c.project, c.env && c.env,
    c.stakeholder && t('Stakeholder') + ' ' + c.stakeholder, c.approver && t('Approver') + ' ' + c.approver, c.assignee && t('Assignee') + ' ' + c.assignee,
    c.type && t(TYPES.find((x) => x.id === c.type)!.label), c.estimate !== null && `${c.estimate}h`, ...c.tags.map((g) => '#' + g), ...c.links.map(() => t('Link')),
  ].filter(Boolean) as string[]
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl" onEscapeKeyDown={(e) => { if (items.length) { e.preventDefault(); setShut(true) } }}>
        <DialogHeader>
          <DialogTitle>{t('Quick add')}</DialogTitle>
          <DialogDescription>{t('One task per line. Press Ctrl+Enter to add.')}</DialogDescription>
        </DialogHeader>
        <Section>
          <div className="relative">
            <div className="grid max-h-[40vh] overflow-y-auto rounded-xl border border-input bg-card-raised shadow-xs focus-within:border-foreground/40 focus-within:ring-2 focus-within:ring-foreground/10">
              <div aria-hidden className={cn(box, 'pointer-events-none')}>
                {segs.map((s, n) => s.kind ? <mark key={n} className="tok" style={{ '--c': kindColor(s.kind, s.value) } as React.CSSProperties}>{s.text}</mark> : <Fragment key={n}>{s.text}</Fragment>)}
                {text.endsWith('\n') ? ' ' : ''}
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
                className={cn(box, 'col-start-1 row-start-1 field-sizing-content resize-none bg-transparent text-transparent caret-foreground outline-none selection:bg-primary/25 placeholder:text-muted-foreground')} />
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
        </Section>
        <details className="rounded-xl border border-section px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t('Syntax')}</summary>
          <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-xs">
            {SYNTAX.map(([k, v]) => <Fragment key={k}><dt className="font-mono">{k}</dt><dd className="text-muted-foreground">{t(v)}</dd></Fragment>)}
          </dl>
        </details>
        <Collapse open={found.length > 0}>
         {found.length > 0 && (
          <Section title={t('Preview')} count={found.length}><ul className="max-h-52 overflow-y-auto text-sm" aria-label={t('Preview')}>
            {found.map((c, i) => (
              <li key={i} className="grid gap-1 rounded-lg px-2 py-1.5">
                <span className="truncate">{c.title}</span>
                <span className="flex flex-wrap gap-1">
                  {chips(c).map((x) => <span key={x} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">{x}</span>)}
                  {c.project && !known.has(c.project) && <span className="rounded-md border border-amber-600/50 px-1.5 py-0.5 text-xs">{t('New project')}</span>}
                </span>
              </li>
            ))}
          </ul></Section>
        )}
        </Collapse>
        <DialogFooter>
          <Button className="rounded-xl bg-foreground text-background hover:bg-foreground/90" disabled={!found.length} onClick={add}>{found.length === 1 ? t('Add 1 task') : t('Add {n} tasks', { n: found.length || '' })}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const SYNTAX: [string, string][] = [
  ['#tag', 'Tag'], ['@Project_name', 'Project'], ['!  !high  !low  !!', 'Priority (!! is high and urgent)'], ['due fri', 'Due: today, tomorrow, fri, next mon, in 3d or 2026-12-31'],
  ['env:dev', 'Environment'], ['status:progress', 'Status: backlog, progress, waiting, done'], ['ask:Ann  ok:Bob', 'Stakeholder and approver'], ['link:https://…', 'Link (repeat for more)'],
]

/** Same box for the textarea and the chip layer behind it, so the text lines up exactly. */
const box = 'col-start-1 row-start-1 min-h-36 w-full px-3 py-2 text-base leading-normal whitespace-pre-wrap break-words md:text-sm'
const KIND_LABEL: Record<TokenKind | 'new', string> = { project: 'Project', tag: 'Tag', env: 'Environment', status: 'Status', person: 'Person', due: 'Due', priority: 'Priority', link: 'Link', type: 'Type', estimate: 'Estimate', new: 'Project' }
const kindColor = (k: TokenKind, v = '') =>
  k === 'status' ? STATUSES.find((s) => s.id === v)?.hex ?? '#7b8794' : k === 'tag' ? `hsl(${tagColor(v).hue} 55% 45%)`
  : { project: '#c2410c', env: '#0e7490', person: '#7c3aed', due: '#b7791f', priority: '#b91c1c', link: '#2563eb', type: '#475569', estimate: '#475569', tag: '', status: '' }[k]
