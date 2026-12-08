import { PanelLeftClose, PanelLeftOpen, CalendarDays, Contact, FolderKanban, GanttChart, LayoutGrid, Link2, ListTodo, Plus, Rocket, TriangleAlert, Wrench, Zap } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { SearchBox } from '@/components/SearchBox'
import { Bell } from '@/components/Bell'
import { DailyDialog, dayHeading, yesterday } from '@/components/DailyDialog'
import { FilterMenu } from '@/components/FilterMenu'
import { ProjectReportDialog } from '@/components/ProjectReportDialog'
import { Toaster } from '@/components/Toaster'
import { dailySummary, dailyText } from '@/lib/daily'
import { Overview } from '@/components/Overview'
import { ReportDialog } from '@/components/ReportDialog'
import { SettingsPopover } from '@/components/SettingsPopover'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Timeline } from '@/components/Timeline'
import { Releases } from '@/components/Releases'
import { Contacts } from '@/components/Contacts'
import { Links } from '@/components/Links'
import { Projects } from '@/components/Projects'
import { Changelog } from '@/components/Changelog'
import { FloatingClock } from '@/components/FloatingClock'
import { Weather } from '@/components/Weather'
import { WeeklyDialog } from '@/components/WeeklyDialog'
import { QuickAdd } from '@/components/QuickAdd'
import { TasksPage } from '@/components/TasksPage'
import { About } from '@/components/About'
import { blank, TaskDialog, type Editing } from '@/components/TaskDialog'
import { duplicateTask } from '@/lib/tasks'
import { backupJson } from '@/lib/backup'
import { backupStale, urgentCount } from '@/lib/live'
import { useDay } from '@/lib/useDay'
import { useAutoBackup, useReminders } from '@/lib/useAlwaysOn'
import { useWakeLock } from '@/lib/useWakeLock'
import { migrateState } from '@/lib/migrate'
import { cn, download, navLabel, navRow, transition } from '@/lib/utils'
import type { Task } from '@/lib/types'
import { useStore } from '@/store'
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import { useHtmlLang, useT } from '@/lib/i18n'

const supportsVT = typeof document !== 'undefined' && 'startViewTransition' in document
const Tools = lazy(() => import('@/components/Tools'))
const GROUPS = [['Overview', 'Tasks', 'Timeline', 'Projects', 'Releases'], ['Contacts', 'Links', 'Tools']] as const
const VIEWS = GROUPS.flat()
const ICONS = { Overview: LayoutGrid, Tasks: ListTodo, Projects: FolderKanban, Timeline: GanttChart, Releases: Rocket, Contacts: Contact, Links: Link2, Tools: Wrench }

