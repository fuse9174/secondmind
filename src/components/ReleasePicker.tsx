import { Check, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/lib/i18n'
import { daysToDeploy, groupReleases, type ReleaseView } from '@/lib/releases'
import type { ReleaseConfig } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Go / No-go decision as a small badge; nothing when undecided. */
export function GoBadge({ go }: { go: ReleaseConfig['go'] | undefined }) {
  const t = useT()
  if (!go) return null
  return <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[11px] leading-none font-medium text-white', go === 'go' ? 'bg-emerald-700' : 'bg-destructive')}>{go === 'go' ? t('Go') : t('No-go')}</span>
}

function when(c: ReleaseConfig | undefined, now: string, t: ReturnType<typeof useT>) {
  if (c?.closedAt) return t('Released')
  const d = daysToDeploy(c ?? { deployDate: '' }, now)
  return d === null ? '' : d < 0 ? t('deployed') : d === 0 ? t('today') : t('in {n}d', { n: d })
}


/** One button for any number of releases: search, Open / Released filter, grouped list, and previous / next. `sel` '' is the no-release bucket. */
export function ReleasePicker({ names, releases, sel, counts, noneCount, now, onPick }: { names: string[]; releases: Record<string, ReleaseConfig>; sel: string; counts: Record<string, number>; noneCount: number; now: string; onPick: (n: string) => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [view, setView] = useState<ReleaseView>(releases[sel]?.closedAt ? 'all' : 'open')
  const groups = groupReleases(names, releases, q, view)
  const flat = groups.flatMap((g) => g.names)
  const i = flat.indexOf(sel)
  const step = (d: number) => flat.length && onPick(flat[(i < 0 ? (d > 0 ? 0 : flat.length - 1) : (i + d + flat.length) % flat.length)])
  const pick = (n: string) => { onPick(n); setOpen(false) }
  const row = (n: string) => (
    <button key={n} role="option" aria-selected={n === sel} onClick={() => pick(n)} className={cn('flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-hover', n === sel && 'bg-secondary')}>
      {releases[n]?.closedAt ? <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : <span className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{n}</span>
      <GoBadge go={releases[n]?.go} />
      <span className="shrink-0 text-xs text-muted-foreground">{when(releases[n], now, t)}</span>
      <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{counts[n] ?? 0}</span>
    </button>
  )
  const c = releases[sel]
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label={t('Previous release')} onClick={() => step(-1)}><ChevronLeft /></Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button aria-label={t('Choose release')} className="float flex h-9 min-w-48 max-w-full items-center gap-2 rounded-xl border border-section bg-card px-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/10">
            <span className="min-w-0 flex-1 truncate font-medium">{sel || t('No release')}</span>
            <GoBadge go={c?.go} />
            <span className="shrink-0 text-xs text-muted-foreground">{when(c, now, t)}</span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid w-[min(24rem,calc(100vw-2rem))] gap-2 p-2">
          <Input autoFocus className="h-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search releases')} aria-label={t('Search releases')} />
          <Tabs value={view} onValueChange={(v) => setView(v as ReleaseView)}>
            <TabsList className="w-full"><TabsTrigger value="open">{t('Open')}</TabsTrigger><TabsTrigger value="released">{t('Released')}</TabsTrigger><TabsTrigger value="all">{t('All')}</TabsTrigger></TabsList>
          </Tabs>
          <div role="listbox" aria-label={t('Releases')} className="grid max-h-72 gap-2 overflow-y-auto">
            {groups.map((g) => (
              <div key={g.key}>
                <h4 className="px-2 pb-1 text-xs text-muted-foreground">{t(g.key)}<span className="ml-1 font-mono">({g.names.length})</span></h4>
                {g.names.map(row)}
              </div>
            ))}
            {noneCount > 0 && !q && <div><h4 className="px-2 pb-1 text-xs text-muted-foreground">{t('Other')}</h4><button role="option" aria-selected={sel === ''} onClick={() => pick('')} className={cn('flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-hover', sel === '' && 'bg-secondary')}><span className="size-4 shrink-0" /><span className="flex-1">{t('No release')}</span><span className="font-mono text-xs text-muted-foreground">{noneCount}</span></button></div>}
            {groups.length === 0 && !(noneCount > 0 && !q) && <p className="px-2 py-4 text-center text-sm text-muted-foreground">{t('No releases match.')}</p>}
          </div>
        </PopoverContent>
      </Popover>
      <Button variant="outline" size="icon" className="size-9 rounded-xl" aria-label={t('Next release')} onClick={() => step(1)}><ChevronRight /></Button>
    </div>
  )
}
