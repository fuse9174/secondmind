import { useMemo } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/lib/i18n'
import { groupDone, groupTasks, type GroupMode } from '@/lib/groups'
import { cn } from '@/lib/utils'
import { TASK_TABS, type TasksUi } from '@/lib/views'
import { useStore, useVisible } from '@/store'
import { DepGraph } from './DepGraph'
import { Board, Matrix } from './Lanes'
import { TaskTable } from './TaskTable'
import { today } from './TaskCard'
import type { Task } from '@/lib/types'

const MODES: [GroupMode, string][] = [['week', 'Due week'], ['priority', 'Priority'], ['status', 'Status'], ['project', 'Project'], ['release', 'Release'], ['assignee', 'Assignee']]

function GroupedTable({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const days = useStore((s) => s.settings.urgentDays)
  const projects = useStore((s) => s.projects)
  const mode = useStore((s) => s.tasksUi.mode)
  const setMode = (m: GroupMode) => useStore.getState().setTasksUi({ mode: m })
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div role="radiogroup" aria-label={t('Group by')} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('Group by')}</span>
        {MODES.map(([k, l]) => (
          <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={cn('h-8 rounded-lg border px-3', mode === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-hover')}>{t(l)}</button>
        ))}
      </div>
      <TaskTable panel onOpen={onOpen} groups={groupTasks(tasks.filter((x) => x.status !== 'done'), mode, today(), days, projects)} />
    </div>
  )
}

function DoneTable({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const done = useMemo(() => groupDone(tasks.filter((x) => x.status === 'done')), [tasks])
  return <TaskTable panel onOpen={onOpen} groups={done} empty={t('No finished tasks yet')} />
}

/** Five ways to look at the same tasks. */
export function TasksPage({ onOpen, onCreate }: { onOpen: (t: Task) => void; onCreate: (priority: 'high' | 'low', urgent: boolean) => void }) {
  const t = useT()
  const view = useStore((s) => s.tasksUi.tab)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 overflow-x-clip">
      <Tabs value={view} onValueChange={(v) => useStore.getState().setTasksUi({ tab: v as TasksUi['tab'] })}>
        <TabsList className="max-sm:w-full max-sm:justify-start max-sm:overflow-x-auto">{TASK_TABS.map((v) => <TabsTrigger key={v} value={v}>{t(v)}</TabsTrigger>)}</TabsList>
      </Tabs>
      {view === 'Matrix' && <Matrix onOpen={onOpen} onCreate={onCreate} />}
      {view === 'Table' && <GroupedTable onOpen={onOpen} />}
      {view === 'Board' && <Board onOpen={onOpen} />}
      {view === 'Dependencies' && <DepGraph onOpen={onOpen} />}
      {view === 'Done' && <DoneTable onOpen={onOpen} />}
    </div>
  )
}
