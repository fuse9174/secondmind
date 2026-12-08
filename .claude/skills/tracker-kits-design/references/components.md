# Components (copied from Tracker kits)

Real code from `fuse9174/secondmind`. Paste, then rename domain words. All of it relies on `references/tokens.css`, shadcn/ui and `cn()`.

## Helpers (`lib/utils.ts`)
```ts
/** Sidebar row: icon + label, label hides on the small top bar. */
export const navRow =
  'flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-[color,background-color,box-shadow] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none lg:h-10 lg:w-full lg:shrink-0 lg:overflow-hidden lg:rounded-full lg:whitespace-nowrap group-data-[min=true]/side:lg:bg-card group-data-[min=true]/side:lg:shadow-sm'
/** Sidebar label: hidden on the small top bar, faded and clipped when the rail is minimal. */
export const navLabel = 'max-lg:hidden transition-opacity duration-150 group-data-[min=true]/side:lg:opacity-0'
/**
 * Runs a state change. Only a page change (`page = true`) gets a view transition (a short crossfade);
 * in-page toggles swap at once, because morphing a changing height made the page shake.
 */
export function transition(fn: () => void, page = false) {
  if (!page || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return fn()
  const t = document.startViewTransition(() => flushSync(fn))
  // a newer change skips the previous transition; ignore the resulting rejections
  t.ready.catch(() => {}); t.finished.catch(() => {}); t.updateCallbackDone.catch(() => {})
}
```

## Shell: sidebar + header (`App.tsx`)
`min` = persisted `settings.sidebarMin`. `VIEWS` and `ICONS` are an ordered list of page names and lucide icons.
```tsx
    <div className={cn('app-shell min-h-screen lg:grid lg:transition-[grid-template-columns] lg:duration-300 lg:ease-out', min ? 'lg:grid-cols-[72px_1fr]' : 'lg:grid-cols-[256px_1fr]')}>
      <aside data-min={min} style={{ viewTransitionName: 'sidebar' }} className="group/side flex flex-wrap items-center gap-1 border-b p-3 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:flex-nowrap lg:border-r lg:border-b-0 lg:overflow-x-hidden lg:p-4">
        <div className="flex items-center gap-2.5 py-2 pl-3 lg:mb-2 lg:h-10 lg:gap-3 lg:overflow-hidden lg:whitespace-nowrap lg:pl-1.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-sm text-primary-foreground">T</span>
          <span className={cn('text-lg', navLabel)}>{t('Tracker kits')}</span>
        </div>
        <button onClick={() => setSettings({ sidebarMin: !min })} aria-pressed={min} title={min ? t('Expand menu') : t('Collapse menu')} className={cn(navRow, 'max-lg:hidden lg:mb-1')}>
          {min ? <PanelLeftOpen className="size-4 shrink-0" /> : <PanelLeftClose className="size-4 shrink-0" />}<span className={navLabel}>{min ? t('Expand menu') : t('Collapse menu')}</span>
        </button>
        <nav className="flex w-full gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={t('Views')}>
          {VIEWS.map((v) => {
            const Icon = ICONS[v]
            return (
              <button key={v} onClick={() => go(v)} aria-current={v === view ? 'page' : undefined} title={min ? t(v) : undefined}
                className={cn(navRow, v === view && 'bg-foreground text-background shadow-sm hover:bg-foreground hover:text-background group-data-[min=true]/side:lg:bg-foreground group-data-[min=true]/side:lg:text-background')}>
                <Icon className="size-4 shrink-0" /><span className={navLabel}>{t(v)}</span>
              </button>
            )
          })}
        </nav>
        <div className="ml-auto flex gap-1 lg:mt-auto lg:ml-0 lg:w-full lg:flex-col">
          <SettingsPopover onBackup={exportJson} />
          <Changelog onOpen={open} />
          <VersionHistory />
          <ExportMenu onBackup={exportJson} onImport={() => file.current?.click()} onReport={() => setReportOpen(true)} onWeekly={() => setWeeklyOpen(true)} onProject={() => setProjectOpen(true)} onDaily={() => setDailyOpen(true)} />
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </aside>
      <main key={view + day} style={{ viewTransitionName: 'page' }} className={cn('mx-auto w-full max-w-[1400px] min-w-0 p-4 sm:p-6 lg:p-8', !supportsVT && 'animate-in fade-in duration-200')}>
        <header className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-3">
          <h1 className="mr-auto text-4xl tracking-tight">{t(view)}</h1>
          <button onClick={() => setClock({ hidden: !settings.clock.hidden })} aria-pressed={!settings.clock.hidden} title={settings.clock.hidden ? t('Show clock') : t('Hide clock')} aria-label={settings.clock.hidden ? t('Show clock') : t('Hide clock')}
            className="float inline-flex h-9 items-center gap-2 rounded-xl border bg-card px-3 text-sm hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><CalendarDays className="size-4 text-muted-foreground" />{format(new Date(), 'yyyy/MM/dd')}<Weather /></button>
          <ThemeToggle />
          <Bell onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
          {view !== 'Tools' && (
            <>
              <SearchBox inputRef={search} onOpen={open} />
              <FilterMenu />
              <Button variant="outline" className="h-9 rounded-xl" onClick={() => setQuick(true)} title={t('Quick add') + ' (Ctrl+K)'}><Zap /> {t('Quick add')}</Button>
              <Button className="h-9 rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => setEditing({ task: blank(tasks, settings.urgentDays), edit: true })}><Plus /> {t('New task')}</Button>
            </>
          )}
        </header>
```

