import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { planImport, type Row } from '@/lib/jira'
import { fetchJira } from '@/lib/jiraApi'
import { STATUSES } from '@/lib/types'
import { useT } from '@/lib/i18n'
import { useStore } from '@/store'

const DEFAULT_JQL = 'assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC'

/** Two steps: pick the issues with JQL, then review the list and approve or remove rows. Nothing is written until Import. */
export function JiraDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const { tasks, settings, importJira } = useStore()
  const [jql, setJql] = useState(DEFAULT_JQL)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [plan, setPlan] = useState<{ rows: Row[]; same: number; found: number } | null>(null)
  const [off, setOff] = useState<Set<string>>(new Set())
  const picked = useMemo(() => (plan?.rows ?? []).filter((r) => !off.has(r.key)), [plan, off])
  const close = () => { setPlan(null); setOff(new Set()); setErr(''); onClose() }
  const fetchIssues = async () => {
    const c = settings.jira
    if (!c) return
    setBusy(true); setErr('')
    try {
      const r = await fetchJira(c, jql)
      setPlan({ ...planImport(tasks, r.issues, r.site, c.map), found: r.issues.length }); setOff(new Set())
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const toggle = (k: string) => setOff((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n })
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('Import from Jira')}</DialogTitle>
          <DialogDescription>{plan ? t('Review the list. Untick or remove what you do not want; nothing is added until you press Import.') : t('Choose the issues with a JQL query.')}</DialogDescription>
        </DialogHeader>
        {!plan ? (
          <div className="grid gap-2">
            <Textarea value={jql} rows={3} aria-label="JQL" className="font-mono text-sm" onChange={(e) => setJql(e.target.value)} />
            {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
            <DialogFooter><Button type="button" variant="outline" className="rounded-xl" onClick={close}>{t('Cancel')}</Button><Button type="button" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" disabled={busy || !jql.trim()} onClick={fetchIssues}>{busy ? t('Fetching…') : t('Fetch')}</Button></DialogFooter>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{t('{found} found: {n} new, {u} to update, {s} already up to date', { found: plan.found, n: plan.rows.filter((r) => !r.existing).length, u: plan.rows.filter((r) => r.existing).length, s: plan.same })}</p>
            <div className="flex gap-2 text-xs"><Button type="button" variant="ghost" size="sm" className="h-7 rounded-lg" onClick={() => setOff(new Set())}>{t('Select all')}</Button><Button type="button" variant="ghost" size="sm" className="h-7 rounded-lg" onClick={() => setOff(new Set(plan.rows.map((r) => r.key)))}>{t('Select none')}</Button></div>
            <ul className="-mx-1 grid min-h-0 gap-1 overflow-y-auto px-1">
              {plan.rows.map((r) => (
                <li key={r.key} className="flex items-start gap-2.5 rounded-xl border p-2.5 text-sm">
                  <Checkbox className="mt-0.5" checked={!off.has(r.key)} onCheckedChange={() => toggle(r.key)} aria-label={`${r.key} ${r.fields.title}`} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{r.key}</span><span className="truncate font-medium">{r.fields.title}</span></p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="rounded-md bg-secondary px-1.5 py-0.5 text-foreground">{r.existing ? t('Update') : t('New')}</span>
                      <span>{STATUSES.find((s) => s.id === r.fields.status)!.label}</span>
                      {r.fields.assignee && <span>{r.fields.assignee}</span>}{r.fields.due && <span className="font-mono">{r.fields.due}</span>}{r.fields.project && <span>{r.fields.project}</span>}
                    </p>
                    {r.changes.map((c) => <p key={c} className="mt-0.5 text-xs text-muted-foreground">{c}</p>)}
                  </div>
                  <button type="button" onClick={() => setPlan({ ...plan, rows: plan.rows.filter((x) => x.key !== r.key) })} aria-label={`${t('Remove')} ${r.key}`} title={t('Remove')} className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground"><X className="size-4" /></button>
                </li>
              ))}
              {plan.rows.length === 0 && <li className="p-2 text-sm text-muted-foreground">{t('Nothing to import.')}</li>}
            </ul>
            <DialogFooter className="gap-2 sm:justify-between">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => { setPlan(null); setErr('') }}>{t('Back')}</Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="rounded-xl" onClick={close}>{t('Cancel')}</Button>
                <Button type="button" className="rounded-xl bg-foreground text-background hover:bg-foreground/90" disabled={!picked.length} onClick={() => { importJira(picked); close() }}>{t('Import {n} selected', { n: picked.length })}</Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
