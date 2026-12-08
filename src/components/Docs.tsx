import { Check, Copy, Pencil, Pin, PinOff, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { docRows, groupDocs, type DocGroup, type DocRow } from '@/lib/docs'
import { useT } from '@/lib/i18n'
import { DOC_TYPES, type DocType, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { LINKS, safe } from './linkKinds'

const shown = (u: string) => u.replace(/^https?:\/\//i, '').replace(/\/$/, '')
const GROUPS: [DocGroup, string][] = [['project', 'Project'], ['type', 'Type'], ['app', 'App']]
const chip = 'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Add a doc, or edit the details of one (the URL itself never changes). */
function DocDialog({ row, project, onClose }: { row?: DocRow; project: string; onClose: () => void }) {
  const t = useT()
  const { docs, projects, tasks, saveDoc, removeDoc } = useStore()
  const cur = row?.doc
  const [url, setUrl] = useState(row?.url ?? '')
  const [title, setTitle] = useState(cur?.title ?? '')
  const [type, setType] = useState<DocType>(cur?.type ?? 'other')
  const [proj, setProj] = useState(cur?.project ?? row?.project ?? project)
  const names = useMemo(() => [...new Set([...Object.keys(projects), ...tasks.map((x) => x.project)].filter(Boolean))].sort(), [projects, tasks])
  const u = url.trim()
  const save = () => {
    if (!u) return
    saveDoc(u, { title: title.trim(), type, project: proj.trim(), pinned: docs[u]?.pinned ?? false, addedAt: docs[u]?.addedAt || new Date().toISOString() })
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{row ? t('Edit doc') : t('Add doc')}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); save() }} className="grid gap-3">
          <div className="grid gap-1.5"><Label htmlFor="doc-url">{t('URL')}</Label><Input id="doc-url" autoFocus={!row} required readOnly={!!row} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></div>
          <div className="grid gap-1.5"><Label htmlFor="doc-title">{t('Title')}</Label><Input id="doc-title" autoFocus={!!row} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={u ? shown(u) : ''} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label>{t('Type')}</Label>
              <Select value={type} onValueChange={(v) => setType(v as DocType)}><SelectTrigger className="w-full" aria-label={t('Type')}><SelectValue /></SelectTrigger><SelectContent>{DOC_TYPES.map((x) => <SelectItem key={x.id} value={x.id}>{t(x.label)}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-1.5"><Label htmlFor="doc-proj">{t('Project')}</Label><Input id="doc-proj" list="doc-projects" value={proj} onChange={(e) => setProj(e.target.value)} /><datalist id="doc-projects">{names.map((n) => <option key={n} value={n} />)}</datalist></div>
          </div>
          <DialogFooter className="items-center sm:justify-between">
            {cur ? <Button type="button" variant="ghost" className="text-destructive" onClick={() => { removeDoc(row!.url); onClose() }}>{t('Remove details')}</Button> : <span />}
            <div className="flex gap-2"><Button type="button" variant="ghost" className="rounded-xl" onClick={onClose}>{t('Cancel')}</Button><Button type="submit" className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Save')}</Button></div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Every link on a task plus the docs saved here, one row per URL. The app keeps links only; files stay in your own drive. */
export function Docs({ onOpen, project }: { onOpen: (t: Task) => void; project?: string }) {
  const t = useT()
  const all = useVisible()
  const docs = useStore((s) => s.docs)
  const projects = useStore((s) => s.projects)
  const saveDoc = useStore((s) => s.saveDoc)
  const [by, setBy] = useState<DocGroup>(project === undefined ? 'project' : 'type')
  const [dlg, setDlg] = useState<{ row?: DocRow } | null>(null)
  const [copied, setCopied] = useState('')
  const rows = useMemo(() => docRows(all, docs, project), [all, docs, project])
  const groups = useMemo(() => groupDocs(rows, by), [rows, by])
  const copy = (url: string) => { navigator.clipboard?.writeText(url); setCopied(url); setTimeout(() => setCopied(''), 1200) }
  const pin = (r: DocRow) => saveDoc(r.url, { title: r.doc?.title ?? '', type: r.doc?.type ?? 'other', project: r.doc?.project ?? r.project, pinned: !r.doc?.pinned, addedAt: r.doc?.addedAt || new Date().toISOString() })
  const icon = 'grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-8 rounded-lg bg-foreground text-background hover:bg-foreground/90" onClick={() => setDlg({})}><Plus />{t('Add doc')}</Button>
        <div role="radiogroup" aria-label={t('Group by')} className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t('Group by')}</span>
          {GROUPS.map(([k, l]) => <button key={k} role="radio" aria-checked={by === k} onClick={() => setBy(k)} className={cn(chip, by === k ? 'bg-foreground text-background hover:bg-foreground' : 'text-muted-foreground')}>{t(l)}</button>)}
        </div>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">{t('The app keeps links only. Keep files in your own drive and add their URL here.')}</p>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">{t('No docs yet. Add one, or put URLs under Links when you edit a task.')}</p>}
      {groups.map((g) => (
        <div key={g.key}>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-medium">
            {g.key === '\0pinned' ? <Pin className="size-4 text-muted-foreground" /> : by === 'project' && g.key && <span className="size-2.5 rounded-full bg-muted-foreground/40" style={projects[g.key] ? { background: projects[g.key].color } : undefined} />}
            {by === 'app' ? g.label : t(g.label)}<Count n={g.rows.length} />
          </h2>
          <ul className="divide-y rounded-xl border border-section bg-card">
            {g.rows.map((r) => {
              const { icon: Icon, label } = LINKS[r.kind]
              return (
                <li key={r.url} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-sm hover-row">
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-label={label} />
                  <div className="min-w-0 flex-1 basis-64">
                    {safe(r.url) ? <a href={r.url} target="_blank" rel="noreferrer" className="block truncate underline underline-offset-4">{r.doc?.title || shown(r.url)}</a> : <span className="block truncate">{r.doc?.title || r.url}</span>}
                    {r.doc?.title && <span className="block truncate font-mono text-xs text-muted-foreground">{shown(r.url)}</span>}
                  </div>
                  {r.doc && <span className="rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">{t(DOC_TYPES.find((x) => x.id === r.doc!.type)!.label)}</span>}
                  {by !== 'project' && r.project && <span className="text-xs text-muted-foreground">{r.project}</span>}
                  <div className="flex flex-wrap gap-1.5">
                    {r.tasks.map((x) => (
                      <button key={x.id} onClick={() => onOpen(x)} className={cn('max-w-64 truncate rounded-md bg-secondary px-2 py-0.5 text-xs hover:bg-hover', x.status === 'done' && 'text-muted-foreground line-through')}>{x.title}</button>
                    ))}
                  </div>
                  <div className="flex">
                    <button onClick={() => pin(r)} aria-pressed={!!r.doc?.pinned} aria-label={r.doc?.pinned ? t('Unpin') : t('Pin')} title={r.doc?.pinned ? t('Unpin') : t('Pin')} className={icon}>{r.doc?.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}</button>
                    <button onClick={() => setDlg({ row: r })} aria-label={t('Edit doc')} title={t('Edit doc')} className={icon}><Pencil className="size-4" /></button>
                    <button onClick={() => copy(r.url)} aria-label={t('Copy link')} title={t('Copy link')} className={icon}>{copied === r.url ? <Check className="size-4" /> : <Copy className="size-4" />}</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {dlg && <DocDialog key={dlg.row?.url ?? 'new'} row={dlg.row} project={project ?? ''} onClose={() => setDlg(null)} />}
    </section>
  )
}