## Section (`components/ui/section.tsx`)
```tsx
/** A bordered block with a small heading, so each part of a dialog or page reads as its own section. */
export function Section({ title, count, action, className, children }: { title?: React.ReactNode; count?: number; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('grid min-w-0 content-start animate-in gap-2 rounded-xl border border-section p-3 text-card-foreground duration-200 fade-in slide-in-from-top-1', className)}>
      {(title || action) && (
        <div className="flex min-h-6 items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{title}{count !== undefined && <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">({count})</span>}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
```

## Hint tooltip (`components/ui/tooltip.tsx`)
```tsx
/** Short hover hint. Wrap the trigger; `text` is one line. */
export function Hint({ text, children, side = 'top' }: { text: string; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <T.Provider delayDuration={250}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content side={side} sideOffset={6} className={cn('z-50 max-w-64 animate-in rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md duration-150 fade-in zoom-in-95')}>{text}</T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  )
}
```

## Count (`components/Count.tsx`)
```tsx
/** "(10)" behind a label. */
export const Count = ({ n }: { n: number }) => <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">({n})</span>
```

## Panel and Tile (`components/dashboard/Widgets.tsx`)
```tsx
function Panel({ title, sub, action, className, children }: { title: React.ReactNode; sub?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('float h-full rounded-2xl border border-section bg-card p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="text-base font-medium">{title}</h3>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Tile({ label, value, note, tone, hint, onClick }: { label: string; value: number; note: React.ReactNode; tone?: string; hint: string; onClick: () => void }) {
  const n = useCountUp(value)
  return (
    <Hint text={hint}>
      <button onClick={onClick} className="float flex h-full min-h-36 w-full flex-col items-start rounded-2xl border border-section bg-card p-5 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn('mt-2 font-mono text-5xl tracking-tighter', tone)} aria-label={`${label}: ${value}`}>{n}</span>
        <span className="mt-auto pt-2 text-xs text-muted-foreground">{note}</span>
      </button>
    </Hint>
  )
}
```

## Breakdown with stacked status bars
```tsx
const SEG = (['done', 'inprogress', 'waiting', 'backlog'] as const).map((id) => STATUSES.find((s) => s.id === id)!)
function Breakdown({ c }: { c: Ctx }) {
  const t = useT()
  const [tab, setTab] = useState<'project' | 'env' | 'tag'>('project')
  const groups: Group[] = { project: c.s.byProject, env: c.s.byEnv, tag: c.s.byTag }[tab]
  const max = Math.max(1, ...groups.map((g) => g.total))
  return (
    <Panel title={t('Breakdown')} sub={t('Open and total tasks')} action={
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}><TabsList>{([['project', 'Project'], ['env', 'Environment'], ['tag', 'Tag']] as const).map(([k, l]) => <TabsTrigger key={k} value={k}>{t(l)}</TabsTrigger>)}</TabsList></Tabs>
    }>
      {groups.length === 0 && <p className="text-sm text-muted-foreground">{t('None yet')}</p>}
      <p className="mb-2 flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-muted-foreground">{SEG.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}</span>)}</p>
      <ul key={tab} className="grid gap-1">
        {groups.slice(0, 8).map((g, i) => (
          <li key={g.name}>
            <Hint text={t('{n} tasks, {d} done. Click to list them.', { n: g.total, d: g.done })}>
              <button onClick={() => c.show(g.name, [{ key: `${tab}:${g.name}` }])} className="grid w-full gap-1.5 rounded-lg px-2 py-1.5 text-left hover-row">
                <span className="flex items-baseline gap-3 text-sm"><span className="truncate">{g.name}<Count n={g.total} /></span><span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">{t('{n} open', { n: g.total - g.done })} · {t('{p}% done', { p: pct(g.done, g.total) })}</span></span>
                <span className="h-2 overflow-hidden rounded-full bg-secondary"><span className="grow-x flex h-full gap-0.5" style={{ ...stagger(i), width: `${pct(g.total, max)}%` }}>
                  {SEG.filter((s) => g.by[s.id] > 0).map((s) => <span key={s.id} title={`${g.by[s.id]} ${t(s.label)}`} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flex: g.by[s.id], background: s.hex }} />)}
                </span></span>
              </button>
            </Hint>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
```

