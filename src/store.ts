import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { applyStatus, normalizeTask } from '@/lib/tasks'
import type { Status, Task } from '@/lib/types'

export type Filter = { project: string; env: string; tag: string } // '' = all

type S = {
  tasks: Task[]
  settings: { urgentDays: number }
  filter: Filter
  save: (t: Task) => void
  patch: (id: string, p: Partial<Task>) => void
  setStatus: (id: string, status: Status) => void
  setUrgentDays: (n: number) => void
  remove: (id: string) => void
  setFilter: (f: Partial<Filter>) => void
  replaceAll: (t: Task[]) => void
}

export const useStore = create<S>()(
  persist(
    (set) => ({
      tasks: [],
      settings: { urgentDays: 3 },
      filter: { project: '', env: '', tag: '' },
      save: (t) =>
        set((s) => ({ tasks: s.tasks.some((x) => x.id === t.id) ? s.tasks.map((x) => (x.id === t.id ? t : x)) : [...s.tasks, t] })),
      patch: (id, p) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      setStatus: (id, status) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? applyStatus(x, status) : x)) })),
      setUrgentDays: (n) => set({ settings: { urgentDays: Math.min(30, Math.max(1, Math.round(n) || 1)) } }),
      remove: (id) =>
        set((s) => ({
          tasks: s.tasks.filter((x) => x.id !== id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== id) })),
        })),
      setFilter: (f) => set((s) => ({ filter: { ...s.filter, ...f } })),
      replaceAll: (tasks) => set({ tasks }),
    }),
    {
      name: 'secondmind-tasks',
      version: 1,
      partialize: (s) => ({ tasks: s.tasks, settings: s.settings }),
      migrate: (state) => {
        const s = state as { tasks?: Record<string, unknown>[] }
        return { ...s, tasks: (s.tasks ?? []).map(normalizeTask) } as never
      },
    },
  ),
)

export const matches = (t: Task, f: Filter) =>
  (!f.project || t.project === f.project) && (!f.env || t.env === f.env) && (!f.tag || t.tags.includes(f.tag))

export const useVisible = () => {
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  return tasks.filter((t) => matches(t, filter))
}