export default function App() {
  const t = useT()
  useHtmlLang()
  const [view, setView] = useState<(typeof VIEWS)[number]>('Overview')
  const [editing, setEditing] = useState<Editing>(null)
  const open = (task: Task) => setEditing({ task, edit: false })
  const go = (v: (typeof VIEWS)[number]) => {
    if (v === view) return
    transition(() => { setView(v); window.scrollTo(0, 0) }, true)
  }
  const file = useRef<HTMLInputElement>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [dailyOpen, setDailyOpen] = useState(false)
  const [quick, setQuick] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const { tasks, replaceAll, settings, notify, markBackup, setClock, setSettings } = useStore()
  const min = !!settings.sidebarMin
  const day = useDay() // new day: the page below is rebuilt so every "today" is fresh
  useReminders(day)
  useWakeLock()
  const backup = useAutoBackup()
  const urgent = urgentCount(tasks, day)
  useEffect(() => { document.title = (urgent ? `(${urgent}) ` : '') + 'Tracker kits' }, [urgent])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.shiftKey && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        const d = dailySummary(useStore.getState().tasks, yesterday())
        navigator.clipboard?.writeText(dailyText(d, dayHeading(yesterday())))
        notify(d.count ? `Copied yesterday's summary (${d.count} ${d.count === 1 ? 'task' : 'tasks'})` : "Copied yesterday's summary: nothing changed")
      } else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setQuick(true) }
      else if (e.key === '/' && !mod && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && !(e.target as HTMLElement).isContentEditable) { e.preventDefault(); search.current?.focus() }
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
      const m = migrateState({ tasks: data, ...(Array.isArray(raw) ? {} : { releases: raw.releases, projects: raw.projects, contacts: raw.contacts }) })
      if (confirm(`Replace ${tasks.length} current tasks with ${data.length} imported?`)) replaceAll(m.tasks, { releases: m.releases, projects: m.projects, contacts: m.contacts })
    } catch {
      alert('Not a valid tasks.json')
    }
  }
  const stale = backupStale(settings.lastBackup, new Date())
  const lastBackup = settings.lastBackup ? format(new Date(settings.lastBackup), 'yyyy/MM/dd HH:mm') : t('never')

  return (
    <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict>
    <>
    <div className={cn('app-shell min-h-screen lg:grid lg:transition-[grid-template-columns] lg:duration-300 lg:ease-out', min ? 'lg:grid-cols-[72px_1fr]' : 'lg:grid-cols-[256px_1fr]')}>
      <aside data-min={min} style={{ viewTransitionName: 'sidebar' }} className="group/side flex flex-wrap items-center gap-1 border-b p-3 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:flex-nowrap lg:border-r lg:border-b-0 lg:overflow-x-hidden lg:p-4">
        <div className="flex items-center gap-2.5 py-2 pl-3 lg:mb-2 lg:h-10 lg:gap-3 lg:overflow-hidden lg:whitespace-nowrap lg:pl-1.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-sm text-primary-foreground">T</span>
          <span className={cn('text-lg', navLabel)}>{t('Tracker kits')}</span>
        </div>
        {/* a small round icon button, unlike the nav rows, so it is not hit by accident */}
        <button onClick={() => setSettings({ sidebarMin: !min })} aria-pressed={min} aria-label={min ? t('Expand menu') : t('Collapse menu')} title={min ? t('Expand menu') : t('Collapse menu')}
          className="float max-lg:hidden mb-1 size-8 self-end rounded-full border bg-card text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none group-data-[min=true]/side:self-center lg:grid lg:place-items-center">
          {min ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
        <nav className="flex w-full gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={t('Views')}>
          {GROUPS.map((g, i) => (
            <div key={i} className={cn('flex gap-1 lg:flex-col', i > 0 && 'max-lg:ml-1 max-lg:border-l max-lg:pl-1 lg:mt-2 lg:border-t lg:pt-3')}>
              {g.map((v) => {
                const Icon = ICONS[v]
                return (
                  <button key={v} onClick={() => go(v)} aria-current={v === view ? 'page' : undefined} title={min ? t(v) : undefined}
                    className={cn(navRow, v === view && 'bg-foreground text-background shadow-sm hover:bg-foreground hover:text-background group-data-[min=true]/side:lg:bg-foreground group-data-[min=true]/side:lg:text-background')}>
                    <Icon className="size-4 shrink-0" /><span className={navLabel}>{t(v)}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="ml-auto flex gap-1 lg:mt-auto lg:ml-0 lg:w-full lg:flex-col">
          <Changelog onOpen={open} />
          <SettingsPopover onBackup={exportJson} onImport={() => file.current?.click()} onReport={() => setReportOpen(true)} onWeekly={() => setWeeklyOpen(true)} onProject={() => setProjectOpen(true)} onDaily={() => setDailyOpen(true)} />
          <About />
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
        {view === 'Overview' && <Overview go={go} onOpen={open} />}
        {view === 'Tasks' && (
          <TasksPage onOpen={open} onCreate={(priority, urgent) => setEditing({ task: { ...blank(tasks, settings.urgentDays), priority, urgent }, edit: true })} />
        )}
        {view === 'Projects' && <Projects onOpen={open} onCreate={(project) => setEditing({ task: { ...blank(tasks, settings.urgentDays), project }, edit: true })} />}
        {view === 'Timeline' && <Timeline onOpen={open} />}
        {view === 'Releases' && <Releases onOpen={open} />}
        {view === 'Contacts' && <Contacts onOpen={open} />}
        {view === 'Links' && <Links onOpen={open} />}
        {view === 'Tools' && <Suspense fallback={<p className="text-sm text-muted-foreground">{t('Loading')}</p>}><Tools /></Suspense>}
        <footer role="note" className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-amber-600/40 pt-3 text-xs text-muted-foreground">
          <TriangleAlert className="size-4 shrink-0 text-amber-600" aria-hidden />
          <p className="min-w-0 flex-1">{t('All data is stored only in this browser, not on a server. Clearing site data, private mode, or another browser or device loses it. Export a backup regularly. The backup holds tasks, releases and projects; the changelog stays in this browser and is exported from its own page.')} <span className={cn('font-mono', stale && 'font-medium text-amber-700 dark:text-amber-400')}>{t('Last backup')}: {lastBackup}{stale && ` · ${t('back up now')}`}</span></p>
          {backup.needs && <Button size="sm" className="h-7 rounded-lg" onClick={backup.reconnect}>{t('Reconnect backup file')}</Button>}
          <Button variant={stale ? 'default' : 'outline'} size="sm" className="h-7 rounded-lg" onClick={exportJson}>{t('Back up now')}</Button>
        </footer>
      </main>
      <TaskDialog editing={editing} onClose={() => setEditing(null)} onDuplicate={(x) => setEditing({ task: duplicateTask(x), edit: true })} />
    </div>
    <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    <WeeklyDialog open={weeklyOpen} onClose={() => setWeeklyOpen(false)} />
    <ProjectReportDialog open={projectOpen} onClose={() => setProjectOpen(false)} />
    <DailyDialog open={dailyOpen} onClose={() => setDailyOpen(false)} />
    <FloatingClock />
    <QuickAdd open={quick} onClose={() => setQuick(false)} />
    <Toaster onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
    </>
    </LazyMotion></MotionConfig>
  )
}