## Status (`lib/types.ts`, `components/TaskCard.tsx`)
```tsx
export const STATUSES: { id: Status; label: string; dot: string; hex: string }[] = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-muted-foreground/50', hex: '#7b8794' },
  { id: 'inprogress', label: 'In progress', dot: 'bg-primary', hex: '#c2410c' },
  { id: 'waiting', label: 'Waiting', dot: 'bg-q3-dot', hex: '#b7791f' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-600', hex: '#059669' },
]

export function StatusSeg({ status, onChange }: { status: Task['status']; onChange: (s: Task['status']) => void }) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={t('Status')} className="inline-flex flex-wrap gap-0.5 rounded-xl border p-0.5">
      {STATUSES.map((s) => {
        const on = s.id === status
        return (
          <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => !on && onChange(s.id)} style={{ '--c': s.hex } as React.CSSProperties}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm', on ? 'st-chip font-medium' : 'border-transparent text-muted-foreground hover:bg-hover')}>
            <span className="size-2 rounded-full" style={{ background: s.hex }} />{t(s.label)}
          </button>
        )
      })}
    </div>
  )
}

export function StatusChip({ status }: { status: Task['status'] }) {
  const t = useT()
  const s = STATUSES.find((x) => x.id === status)!
  return (
    <span style={{ '--c': s.hex } as React.CSSProperties} className="st-chip inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium">
      <span className="size-1.5 rounded-full" style={{ background: s.hex }} />
      {t(s.label)}
    </span>
  )
}

/** A tag always gets the same soft colour: hue from a hash of the name, fixed lightness so dark text stays readable. */
export function tagColor(tag: string) {
  let h = 0
  for (const c of tag.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360
  return { background: `hsl(${h} 55% 88%)`, color: `hsl(${h} 45% 22%)`, borderColor: `hsl(${h} 40% 72%)`, hue: h }
}

export function TagChip({ tag }: { tag: string }) {
  const { hue: _, ...style } = tagColor(tag)
  return <span style={style} className="rounded-md border px-1.5 py-0.5 text-xs">#{tag}</span>
}
```

## Progress ring and timeline card (`components/Timeline.tsx`)
```tsx
function Ring({ status, pct }: { status: Task['status']; pct: number | null }) {
  if (status === 'done') return <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><Check className="size-3.5" strokeWidth={3} /></span>
  const c = 2 * Math.PI * 9
  return (
    <svg viewBox="0 0 24 24" className="size-[30px] shrink-0" aria-hidden>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" className={status === 'backlog' ? 'stroke-muted-foreground/50' : 'stroke-border'} strokeDasharray={status === 'backlog' ? '2 3' : undefined} />
      {status === 'waiting' && <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" strokeDasharray="3 4" className="stroke-[var(--q3-dot)]" />}
      {status === 'inprogress' && pct !== null && pct > 0 && <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-primary" strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 12 12)" />}
    </svg>
  )
}

/** One task as a pill: progress ring, title, status line, and who asked for it and who approves. */
function CardView({ c, left, width, top, now, onOpen, showProject, flow }: { c: Card; left?: number; width: number; top?: number; now: string; onOpen: (t: Task) => void; showProject: boolean; flow?: boolean }) {
  const t = useT()
  const { task: k } = c
  const pct = ringPercent(k, now)
  const overdue = k.status !== 'done' && !!k.due && k.due < now
  const status = STATUSES.find((s) => s.id === k.status)!
  const line = [showProject && k.project, !c.start ? t('No dates') : `${t(status.label)}${k.status === 'inprogress' && pct !== null ? ` ${pct}%` : ''}`, overdue && t('Overdue')].filter(Boolean).join(' · ')
  const who = people(k)
  return (
    <button onClick={() => onOpen(k)} title={`${k.title}${c.start ? `: ${c.start} → ${c.end}` : ''}`}
      className={cn('float z-[6] flex items-center justify-between gap-3 rounded-[22px] border bg-card-raised px-3.5 text-left transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[var(--shadow-float-lg)] motion-reduce:transition-none motion-reduce:hover:translate-y-0', !flow && 'absolute', overdue && 'border-destructive/50')}
      style={{ height: CARD_H, width, ...(!flow && { left, top }) }}>
      {/* the ring and title stick to the left edge while the card's start is scrolled out of view */}
      {/* sticky stays inside this wrapper, so the title can never slide under the avatars */}
      <span className="flex min-w-0 flex-1">
        <span className="sticky left-8 z-[1] flex min-w-0 max-w-72 items-center gap-3">
          <Ring status={k.status} pct={pct} />
          {width >= 90 && (
            <span className="min-w-0">
              <span className={cn('block truncate text-[15px] font-medium', k.status === 'done' && 'text-muted-foreground')}>{k.title}</span>
              {width >= 150 && <span className="block truncate text-xs text-muted-foreground">{line}</span>}
            </span>
          )}
        </span>
      </span>
      {width >= 340 && who.length > 0 && (
        <span className="ml-auto flex shrink-0">{who.map((n) => <i key={n} title={n} style={{ background: `hsl(${hue(n)} 38% 46%)` }} className="-ml-2 grid size-[26px] place-items-center rounded-full border-2 border-card-raised text-[10px] font-semibold text-white not-italic first:ml-0">{initials(n)}</i>)}</span>
      )}
    </button>
  )
}
```

