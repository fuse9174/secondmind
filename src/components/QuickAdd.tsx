import { Fragment, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Section } from '@/components/ui/section'
import { Textarea } from '@/components/ui/textarea'
import { parseCapture } from '@/lib/capture'
import { useStore } from '@/store'
import { blank } from './TaskDialog'
import { today } from './TaskCard'
import { useT } from '@/lib/i18n'
import { STATUSES } from '@/lib/types'

export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const [text, setText] = useState('')
  const { tasks, settings, projects, save } = useStore()
  const found = useMemo(() => parseCapture(text, today()), [text])
  const known = useMemo(() => new Set([...Object.keys(projects), ...tasks.map((x) => x.project)]), [projects, tasks])
  const add = () => {
    if (!found.length) return
    found.forEach((c) => save({
      ...blank(tasks, settings.urgentDays), title: c.title, tags: c.tags, priority: c.priority, links: c.links,
      ...(c.urgent !== null && { urgent: c.urgent }), ...(c.project && { project: c.project }), ...(c.due && { due: c.due }), ...(c.env && { env: c.env }),
      ...(c.epic && { epic: c.epic }), ...(c.status && { status: c.status }), ...(c.stakeholder && { stakeholder: c.stakeholder }), ...(c.approver && { approver: c.approver }),
    }))
    setText(''); onClose()
  }
  const chips = (c: (typeof found)[number]) => [
    c.priority && (c.urgent ? t('High') + ' · ' + t('Urgent') : c.priority === 'high' ? t('High') : t('Low')), c.due && t('Due') + ' ' + c.due,
    c.status && t(STATUSES.find((x) => x.id === c.status)!.label), c.project && '@' + c.project, c.epic && t('Epic') + ' ' + c.epic, c.env && c.env,
    c.stakeholder && t('Stakeholder') + ' ' + c.stakeholder, c.approver && t('Approver') + ' ' + c.approver, ...c.tags.map((g) => '#' + g), ...c.links.map(() => t('Link')),
  ].filter(Boolean) as string[]
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('Quick add')}</DialogTitle>
          <DialogDescription>{t('One task per line. Press Ctrl+Enter to add.')}</DialogDescription>
        </DialogHeader>
        <Section><Textarea autoFocus rows={6} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); add() } }} aria-label={t('Tasks')} placeholder={'- Send meeting notes due tomorrow\n- Review API spec #docs @Billing_API !high epic:Checkout env:dev'} /></Section>
        <details className="rounded-xl border border-section px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t('Syntax')}</summary>
          <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-xs">
            {SYNTAX.map(([k, v]) => <Fragment key={k}><dt className="font-mono">{k}</dt><dd className="text-muted-foreground">{t(v)}</dd></Fragment>)}
          </dl>
        </details>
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
        <DialogFooter>
          <Button className="rounded-xl bg-foreground text-background hover:bg-foreground/90" disabled={!found.length} onClick={add}>{found.length === 1 ? t('Add 1 task') : t('Add {n} tasks', { n: found.length || '' })}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const SYNTAX: [string, string][] = [
  ['#tag', 'Tag'], ['@Project_name', 'Project'], ['!  !high  !low  !!', 'Priority (!! is high and urgent)'], ['due fri', 'Due: today, tomorrow, fri, next mon, in 3d or 2026-12-31'],
  ['epic:Checkout', 'Epic'], ['env:dev', 'Environment'], ['status:progress', 'Status: backlog, progress, waiting, done'], ['ask:Ann  ok:Bob', 'Stakeholder and approver'], ['link:https://…', 'Link (repeat for more)'],
]
