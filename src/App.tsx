import { Download, Plus, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CalendarView } from '@/components/CalendarView'
import { Stats } from '@/components/Stats'
import { SettingsPopover } from '@/components/SettingsPopover'
import { ThemeToggle } from '@/components/ThemeToggle'
import { DepGraph } from '@/components/DepGraph'
import { Board, Matrix } from '@/components/Lanes'
import { blank, TaskDialog } from '@/components/TaskDialog'
import { normalizeTask } from '@/lib/tasks'
import type { Task } from '@/lib/types'
import { useStore, type Filter } from '@/store'

const supportsVT = typeof document !== 'undefined' && 'startViewTransition' in document
const VIEWS = ['Overview', 'Tasks', 'Dependencies'] as const

function FilterSelect({ k, label }: { k: keyof Filter; label: string }) {
  const tasks = useStore((s) => s.tasks)
  const value = useStore((s) => s.filter[k])
  const setFilter = useStore((s) => s.setFilter)
  const opts = [...new Set(tasks.flatMap((t) => (k === 'tag' ? t.tags : [t[k]])).filter(Boolean))].sort()
  return (
    <Select value={value || 'all'} onValueChange={(v) => setFilter({ [k]: v === 'all' ? '' : v })}>
      <SelectTrigger className="w-36" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All {label}</SelectItem>
        {opts.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

export default function App() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Overview')
  const [editing, setEditing] = useState<Task | null>(null)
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
  const { tasks, replaceAll } = useStore()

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
    <div className="mx-auto max-w-[1440px] px-6 py-6">
      <header style={{ viewTransitionName: 'header' }} className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 bg-background">
        <h1 className="text-lg font-medium">Second mind</h1>
        <Tabs value={view} onValueChange={(v) => go(v as typeof view)}>
          <TabsList>{VIEWS.map((v) => <TabsTrigger key={v} value={v}>{v}</TabsTrigger>)}</TabsList>
        </Tabs>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <FilterSelect k="project" label="projects" />
          <FilterSelect k="env" label="envs" />
          <FilterSelect k="tag" label="tags" />
          <SettingsPopover />
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={exportJson} aria-label="Export JSON"><Download /></Button>
          <Button variant="ghost" size="icon" onClick={() => file.current?.click()} aria-label="Import JSON"><Upload /></Button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = '' }} />
          <Button onClick={() => setEditing(blank())}><Plus /> New task</Button>
        </div>
      </header>
      <main key={view} style={{ viewTransitionName: 'page' }} className={supportsVT ? '' : 'animate-in fade-in slide-in-from-bottom-2 duration-300'}>
      {view === 'Overview' && (
        <div className="grid gap-8">
          <Stats />
          <section>
            <h2 className="mb-3 text-sm font-medium">Calendar</h2>
            <CalendarView onOpen={setEditing} />
          </section>
        </div>
      )}
      {view === 'Tasks' && (
        <div className="grid gap-8">
          <section>
            <h2 className="mb-3 text-sm font-medium">Priority matrix</h2>
            <Matrix onOpen={setEditing} />
          </section>
          <Board onOpen={setEditing} />
        </div>
      )}
      {view === 'Dependencies' && <DepGraph onOpen={setEditing} />}
      </main>
      <TaskDialog task={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
