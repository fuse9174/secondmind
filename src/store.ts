import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { commit, normalizeTask } from '@/lib/tasks'
import { TEMPLATES, type Template } from '@/lib/templates'
import type { LogKind, Status, Task } from '@/lib/types'

export type Filter = { project: string; env: string; tag: string } // '' = all

type S = {
  tasks: Task[]
  settings: { urgentDays: number; staleDays: number }
  templates: Template[]
  filter: Filter
  save: (t: Task) => void
  patch: (id: string, p: Partial<Task>) => void
  setStatus: (id: string, status: Status) => void
  setUrgentDays: (n: number) => void
  setStaleDays: (n: number) => void
  addLog: (id: string, kind: LogKind, text: string) => void
  toggleResolved: (id: string, index: number) => void
  answerQuestion: (id: string, index: number, text: string) => void
  saveTemplate: (t: Template) => void
  removeTemplate: (id: string) => void
  resetTemplates: () => void
  remove: (id: string) => void
  setFilter: (f: Partial<Filter>) => void
  replaceAll: (t: Task[]) => void
  reset: () => void
}

export const useStore = create<S>()(
  persist(
    (set) => ({
      tasks: [],
      settings: { urgentDays: 3, staleDays: 7 },
      templates: TEMPLATES,
      filter: { project: '', env: '', tag: '' },
      save: (t) =>
        set((s) => {
          const prev = s.tasks.find((x) => x.id === t.id) ?? null
          const next = commit(prev, t)
          return { tasks: prev ? s.tasks.map((x) => (x.id === t.id ? next : x)) : [...s.tasks, next] }
        }),
      patch: (id, p) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? commit(x, { ...x, ...p }) : x)) })),
      setStatus: (id, status) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? commit(x, { ...x, status }) : x)) })),
      setUrgentDays: (n) => set((s) => ({ settings: { ...s.settings, urgentDays: Math.min(30, Math.max(1, Math.round(n) || 1)) } })),
      setStaleDays: (n) => set((s) => ({ settings: { ...s.settings, staleDays: Math.min(60, Math.max(1, Math.round(n) || 1)) } })),
      addLog: (id, kind, text) =>
        set((s) => ({ tasks: s.tasks.map((x) => (x.id === id && text.trim() ? { ...x, history: [...x.history, { at: new Date().toISOString(), text: text.trim(), kind, ...(kind === 'question' && { resolved: false }) }] } : x)) })),
      toggleResolved: (id, index) =>
        set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, history: x.history.map((h, i) => (i === index ? { ...h, resolved: !h.resolved, answer: undefined, answeredAt: undefined } : h)) } : x)) })),
      answerQuestion: (id, index, text) =>
        set((s) => ({ tasks: s.tasks.map((x) => (x.id === id && text.trim() ? { ...x, history: x.history.map((h, i) => (i === index ? { ...h, resolved: true, answer: text.trim(), answeredAt: new Date().toISOString() } : h)) } : x)) })),
      saveTemplate: (t) => set((s) => ({ templates: s.templates.some((x) => x.id === t.id) ? s.templates.map((x) => (x.id === t.id ? t : x)) : [...s.templates, t] })),
      removeTemplate: (id) => set((s) => ({ templates: s.templates.filter((x) => x.id !== id) })),
      resetTemplates: () => set({ templates: TEMPLATES }),
      remove: (id) =>
        set((s) => ({
          tasks: s.tasks.filter((x) => x.id !== id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== id) })),
        })),
      setFilter: (f) => set((s) => ({ filter: { ...s.filter, ...f } })),
      replaceAll: (tasks) => set({ tasks }),
      reset: () => {
        set({ tasks: [], settings: { urgentDays: 3, staleDays: 7 }, templates: TEMPLATES, filter: { project: '', env: '', tag: '' } })
        useStore.persist?.clearStorage() // absent when there is no localStorage (tests, private modes)
      },
    }),
    {
      name: 'secondmind-tasks',
      version: 4,
      partialize: (s) => ({ tasks: s.tasks, settings: s.settings, templates: s.templates }),
      migrate: (state) => {
        const s = state as { tasks?: Record<string, unknown>[] }
        const st = (s as { settings?: object }).settings
        return { ...s, templates: (s as { templates?: Template[] }).templates ?? TEMPLATES, settings: { urgentDays: 3, staleDays: 7, ...st }, tasks: (s.tasks ?? []).map(normalizeTask) } as never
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
