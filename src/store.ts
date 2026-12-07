import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { commit, normalizeTask, pruneCross } from '@/lib/tasks'
import { TEMPLATES, type Template } from '@/lib/templates'
import { DEFAULT_DASH, normalizeDash, type Dash } from '@/lib/dashboard'
import type { LogKind, ReleaseConfig, Status, Task } from '@/lib/types'

export type Filter = { project: string; env: string; tag: string; release: string; q: string } // '' = all / no search
export type Note = { id: string; at: string; text: string; taskId?: string }
const EMPTY: Filter = { project: '', env: '', tag: '', release: '', q: '' }
const note = (text: string, taskId?: string): Note => ({ id: crypto.randomUUID(), at: new Date().toISOString(), text, taskId })
/** Keeps the dependency rule (same project only) and the notification list in one place. */
function done(s: { notes: Note[] }, tasks: Task[], notes: Note[]) {
  const pr = pruneCross(tasks)
  const extra = pr.removed ? [note(`Removed ${pr.removed} ${pr.removed === 1 ? 'dependency' : 'dependencies'} on other projects`)] : []
  return { tasks: pr.tasks, notes: [...s.notes, ...notes, ...extra].slice(-100) }
}

type S = {
  tasks: Task[]
  settings: { urgentDays: number; staleDays: number; lang: 'en' | 'th'; mapOpacity: number }
  dash: Dash
  releases: Record<string, ReleaseConfig>
  templates: Template[]
  notes: Note[]
  notesSeenAt: string
  filter: Filter
  save: (t: Task) => void
  patch: (id: string, p: Partial<Task>) => void
  setStatus: (id: string, status: Status) => void
  setUrgentDays: (n: number) => void
  setStaleDays: (n: number) => void
  setLang: (l: 'en' | 'th') => void
  setDash: (d: Partial<Dash>) => void
  setMapOpacity: (n: number) => void
  saveRelease: (name: string, c: ReleaseConfig) => void
  removeRelease: (name: string) => void
  addLog: (id: string, kind: LogKind, text: string) => void
  toggleResolved: (id: string, index: number) => void
  answerQuestion: (id: string, index: number, text: string) => void
  saveTemplate: (t: Template) => void
  removeTemplate: (id: string) => void
  resetTemplates: () => void
  notify: (text: string, taskId?: string) => void
  markSeen: () => void
  clearNotes: () => void
  remove: (id: string) => void
  setFilter: (f: Partial<Filter>) => void
  replaceAll: (t: Task[], releases?: Record<string, ReleaseConfig>) => void
  reset: () => void
}

