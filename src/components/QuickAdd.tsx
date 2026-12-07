import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Section } from '@/components/ui/section'
import { Textarea } from '@/components/ui/textarea'
import { parseCapture } from '@/lib/capture'
import { useStore } from '@/store'
import { blank } from './TaskDialog'
import { today } from './TaskCard'
import { useT } from '@/lib/i18n'

export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const [text, setText] = useState('')
  const { tasks, settings, save } = useStore()
  const found = useMemo(() => parseCapture(text, today()), [text])
  const add = () => {
    found.forEach((c) => save({ ...blank(tasks, settings.urgentDays), title: c.title, tags: c.tags, priority: c.priority, ...(c.project && { project: c.project }), ...(c.due && { due: c.due }) }))
    setText(''); onClose()
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('Quick add')}</DialogTitle>
          <DialogDescription>{t('One task per line. Use #tag, @Project_name, ! for high priority and due fri, tomorrow or 2026-12-31.')}</DialogDescription>
        </DialogHeader>
        <Section><Textarea autoFocus rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label={t('Tasks')} placeholder={'- Send meeting notes due tomorrow\n- Review API spec #docs @Billing_API !'} /></Section>
        {found.length > 0 && (
          <Section title={t('Preview')} count={found.length}><ul className="max-h-44 overflow-y-auto text-sm" aria-label={t('Preview')}>
            {found.map((c, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span className="shrink-0 truncate text-xs text-muted-foreground">{[c.priority && t('High'), c.project, c.due, ...c.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}</span>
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
