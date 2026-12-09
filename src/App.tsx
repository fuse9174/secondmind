import { TABS, MORE, LIBRARY } from '@/lib/nav'
import { ChevronDown, ChevronLeft, CalendarCheck, CalendarDays, CalendarRange, ChartColumn, Contact, FolderKanban, GanttChart, LayoutGrid, BookOpen, ListTodo, Plus, Rocket, Search, TriangleAlert, Wrench, Zap } from 'lucide-react'
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { SearchBox } from '@/components/SearchBox'
import { Bell } from '@/components/Bell'
import { DailyDialog, dayHeading, yesterday } from '@/components/DailyDialog'
import { FilterMenu } from '@/components/FilterMenu'
import { DisplayMenu } from '@/components/DisplayMenu'
import { CommandMenu, ShortcutsDialog } from '@/components/CommandMenu'
import { PAGES, viewCmds, type Cmd } from '@/lib/commands'
import { isActiveView } from '@/lib/views'
import { ProjectReportDialog } from '@/components/ProjectReportDialog'
import { Toaster } from '@/components/Toaster'
import { dailySummary, dailyText } from '@/lib/daily'
import { Overview } from '@/components/Overview'
import { Today } from '@/components/Today'
import { ReportDialog } from '@/components/ReportDialog'
import { SettingsPopover } from '@/components/SettingsPopover'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Timeline } from '@/components/Timeline'
import { Releases } from '@/components/Releases'
import { Contacts } from '@/components/Contacts'
import { Docs } from '@/components/Docs'
import { Projects } from '@/components/Projects'
import { CalendarPage } from '@/components/CalendarPage'
import { ReportingPage } from '@/components/ReportingPage'
import { Changelog } from '@/components/Changelog'
import { FloatingClock } from '@/components/FloatingClock'
import { Weather } from '@/components/Weather'
import { WeeklyDialog } from '@/components/WeeklyDialog'
import { QuickAdd } from '@/components/QuickAdd'
import { TasksPage } from '@/components/TasksPage'
import { About } from '@/components/About'
import { blank, TaskDialog, type Editing } from '@/components/TaskDialog'
import { duplicateTask } from '@/lib/tasks'
import { sidebarProjects } from '@/lib/projects'
import { releaseNames } from '@/lib/releases'
import { SideKid } from '@/components/SideKid'
import { MobileNav, type Kid } from '@/components/MobileNav'
import { JiraDialog } from '@/components/JiraDialog'
import { Hint } from '@/components/ui/tooltip'
import { Glow } from '@/components/Glow'
import { backupJson } from '@/lib/backup'
import { backupStale, urgentCount } from '@/lib/live'
import { useDay } from '@/lib/useDay'
import { useAutoBackup, useReminders } from '@/lib/useAlwaysOn'
import { useWakeLock } from '@/lib/useWakeLock'
import { migrateState } from '@/lib/migrate'
import { cn, download, navLabel, navRow, transition } from '@/lib/utils'
import { STATUSES, type Task } from '@/lib/types'
import { useStore } from '@/store'
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import { useHtmlLang, useT } from '@/lib/i18n'

const supportsVT = typeof document !== 'undefined' && 'startViewTransition' in document
const Tools = lazy(() => import('@/components/Tools'))
const GROUPS = [['Overview', 'Today', 'Tasks', 'Calendar', 'Timeline', 'Reporting'], ['Contacts', 'Docs', 'Tools']] as const
const navOn = 'bg-foreground text-background shadow-sm hover:bg-foreground hover:text-background group-data-[min=true]/side:lg:bg-foreground group-data-[min=true]/side:lg:text-background'
/** Dot colour (and words) of a pinned release: Go, No-go, or not set. */
const GO_DOT: Record<string, string> = { go: '#047857', nogo: 'var(--destructive)', '': '' }
const GO_HINT: Record<string, string> = { go: 'Go', nogo: 'No-go', '': 'Not set' }
const VIEWS = [...GROUPS.flat(), 'Projects', 'Releases'] as const
const ICONS = { Reporting: ChartColumn, Calendar: CalendarRange, Overview: LayoutGrid, Today: CalendarCheck, Tasks: ListTodo, Projects: FolderKanban, Timeline: GanttChart, Releases: Rocket, Contacts: Contact, Docs: BookOpen, Tools: Wrench }

