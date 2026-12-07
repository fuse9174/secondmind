import { CalendarDays, GanttChart, LayoutGrid, Link2, ListTodo, Network, Plus, Rocket, Search, Wrench, X, Zap } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Bell } from '@/components/Bell'
import { DailyDialog, dayHeading, yesterday } from '@/components/DailyDialog'
import { FilterMenu } from '@/components/FilterMenu'
import { ProjectReportDialog } from '@/components/ProjectReportDialog'
import { Toaster } from '@/components/Toaster'
import { dailySummary, dailyText } from '@/lib/daily'
import { CalendarView } from '@/components/CalendarView'
import { Stats } from '@/components/Stats'
import { ExportMenu } from '@/components/ExportMenu'
import { ReportDialog } from '@/components/ReportDialog'
import { SettingsPopover } from '@/components/SettingsPopover'
import { ThemeToggle } from '@/components/ThemeToggle'
import { DepGraph } from '@/components/DepGraph'
import { Timeline } from '@/components/Timeline'
import { Releases } from '@/components/Releases'
import { Links } from '@/components/Links'
import { Weather } from '@/components/Weather'
import { WeeklyDialog } from '@/components/WeeklyDialog'
import { QuickAdd } from '@/components/QuickAdd'
import { Board, Matrix } from '@/components/Lanes'
import { blank, TaskDialog, type Editing } from '@/components/TaskDialog'
import { normalizeTask } from '@/lib/tasks'
import { cn, navRow } from '@/lib/utils'
import type { Task } from '@/lib/types'
import { useStore } from '@/store'

const supportsVT = typeof document !== 'undefined' && 'startViewTransition' in document
const Tools = lazy(() => import('@/components/Tools'))
const VIEWS = ['Overview', 'Tasks', 'Timeline', 'Dependencies', 'Releases', 'Links', 'Tools'] as const
const ICONS = { Overview: LayoutGrid, Tasks: ListTodo, Timeline: GanttChart, Dependencies: Network, Releases: Rocket, Links: Link2, Tools: Wrench }