export const useStore = create<S>()(
  persist(
    (set) => ({
      tasks: [],
      settings: { urgentDays: 3, staleDays: 7, lang: 'en', mapOpacity: 0.8 },
      dash: DEFAULT_DASH,
      releases: {},
      templates: TEMPLATES,
      notes: [],
      notesSeenAt: '',
      filter: EMPTY,
      save: (t) =>
        set((s) => {
          const prev = s.tasks.find((x) => x.id === t.id) ?? null
          const next = commit(prev, t)
          const lines = prev ? next.history.slice(prev.history.length).map((h) => h.text) : []
          const text = !prev ? `Created ${next.title}` : lines.length ? `${next.title}: ${lines.join('; ')}` : `Updated ${next.title}`
          return done(s, prev ? s.tasks.map((x) => (x.id === t.id ? next : x)) : [...s.tasks, next], [note(text, next.id)])
        }),
      patch: (id, p) =>
        set((s) => {
          const prev = s.tasks.find((x) => x.id === id)
          if (!prev) return s
          const next = commit(prev, { ...prev, ...p })
          const lines = next.history.slice(prev.history.length).map((h) => h.text)
          return done(s, s.tasks.map((x) => (x.id === id ? next : x)), [note(lines.length ? `${next.title}: ${lines.join('; ')}` : `Updated ${next.title}`, id)])
        }),
      setStatus: (id, status) =>
        set((s) => {
          const prev = s.tasks.find((x) => x.id === id)
          if (!prev || prev.status === status) return s
          const next = commit(prev, { ...prev, status })
          return done(s, s.tasks.map((x) => (x.id === id ? next : x)), [note(`${next.title}: ${next.history.slice(prev.history.length).map((h) => h.text).join('; ')}`, id)])
        }),
      setUrgentDays: (n) => set((s) => ({ settings: { ...s.settings, urgentDays: Math.min(30, Math.max(1, Math.round(n) || 1)) } })),
      setStaleDays: (n) => set((s) => ({ settings: { ...s.settings, staleDays: Math.min(60, Math.max(1, Math.round(n) || 1)) } })),
      setLang: (lang) => set((s) => ({ settings: { ...s.settings, lang } })),
      setMapOpacity: (n) => set((s) => ({ settings: { ...s.settings, mapOpacity: Math.min(1, Math.max(0.3, Number(n) || 0.8)) } })),
      saveRelease: (name, c) => set((s) => ({ releases: { ...s.releases, [name]: c } })),
      removeRelease: (name) => set((s) => { const { [name]: _, ...rest } = s.releases; return { releases: rest } }),
      setDash: (d) => set((s) => ({ dash: { ...s.dash, ...d } })),
      addLog: (id, kind, text) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id)
          if (!t || !text.trim()) return s
          const entry = { at: new Date().toISOString(), text: text.trim(), kind, ...(kind === 'question' && { resolved: false }) }
          return done(s, s.tasks.map((x) => (x.id === id ? { ...x, history: [...x.history, entry] } : x)), [note(`${t.title}: added a ${kind}`, id)])
        }),
      toggleResolved: (id, index) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id)
          if (!t) return s
          return done(s, s.tasks.map((x) => (x.id === id ? { ...x, history: x.history.map((h, i) => (i === index ? { ...h, resolved: !h.resolved, answer: undefined, answeredAt: undefined } : h)) } : x)), [note(`${t.title}: question ${t.history[index]?.resolved ? 'reopened' : 'resolved'}`, id)])
        }),
      answerQuestion: (id, index, text) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id)
          if (!t || !text.trim()) return s
          return done(s, s.tasks.map((x) => (x.id === id ? { ...x, history: x.history.map((h, i) => (i === index ? { ...h, resolved: true, answer: text.trim(), answeredAt: new Date().toISOString() } : h)) } : x)), [note(`${t.title}: question answered`, id)])
        }),
      saveTemplate: (t) => set((s) => ({ templates: s.templates.some((x) => x.id === t.id) ? s.templates.map((x) => (x.id === t.id ? t : x)) : [...s.templates, t] })),
      removeTemplate: (id) => set((s) => ({ templates: s.templates.filter((x) => x.id !== id) })),
      resetTemplates: () => set({ templates: TEMPLATES }),
      notify: (text, taskId) => set((s) => ({ notes: [...s.notes, note(text, taskId)].slice(-100) })),
      markSeen: () => set({ notesSeenAt: new Date().toISOString() }),
      clearNotes: () => set({ notes: [], notesSeenAt: new Date().toISOString() }),
      remove: (id) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id)
          return done(s, s.tasks.filter((x) => x.id !== id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== id) })), t ? [note(`Deleted ${t.title}`)] : [])
        }),
      setFilter: (f) => set((s) => ({ filter: { ...s.filter, ...f } })),
      replaceAll: (tasks, releases) => set((s) => ({ ...done(s, tasks, [note(`Imported ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`)]), ...(releases && { releases }) })),
      reset: () => {
        set({ tasks: [], settings: { urgentDays: 3, staleDays: 7, lang: 'en', mapOpacity: 0.8 }, dash: DEFAULT_DASH, releases: {}, templates: TEMPLATES, notes: [], notesSeenAt: '', filter: EMPTY })
        useStore.persist?.clearStorage() // absent when there is no localStorage (tests, private modes)
      },
    }),
    {
      name: 'secondmind-tasks',
      version: 7,
      partialize: (s) => ({ tasks: s.tasks, settings: s.settings, dash: s.dash, releases: s.releases, templates: s.templates, notes: s.notes, notesSeenAt: s.notesSeenAt }),
      migrate: (state) => {
        const s = state as { tasks?: Record<string, unknown>[] }
        const st = (s as { settings?: object }).settings
        return { ...s, notes: (s as { notes?: Note[] }).notes ?? [], notesSeenAt: (s as { notesSeenAt?: string }).notesSeenAt ?? '', templates: (s as { templates?: Template[] }).templates ?? TEMPLATES, settings: { urgentDays: 3, staleDays: 7, lang: 'en', mapOpacity: 0.8, ...st }, releases: (s as { releases?: object }).releases ?? {}, dash: normalizeDash((s as { dash?: unknown }).dash), tasks: (s.tasks ?? []).map(normalizeTask) } as never
      },
    },
  ),
)

export const matches = (t: Task, f: Filter) =>
  (!f.project || t.project === f.project) && (!f.env || t.env === f.env) && (!f.tag || t.tags.includes(f.tag)) && (!f.release || t.release === f.release) &&
  (!f.q.trim() || [t.title, t.notes, t.project, t.env, t.release, t.stakeholder, t.approver, ...t.tags, ...t.links].join('\n').toLowerCase().includes(f.q.trim().toLowerCase()))

export const useVisible = () => {
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  return tasks.filter((t) => matches(t, filter))
}
