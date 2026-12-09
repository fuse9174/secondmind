import { Check, Copy, Pencil, Pin, PinOff, Plus, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Combobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { docRows, groupDocs, typeOf, type DocGroup, type DocRow } from '@/lib/docs'
import { useT } from '@/lib/i18n'
import { OTHER_TYPE, type Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { Count } from './Count'
import { DocTypesDialog } from './DocTypesDialog'
import { LINKS, safe } from './linkKinds'

const shown = (u: string) => u.replace(/^https?:\/\//i, '').replace(/\/$/, '')
const GROUPS: [DocGroup, string][] = [['project', 'Project'], ['type', 'Type'], ['app', 'App']]
const chip = 'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Add a doc, or edit the details of one (the URL itself never changes). */
function DocDialog({ row, project, type: first, onClose }: { row?: DocRow; project: string; type: string; onClose: () => void }) {
  const t = useT()
  const { docs, projects, tasks, docTypes, saveDoc, removeDoc } = useStore()
  const [manage, setManage] = useState(false)
  const cur = row?.doc
  const [url, setUrl] = useState(row?.url ?? '')
  const [title, setTitle] = useState(cur?.title ?? '')
  const [type, setType] = useState(cur ? typeOf(docTypes, cur.type).id : first)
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
          <Field label={t('URL')} htmlFor="doc-url"><Input id="doc-url" autoFocus={!row} required readOnly={!!row} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
          <Field label={t('Title')} htmlFor="doc-title"><Input id="doc-title" autoFocus={!!row} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={u ? shown(u) : ''} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Type')}>
              <Select value={type} onValueChange={setType}><SelectTrigger className="w-full" aria-label={t('Type')}><SelectValue /></SelectTrigger><SelectContent>{docTypes.map((x) => <SelectItem key={x.id} value={x.id}>{t(x.label)}</SelectItem>)}</SelectContent></Select></Field>
            <Field label={t('Project')} htmlFor="doc-proj"><Combobox id="doc-proj" value={proj} options={names} onChange={setProj} placeholder={t('None')} /></Field>
          </div>
          <p className="-mt-1 text-xs text-muted-foreground">{t('Type groups and filters your docs.')} <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => setManage(true)}>{t('Manage types')}</button></p>
          <DialogFooter className="items-center sm:justify-between">
            {cur ? <Button type="button" variant="ghost" className="text-destructive" onClick={() => { removeDoc(row!.url); onClose() }}>{t('Remove details')}</Button> : <span />}
            <div className="flex gap-2"><Button type="button" variant="ghost" className="rounded-xl" onClick={onClose}>{t('Cancel')}</Button><Button type="submit" className="rounded-xl bg-foreground text-background hover:bg-foreground/90">{t('Save')}</Button></div>
          </DialogFooter>
        </form>
      </DialogContent>
      {manage && <DocTypesDialog onClose={() => setManage(false)} />}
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
  const docTypes = useStore((s) => s.docTypes)
  const [tf, setTf] = useState('')
  const [manage, setManage] = useState(false)
  const [by, setBy] = useState<DocGroup>(project === undefined ? 'project' : 'type')
  const [dlg, setDlg] = useState<{ row?: DocRow } | null>(null)
  const [copied, setCopied] = useState('')
  const every = useMemo(() => docRows(all, docs, project), [all, docs, project])
  const rows = useMemo(() => (tf ? every.filter((r) => r.doc && typeOf(docTypes, r.doc.type).id === tf) : every), [every, tf, docTypes])
  const groups = useMemo(() => groupDocs(rows, by, docTypes), [rows, by, docTypes])
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const r of every) if (r.doc) { const k = typeOf(docTypes, r.doc.type).id; m[k] = (m[k] ?? 0) + 1 } return m }, [every, docTypes])
  const copy = (url: string) => { navigator.clipboard?.writeText(url); setCopied(url); setTimeout(() => setCopied(''), 1200) }
  const pin = (r: DocRow) => saveDoc(r.url, { title: r.doc?.title ?? '', type: r.doc?.type ?? OTHER_TYPE, project: r.doc?.project ?? r.project, pinned: !r.doc?.pinned, addedAt: r.doc?.addedAt || new Date().toISOString() })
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
      <div role="group" aria-label={t('Type')} className="-mt-1 flex flex-wrap items-center gap-2 text-sm">
        <button aria-pressed={!tf} onClick={() => setTf('')} className={cn(chip, !tf ? 'bg-foreground text-background hover:bg-foreground' : 'text-muted-foreground')}>{t('All')}<Count n={every.length} /></button>
        {docTypes.filter((x) => counts[x.id] || tf === x.id).map((x) => <button key={x.id} aria-pressed={tf === x.id} onClick={() => setTf(tf === x.id ? '' : x.id)} className={cn(chip, tf === x.id ? 'bg-foreground text-background hover:bg-foreground' : 'text-muted-foreground')}><span className="size-2 rounded-full" style={{ background: x.color }} />{t(x.label)}<Count n={counts[x.id] ?? 0} /></button>)}
        <button onClick={() => setManage(true)} className={cn(chip, 'text-muted-foreground')}><Settings2 className="size-4" />{t('Manage types')}</button>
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
                  {r.doc && (() => { const ty = typeOf(docTypes, r.doc.type); return <span className="inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground"><span className="size-2 rounded-full" style={{ background: ty.color }} />{t(ty.label)}</span> })()}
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
      {dlg && <DocDialog key={dlg.row?.url ?? 'new'} row={dlg.row} project={project ?? ''} type={tf || OTHER_TYPE} onClose={() => setDlg(null)} />}
      {manage && <DocTypesDialog onClose={() => setManage(false)} />}
    </section>
  )
}
