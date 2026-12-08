import { useMemo, useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/lib/i18n'
import { groupDone, groupTasks, type GroupMode } from '@/lib/groups'
import { cn } from '@/lib/utils'
import { useStore, useVisible } from '@/store'
import { DepGraph } from './DepGraph'
import { Board, Matrix } from './Lanes'
import { TaskTable } from './TaskTable'
import { today } from './TaskCard'
import type { Task } from '@/lib/types'

const VIEWS = ['Matrix', 'Table', 'Board', 'Dependencies', 'Done'] as const
const MODES: [GroupMode, string][] = [['week', 'Due week'], ['priority', 'Priority'], ['status', 'Status'], ['project', 'Project'], ['release', 'Release'], ['assignee', 'Assignee'], ['type', 'Type']]

function GroupedTable({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const tasks = useVisible()
  const days = useStore((s) => s.settings.urgentDays)
  const projects = useStore((s) => s.projects)
  const [mode, setMode] = useState<GroupMode>('week')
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
  const [view, setView] = useState<(typeof VIEWS)[number]>('Matrix')
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 overflow-x-clip">
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
        <TabsList>{VIEWS.map((v) => <TabsTrigger key={v} value={v}>{t(v)}</TabsTrigger>)}</TabsList>
      </Tabs>
      {view === 'Matrix' && <Matrix onOpen={onOpen} onCreate={onCreate} />}
      {view === 'Table' && <GroupedTable onOpen={onOpen} />}
      {view === 'Board' && <Board onOpen={onOpen} />}
      {view === 'Dependencies' && <DepGraph onOpen={onOpen} />}
      {view === 'Done' && <DoneTable onOpen={onOpen} />}
    </div>
  )
}