## Theme switch (`components/ThemeToggle.tsx`)
```tsx
/** Light / dark switch for the header. The choice is stored under `theme`. */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <button role="switch" aria-checked={dark} aria-label="Dark mode" onClick={toggle}
      className="float relative inline-flex h-9 w-[4.25rem] shrink-0 items-center justify-between rounded-xl border bg-card px-2.5 text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
      <Sun className="size-4" /><Moon className="size-4" />
      <span aria-hidden className={cn('absolute top-1 left-1 grid size-7 place-items-center rounded-lg bg-foreground text-background transition-transform duration-200 ease-out', dark && 'translate-x-[2rem]')}>
        {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </span>
    </button>
  )
}
```

## i18n (`lib/i18n.ts`)
```ts
/** The English text is the key. Thai falls back to English when a key is missing. `{n}` style placeholders are filled from vars. */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const text = (lang === 'th' && TH[key]) || key
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text
}

export function useT() {
  const lang = useStore((s) => s.settings.lang)
  return useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang])
}
```

## Smart input (Quick add): token chips + suggestions
The parser, `tokenize()` and `suggest()` are in `src/lib/capture.ts`, and the UI is in `src/components/QuickAdd.tsx`. Key idea:
```tsx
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
const box = 'col-start-1 row-start-1 min-h-36 w-full px-3 py-2 text-base leading-normal whitespace-pre-wrap break-words md:text-sm'
```

## Motion helpers (`lib/useSlider.ts`, `components/ui/swap.tsx`, `components/ui/collapse.tsx`)
```tsx
import { useLayoutEffect, useRef, useState } from 'react'

/** Position of the element matching `sel` inside the ref'd container, so one pill can slide to the selected option. */
export function useSlider<T extends HTMLElement>(sel: string) {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const a = el.querySelector<HTMLElement>(sel)
      if (a) setBox((b) => (b && b.x === a.offsetLeft && b.y === a.offsetTop && b.w === a.offsetWidth && b.h === a.offsetHeight ? b : { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight }))
    }
    measure()
    const mo = new MutationObserver(measure)
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-state', 'aria-checked'] })
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const id = requestAnimationFrame(() => setReady(true)) // no slide on the first paint
    return () => { mo.disconnect(); ro.disconnect(); cancelAnimationFrame(id) }
  }, [sel])
  const style = box ? ({ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h } as React.CSSProperties) : { opacity: 0 }
  return { ref, style, ready }
}
import { useRef } from 'react'

/** Re-plays a short blur-and-rise when `value` changes after the first render (Copy → Copied, 3 → 4 selected). */
export function Swap({ value, children }: { value: React.Key; children: React.ReactNode }) {
  const first = useRef(true)
  const animate = !first.current
  first.current = false
  return <span key={value} className={animate ? 'swap inline-block' : 'inline-block'}>{children}</span>
}
import { cn } from '@/lib/utils'

/** Height that grows and shrinks (grid rows 0fr ↔ 1fr), so content below moves with it instead of jumping. */
export function Collapse({ open, className, children }: { open: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0', className)} aria-hidden={!open} inert={!open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}
```
Tabs: `TabsList` renders `<span aria-hidden style={style} className="absolute top-0 left-0 rounded-md bg-background shadow-sm ... transition-[transform,width,height] duration-300 ease-out"/>` first, and triggers are `relative z-[1] data-[state=active]:bg-transparent`.