export default function App() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Overview')
  const [editing, setEditing] = useState<Editing>(null)
  const open = (task: Task) => setEditing({ task, edit: false })
  const go = (v: (typeof VIEWS)[number]) => {
    if (v === view) return
    if (!document.startViewTransition) return setView(v)
    const t = document.startViewTransition(() => {
      flushSync(() => setView(v))
      window.scrollTo(0, 0)
    })
    // a newer click skips the previous transition; ignore the resulting rejections
    t.ready.catch(() => {}); t.finished.catch(() => {}); t.updateCallbackDone.catch(() => {})
  }
  const file = useRef<HTMLInputElement>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [dailyOpen, setDailyOpen] = useState(false)
  const [quick, setQuick] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const { tasks, replaceAll, settings, filter, setFilter, notify } = useStore()
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.shiftKey && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        const d = dailySummary(useStore.getState().tasks, yesterday())
        navigator.clipboard?.writeText(dailyText(d, dayHeading(yesterday())))
        notify(d.count ? `Copied yesterday's summary (${d.count} ${d.count === 1 ? 'line' : 'lines'})` : "Copied yesterday's summary: nothing changed")
      } else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setQuick(true) }
      else if (e.key === '/' && !mod && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && !(e.target as HTMLElement).isContentEditable) { e.preventDefault(); search.current?.focus() }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [notify])

  const exportJson = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' }))
    a.download = 'tasks.json'
    a.click()
  }
  const importJson = async (f?: File) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (!Array.isArray(data) || !data.every((t) => t && typeof t.id === 'string' && typeof t.title === 'string')) throw 0
      if (confirm(`Replace ${tasks.length} current tasks with ${data.length} imported?`)) replaceAll(data.map(normalizeTask))
    } catch {
      alert('Not a valid tasks.json')
    }
  }

  return (
    <>
    <div className="app-shell min-h-screen lg:grid lg:grid-cols-[256px_1fr]">
      <aside style={{ viewTransitionName: 'sidebar' }} className="flex flex-wrap items-center gap-1 border-b p-3 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:flex-nowrap lg:border-r lg:border-b-0 lg:p-4">
        <div className="flex items-center gap-2.5 px-3 py-2 lg:mb-4">
          <span className="grid size-7 place-items-center rounded-lg bg-primary text-sm text-primary-foreground">T</span>
          <span className="text-lg">Tracker kits</span>
        </div>
        <nav className="flex w-full gap-1 overflow-x-auto lg:w-auto lg:flex-col lg:overflow-visible" aria-label="Views">
          {VIEWS.map((v) => {
            const Icon = ICONS[v]
            return (
              <button key={v} onClick={() => go(v)} aria-current={v === view ? 'page' : undefined}
                className={cn(navRow, v === view && 'bg-foreground text-background hover:bg-foreground hover:text-background')}>
                <Icon className="size-4" />{v}
              </button>
            )
          })}
        </nav>
        <div className="ml-auto flex gap-1 lg:mt-auto lg:ml-0 lg:flex-col">
          <SettingsPopover onBackup={exportJson} />
          <ThemeToggle />
          <ExportMenu onBackup={exportJson} onImport={() => file.current?.click()} onReport={() => setReportOpen(true)} onWeekly={() => setWeeklyOpen(true)} onProject={() => setProjectOpen(true)} onDaily={() => setDailyOpen(true)} />
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </aside>

      <main key={view} style={{ viewTransitionName: 'page' }} className={cn('mx-auto w-full max-w-[1400px] min-w-0 p-4 sm:p-6 lg:p-8', !supportsVT && 'animate-in fade-in slide-in-from-bottom-2 duration-300')}>
        <header className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-3">
          <h1 className="mr-auto text-4xl tracking-tight">{view}</h1>
          <span className="float inline-flex h-9 items-center gap-2 rounded-xl border bg-card px-3 text-sm"><CalendarDays className="size-4 text-muted-foreground" />{format(new Date(), 'EEE, MMM d')}<Weather /></span>
          <Bell onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
          {view !== 'Tools' && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input ref={search} value={filter.q} onChange={(e) => setFilter({ q: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && (setFilter({ q: '' }), e.currentTarget.blur())}
                  placeholder="Search" aria-label="Search tasks" className="float h-9 w-44 rounded-xl bg-card pr-8 pl-9 sm:w-56" />
                {filter.q && <button onClick={() => setFilter({ q: '' })} aria-label="Clear search" className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-hover"><X className="size-3.5" /></button>}
              </div>
              <FilterMenu />
              <Button variant="outline" className="h-9 rounded-xl" onClick={() => setQuick(true)} title="Quick add (Ctrl+K)"><Zap /> Quick add</Button>
              <Button className="h-9 rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={() => setEditing({ task: blank(tasks, settings.urgentDays), edit: true })}><Plus /> New task</Button>
            </>
          )}
        </header>
        {view === 'Overview' && (
          <div className="grid gap-8">
            <section id="calendar" className="scroll-mt-6">
              <h2 className="mb-3 text-base font-medium">Calendar and upcoming</h2>
              <CalendarView onOpen={open} />
            </section>
            <Stats go={go} />
          </div>
        )}
        {view === 'Tasks' && (
          <div className="grid gap-8">
            <section>
              <h2 className="mb-3 text-base font-medium">Priority matrix</h2>
              <Matrix onOpen={open} />
            </section>
            <Board onOpen={open} />
          </div>
        )}
        {view === 'Timeline' && <Timeline onOpen={open} />}
        {view === 'Dependencies' && <DepGraph onOpen={open} />}
        {view === 'Releases' && <Releases onOpen={open} />}
        {view === 'Links' && <Links onOpen={open} />}
        {view === 'Tools' && <Suspense fallback={<p className="text-sm text-muted-foreground">Loading</p>}><Tools /></Suspense>}
      </main>
      <TaskDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
    <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    <WeeklyDialog open={weeklyOpen} onClose={() => setWeeklyOpen(false)} />
    <ProjectReportDialog open={projectOpen} onClose={() => setProjectOpen(false)} />
    <DailyDialog open={dailyOpen} onClose={() => setDailyOpen(false)} />
    <QuickAdd open={quick} onClose={() => setQuick(false)} />
    <Toaster onOpen={(id) => { const t = useStore.getState().tasks.find((x) => x.id === id); if (t) open(t) }} />
    </>
  )
}