export default function App() {
  const t = useT()
  useHtmlLang()
  const [view, setView] = useState<(typeof VIEWS)[number]>('Overview')
  const [editing, setEditing] = useState<Editing>(null)
  const open = (task: Task) => setEditing({ task, edit: false })
  const go = (v: (typeof VIEWS)[number]) => {
    if (v === view) return
    document.documentElement.style.setProperty('--vt-dx', `${VIEWS.indexOf(v) > VIEWS.indexOf(view) ? 28 : -28}px`)
    transition(() => { setView(v); window.scrollTo(0, 0) }, true)
  }
  const file = useRef<HTMLInputElement>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [dailyOpen, setDailyOpen] = useState(false)
  const [quick, setQuick] = useState(false)
  const [jiraOpen, setJiraOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const act = useRef({ go: (_: (typeof VIEWS)[number]) => {}, newTask: () => {} })
  const gAt = useRef(0) // time of the last G press, for G then a page letter
  const [project, setProject] = useState('') // project open on the Projects page
  const [creating, setCreating] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const { tasks, replaceAll, settings, notify, markBackup, setClock, setSettings, setReleaseUi, togglePinRelease } = useStore()
  const releaseUi = useStore((s) => s.releaseUi)
  useEffect(() => { document.documentElement.style.setProperty('--panel-a', String(settings.mapOpacity)) }, [settings.mapOpacity])
  const min = !!settings.sidebarMin
  const day = useDay() // new day: the page below is rebuilt so every "today" is fresh
  useReminders(day)
  useWakeLock()
  const backup = useAutoBackup()
  const urgent = urgentCount(tasks, day)
  const projectCfg = useStore((s) => s.projects)
  const recent = sidebarProjects(projectCfg)
  const pinnedRel = useStore((s) => s.pinnedReleases)
  const relCfg = useStore((s) => s.releases)
  const relNames = useMemo(() => releaseNames(Object.values(projectCfg).map((x) => x.release), relCfg), [projectCfg, relCfg])
  const pinnedRels = pinnedRel.filter((n) => relNames.includes(n))
  const { projectsOpen = true, releasesOpen = true, viewsOpen = true } = settings
  useEffect(() => { document.title = (urgent ? `(${urgent}) ` : '') + 'Tracker kits' }, [urgent])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.shiftKey && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        const d = dailySummary(useStore.getState().tasks, yesterday(), useStore.getState().journal[yesterday()])
        navigator.clipboard?.writeText(dailyText(d, dayHeading(yesterday())))
        notify(d.count ? `Copied yesterday's summary (${d.count} ${d.count === 1 ? 'task' : 'tasks'})` : "Copied yesterday's summary: nothing changed")
      } else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdOpen(true) }
      else if (!mod && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && !(e.target as HTMLElement).isContentEditable && !document.querySelector('[role=dialog]')) {
        const k = e.key.toLowerCase()
        const page = Date.now() - gAt.current < 1200 ? PAGES.find(([, x]) => x.toLowerCase() === k) : undefined
        gAt.current = 0
        if (page) { e.preventDefault(); act.current.go(page[0] as (typeof VIEWS)[number]) }
        else if (k === 'g') gAt.current = Date.now()
        else if (k === 'n') { e.preventDefault(); act.current.newTask() }
        else if (k === 'c') { e.preventDefault(); setQuick(true) }
        else if (e.key === '?') { e.preventDefault(); setHelpOpen(true) }
        else if (e.key === '/') { e.preventDefault(); search.current?.focus() }
      }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [notify])

  const exportJson = () => {
    download('tasks.json', backupJson(useStore.getState()), 'application/json')
    markBackup()
  }
  const importJson = async (f?: File) => {
    if (!f) return
    try {
      const raw = JSON.parse(await f.text())
      const data = Array.isArray(raw) ? raw : raw?.tasks // older backups are a bare task list
      if (!Array.isArray(data) || !data.every((t) => t && typeof t.id === 'string' && typeof t.title === 'string')) throw 0
      const m = migrateState({ tasks: data, ...(Array.isArray(raw) ? {} : { releases: raw.releases, projects: raw.projects, contacts: raw.contacts, docs: raw.docs }) })
      if (confirm(`Replace ${tasks.length} current tasks with ${data.length} imported?`)) replaceAll(m.tasks, { releases: m.releases, projects: m.projects, contacts: m.contacts, docs: m.docs, docTypes: m.docTypes })
    } catch {
      alert('Not a valid tasks.json')
    }
  }
  const newTask = () => setEditing({ task: blank(tasks, settings.urgentDays), edit: true })
  // the installed app's "New task" shortcut opens /?new=1
  useEffect(() => { if (new URLSearchParams(location.search).has('new')) { newTask(); history.replaceState(null, '', '/') } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  act.current = { go, newTask }
  const views = useStore((s) => s.views)
  const tasksUi = useStore((s) => s.tasksUi)
  const table = useStore((s) => s.table)
  const filter = useStore((s) => s.filter)
  const display = useStore((s) => s.display)
  const applyView = (id: string) => { useStore.getState().applyView(id); go('Tasks') }
  const cmds = useMemo<Cmd[]>(() => {
    const A = (id: string, label: string, run: () => void, keys?: string[]): Cmd => ({ id: 'a:' + id, label, group: 'Actions', keys, run })
    return [
      ...tasks.map((x): Cmd => ({ id: 't:' + x.id, label: x.title, hint: x.project, dot: STATUSES.find((s) => s.id === x.status)?.hex, group: 'Tasks', run: () => open(x) })),
      ...PAGES.map(([p, k]): Cmd => ({ id: 'p:' + p, label: t(p), group: 'Go to', keys: ['G', k], run: () => go(p as (typeof VIEWS)[number]) })),
      ...(['Projects', 'Contacts', 'Docs', 'Tools'] as const).map((p): Cmd => ({ id: 'p:' + p, label: t(p), group: 'Go to', run: () => go(p) })),
      ...Object.keys(projectCfg).sort().map((n): Cmd => ({ id: 'j:' + n, label: n, hint: t('Project'), group: 'Projects', run: () => { setProject(n); go('Projects') } })),
      ...viewCmds(views, applyView),
      A('new', t('New task'), newTask, ['N']), A('quick', t('Quick add'), () => setQuick(true), ['C']),
      A('theme', t('Switch theme'), () => { const d = !document.documentElement.classList.contains('dark'); document.documentElement.classList.toggle('dark', d); localStorage.setItem('theme', d ? 'dark' : 'light'); dispatchEvent(new Event('themechange')) }),
      A('backup', t('Download backup'), exportJson), ...(settings.jira?.token ? [A('jira', t('Import from Jira'), () => setJiraOpen(true))] : []), A('daily', t('Daily summary'), () => setDailyOpen(true)), A('weekly', t('Weekly status'), () => setWeeklyOpen(true)), A('project', t('Project report'), () => setProjectOpen(true)),
      A('menu', min ? t('Expand menu') : t('Collapse menu'), () => setSettings({ sidebarMin: !min })), A('keys', t('Keyboard shortcuts'), () => setHelpOpen(true), ['?']),
    ]
  }, [tasks, projectCfg, views, min, t]) // eslint-disable-line react-hooks/exhaustive-deps
  const stale = backupStale(settings.lastBackup, new Date())
  const lastBackup = settings.lastBackup ? format(new Date(settings.lastBackup), 'EEE, d MMM yyyy, HH:mm') : t('never')

  return (
    <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict>
    <>
    <Glow />
    <div className={cn('app-shell min-h-screen lg:grid lg:transition-[grid-template-columns] lg:duration-300 lg:ease-out', min ? 'lg:grid-cols-[72px_1fr]' : 'lg:grid-cols-[256px_1fr]')}>
      <aside data-min={min} style={{ viewTransitionName: 'sidebar' }} className="group/side flex flex-wrap items-center gap-1 border-b p-3 max-lg:hidden lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:flex-nowrap lg:border-r lg:border-b-0 lg:overflow-x-hidden lg:p-4 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-2.5 py-2 pl-3 lg:mb-2 lg:h-10 lg:shrink-0 lg:gap-3 lg:overflow-hidden lg:whitespace-nowrap lg:py-0 lg:pl-1">
          {(() => {
            const logo = <button onClick={() => min && setSettings({ sidebarMin: false })} aria-label={min ? t('Expand menu') : t('Tracker kits')} tabIndex={min ? 0 : -1}
              className={cn('grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-sm text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none', min ? 'cursor-pointer' : 'cursor-default')}>T</button>
            return min ? <Hint text={t('Expand menu')} side="right">{logo}</Hint> : logo
          })()}
          <span className={cn('text-lg', navLabel)}>{t('Tracker kits')}</span>
          <button onClick={() => setSettings({ sidebarMin: true })} aria-label={t('Collapse menu')} title={t('Collapse menu')}
            className="ml-auto grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none max-lg:hidden transition-opacity group-data-[min=true]/side:lg:pointer-events-none group-data-[min=true]/side:lg:opacity-0"><ChevronLeft className="size-4" /></button>
        </div>
        <nav className="flex w-full gap-1 overflow-x-auto lg:shrink-0 lg:flex-col lg:overflow-visible" aria-label={t('Views')}>
          {GROUPS.map((g, i) => (
            <Fragment key={i}>
            <div className={cn('flex gap-1 lg:flex-col', i > 0 && 'max-lg:ml-1 max-lg:border-l max-lg:pl-1 lg:relative lg:mt-2 lg:pt-3 lg:before:absolute lg:before:inset-x-0 lg:before:top-0 lg:before:h-px lg:before:bg-border group-data-[min=true]/side:lg:before:inset-x-2.5')}>
              {g.map((v) => {
                const Icon = ICONS[v]
                return (
                  <button key={v} onClick={() => go(v)} aria-current={v === view ? 'page' : undefined} title={min ? t(v) : undefined}
                    className={cn(navRow, v === view && navOn)}>
                    <Icon className="size-4 shrink-0" /><span className={navLabel}>{t(v)}</span>
                  </button>
                )
              })}
            </div>
            {i === 0 && (
              <div className="flex gap-1 max-lg:ml-1 max-lg:border-l max-lg:pl-1 lg:relative lg:mt-2 lg:flex-col lg:pt-3 lg:before:absolute lg:before:inset-x-0 lg:before:top-0 lg:before:h-px lg:before:bg-border group-data-[min=true]/side:lg:before:inset-x-2.5">
                {views.length > 0 && (
                  <>
                    <div className={cn('relative group-data-[min=true]/side:lg:hidden', navLabel)}>
                      <p className="px-3 text-xs text-muted-foreground group-data-[min=true]/side:lg:hidden">{t('Views')}</p>
                      <button onClick={() => setSettings({ viewsOpen: !viewsOpen })} aria-expanded={viewsOpen} aria-label={t(viewsOpen ? 'Hide views' : 'Show views')} title={t(viewsOpen ? 'Hide views' : 'Show views')} className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 group-data-[min=true]/side:lg:hidden place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground max-lg:hidden"><ChevronDown className={cn('size-4 transition-transform', !viewsOpen && '-rotate-90')} /></button>
                    </div>
                    {viewsOpen && views.map((v) => {
                      const on = view === 'Tasks' && isActiveView(v, { tasksUi, filter, display, table })
                      return (
                        <SideKid key={v.id} label={v.name} on={on} onOpen={() => applyView(v.id)} cross removeLabel={t('Delete view')} onRemove={() => useStore.getState().removeView(v.id)} />
                      )
                    })}
                  </>
                )}
                {/* the Projects page itself, with a shortcut to each recently active project below */}
                <div className="relative">
                  <button onClick={() => go('Projects')} aria-current={view === 'Projects' ? 'page' : undefined} title={t('All projects')} className={cn(navRow, view === 'Projects' && navOn)}>
                    <FolderKanban className="size-4 shrink-0" /><span className={navLabel}>{t('Projects')}</span>
                  </button>
                  {recent.length > 0 && <button onClick={() => setSettings({ projectsOpen: !projectsOpen })} aria-expanded={projectsOpen} aria-label={t(projectsOpen ? 'Hide projects' : 'Show projects')} title={t(projectsOpen ? 'Hide projects' : 'Show projects')} className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 group-data-[min=true]/side:lg:hidden place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground max-lg:hidden group-data-[min=true]/side:hidden"><ChevronDown className={cn('size-4 transition-transform', !projectsOpen && '-rotate-90')} /></button>}
                </div>
                {projectsOpen && recent.map((n) => <SideKid key={n} label={n} dot={projectCfg[n]?.color} on={view === 'Projects' && project === n} onOpen={() => { setProject(n); go('Projects') }} onRemove={() => useStore.getState().saveProject(n, { ...projectCfg[n], pinned: false })} />)}
                <>
                    <div className="relative">
                      <button onClick={() => go('Releases')} aria-current={view === 'Releases' && !pinnedRels.includes(releaseUi.pick ?? '\0') ? 'page' : undefined} title={min ? t('Releases') : undefined} className={cn(navRow, view === 'Releases' && navOn)}>
                        <Rocket className="size-4 shrink-0" /><span className={navLabel}>{t('Releases')}</span>
                      </button>
                      {pinnedRels.length > 0 && <button onClick={() => setSettings({ releasesOpen: !releasesOpen })} aria-expanded={releasesOpen} aria-label={t(releasesOpen ? 'Hide pinned releases' : 'Show pinned releases')} title={t(releasesOpen ? 'Hide pinned releases' : 'Show pinned releases')} className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 group-data-[min=true]/side:lg:hidden place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground max-lg:hidden group-data-[min=true]/side:hidden"><ChevronDown className={cn('size-4 transition-transform', !releasesOpen && '-rotate-90')} /></button>}
                    </div>
                    {releasesOpen && pinnedRels.map((n) => <SideKid key={n} label={n} dot={GO_DOT[relCfg[n]?.go ?? '']} hint={t(GO_HINT[relCfg[n]?.go ?? ''])} on={view === 'Releases' && releaseUi.pick === n} onOpen={() => { setReleaseUi({ pick: n, mode: 'release' }); go('Releases') }} onRemove={() => togglePinRelease(n)} />)}
                                  </>
              </div>
            )}
            </Fragment>
          ))}
        </nav>
        <div className="ml-auto flex gap-1 lg:mt-auto lg:ml-0 lg:w-full lg:flex-col">
          <Changelog onOpen={open} />
          <SettingsPopover onBackup={exportJson} onImport={() => file.current?.click()} onJira={() => setJiraOpen(true)} />
          <About />
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </aside>

      <div className="topbar panel-pop sticky top-0 z-30 border-b lg:hidden">
        <div className="flex h-14 items-center gap-2 px-4 pt-[env(safe-area-inset-top)]">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-sm text-primary-foreground" aria-hidden>T</span>
          <h1 className="min-w-0 flex-1 truncate text-xl tracking-tight">{t(view)}</h1>
          {view !== 'Tools' && <button onClick={() => setSearchOpen(!searchOpen)} aria-pressed={searchOpen} aria-label={t('Search')} className="float grid size-10 place-items-center rounded-full border bg-card"><Search className="size-[18px]" /></button>}
          <Bell onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
        </div>
        {searchOpen && view !== 'Tools' && <div className="px-4 pb-3"><SearchBox inputRef={search} onOpen={(x) => { setSearchOpen(false); open(x) }} /></div>}
      </div>

      <main key={view + day} style={{ viewTransitionName: 'page' }} className={cn('mx-auto w-full max-w-[1400px] min-w-0 p-4 max-lg:pb-28 sm:p-6 lg:p-8', !supportsVT && 'animate-in fade-in duration-200')}>
        <header className="mb-4 flex items-center gap-x-3 gap-y-3 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 max-lg:pb-1 lg:mb-6 lg:flex-wrap">
          <h1 className="mr-auto text-4xl tracking-tight max-lg:hidden">{t(view)}</h1>
          <button onClick={() => setClock({ hidden: !settings.clock.hidden })} aria-pressed={!settings.clock.hidden} title={settings.clock.hidden ? t('Show clock') : t('Hide clock')} aria-label={settings.clock.hidden ? t('Show clock') : t('Hide clock')}
            className="float inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border bg-card px-3 text-sm max-lg:hidden hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><CalendarDays className="size-4 text-muted-foreground" />{format(new Date(), 'EEE, d MMM yyyy')}<Weather /></button>
          <span className="max-lg:hidden"><ThemeToggle /></span>
          <span className="max-lg:hidden"><Bell onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} /></span>
          {view !== 'Tools' && (
            <>
              <span className="max-lg:hidden"><SearchBox inputRef={search} onOpen={open} /></span>
              <FilterMenu />
              {view === 'Tasks' && tasksUi.tab !== 'Dependencies' && <DisplayMenu />}
              <Button variant="outline" className="h-9 shrink-0 rounded-xl max-lg:hidden" onClick={() => setQuick(true)} title={t('Quick add') + ' (C)'}><Zap /> {t('Quick add')}</Button>
              <Button className="h-9 rounded-xl bg-foreground text-background hover:bg-foreground/90 max-lg:hidden" onClick={newTask}><Plus /> {t('New task')}</Button>
            </>
          )}
        </header>
        {view === 'Overview' && <Overview go={go} onOpen={open} />}
        {view === 'Today' && <Today onOpen={open} />}
        {view === 'Tasks' && (
          <TasksPage onOpen={open} onCreate={(priority, urgent) => setEditing({ task: { ...blank(tasks, settings.urgentDays), priority, urgent }, edit: true })} />
        )}
        {view === 'Projects' && <Projects sel={project} onSel={setProject} creating={creating} onCreating={() => setCreating(false)} onOpen={open} onCreate={(project) => setEditing({ task: { ...blank(tasks, settings.urgentDays), project }, edit: true })} />}
        {view === 'Reporting' && <ReportingPage onOpen={open} onProject={(n) => { setProject(n); go('Projects') }} reports={{ daily: () => setDailyOpen(true), weekly: () => setWeeklyOpen(true), project: () => setProjectOpen(true), yearly: () => setReportOpen(true) }} />}
        {view === 'Calendar' && <CalendarPage onOpen={open} onCreate={(due) => setEditing({ task: { ...blank(tasks, settings.urgentDays), due }, edit: true })} />}
        {view === 'Timeline' && <Timeline onOpen={open} />}
        {view === 'Releases' && <Releases onOpen={open} />}
        {view === 'Contacts' && <Contacts onOpen={open} />}
        {view === 'Docs' && <Docs onOpen={open} />}
        {view === 'Tools' && <Suspense fallback={<p className="text-sm text-muted-foreground">{t('Loading')}</p>}><Tools /></Suspense>}
        <footer role="note" className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-amber-600/40 pt-3 text-xs text-muted-foreground">
          <TriangleAlert className="size-4 shrink-0 text-amber-600" aria-hidden />
          <p className="min-w-0 flex-1">{t('All data is stored only in this browser, not on a server. Clearing site data, private mode, or another browser or device loses it. Export a backup regularly. The backup holds tasks, releases and projects; the changelog stays in this browser and is exported from its own page.')} <span className={cn('font-mono', stale && 'font-medium text-amber-700 dark:text-amber-400')}>{t('Last backup')}: {lastBackup}{stale && ` · ${t('back up now')}`}</span></p>
          {backup.needs && <Button size="sm" className="h-7 rounded-lg" onClick={backup.reconnect}>{t('Reconnect backup file')}</Button>}
          <Button variant={stale ? 'default' : 'outline'} size="sm" className="h-7 rounded-lg" onClick={exportJson}>{t('Back up now')}</Button>
        </footer>
      </main>
      <TaskDialog editing={editing} onClose={() => setEditing(null)} onDuplicate={(x) => setEditing({ task: duplicateTask(x), edit: true })} onOpen={open} />
    </div>
    <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    <WeeklyDialog open={weeklyOpen} onClose={() => setWeeklyOpen(false)} />
    <ProjectReportDialog open={projectOpen} onClose={() => setProjectOpen(false)} />
    <DailyDialog open={dailyOpen} onClose={() => setDailyOpen(false)} />
    {view !== 'Tools' && <button onClick={() => setQuick(true)} aria-label={t('Quick add')} className="fab fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-foreground text-background shadow-[var(--shadow-float-lg)] transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none lg:hidden"><Plus className="size-6" /></button>}
    <MobileNav view={view} go={(id) => go(id as (typeof VIEWS)[number])} open={more} onOpen={() => setMore(true)} onClose={() => setMore(false)}
      tabs={TABS.map((id) => ({ id, label: id, icon: ICONS[id] }))} more={MORE.map((id) => ({ id, label: id, icon: ICONS[id] }))} library={LIBRARY.map((id) => ({ id, label: id, icon: ICONS[id] }))}
      saved={views.map((v): Kid => ({ key: v.id, label: v.name, on: view === 'Tasks' && isActiveView(v, { tasksUi, filter, display, table }), open: () => applyView(v.id) }))}
      kids={[...recent.map((n): Kid => ({ key: 'p' + n, label: n, dot: projectCfg[n]?.color, on: view === 'Projects' && project === n, open: () => { setProject(n); go('Projects') } })),
        ...pinnedRels.map((n): Kid => ({ key: 'r' + n, label: n, dot: GO_DOT[relCfg[n]?.go ?? ''], on: view === 'Releases' && releaseUi.pick === n, open: () => { setReleaseUi({ pick: n, mode: 'release' }); go('Releases') } }))]}
      right={<ThemeToggle />}
      footer={<><Changelog onOpen={open} /><SettingsPopover onBackup={exportJson} onImport={() => file.current?.click()} onJira={() => setJiraOpen(true)} /><About /></>} />
    <FloatingClock />
    <QuickAdd open={quick} onClose={() => setQuick(false)} onFull={(title) => setEditing({ task: { ...blank(tasks, settings.urgentDays), title }, edit: true })} />
    <JiraDialog open={jiraOpen} onClose={() => setJiraOpen(false)} />
    <CommandMenu open={cmdOpen} onClose={() => setCmdOpen(false)} cmds={cmds} />
    <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    <Toaster onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
    </>
    </LazyMotion></MotionConfig>
  )
}
