import { format } from 'date-fns'
import { useMemo } from 'react'
import { newRelease } from '@/lib/releases'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { commit, pruneCross, urgentOf, type Urgent } from '@/lib/tasks'
import { applyRow, type Row } from '@/lib/jira'
import { DEFAULT_SETTINGS, migrateState, pruneHolidays, type Settings } from '@/lib/migrate'
import { cleanPet, doneCount, xpGain, type PetState } from '@/lib/pet'
import { releaseOf } from '@/lib/projects'
import { TEMPLATES, type Template } from '@/lib/templates'
import { DEFAULT_DISPLAY, DEFAULT_TABLE, DEFAULT_TASKS_UI, type Display, type TableLayout, type SavedView, type TasksUi } from '@/lib/views'
import { DEFAULT_DASH, type Dash } from '@/lib/dashboard'
import { blankContact } from '@/lib/contacts'
import { DOC_TYPES, type ChangeEntry, type ChangeKind, type Contact, type Doc, type DocTypeDef, type LogKind, type ProjectConfig, type ReleaseConfig, type Status, type Task } from '@/lib/types'

export type Filter = { project: string; env: string; tag: string; release: string; assignee: string; q: string } // '' = all / no search
export type Note = { id: string; at: string; text: string; taskId?: string }
export const EMPTY: Filter = { project: '', env: '', tag: '', release: '', assignee: '', q: '' }
const note = (text: string, taskId?: string): Note => ({ id: crypto.randomUUID(), at: new Date().toISOString(), text, taskId })
/** A rest (break, breathing exercise) goes to the changelog and the journal notes; under 5 s is ignored. */
const logRest = (s: { changelog: ChangeEntry[]; notes: Note[] }, kind: 'break' | 'breathe', label: string, seconds: number) => {
  if (seconds < 5) return s
  const m = Math.floor(seconds / 60), r = seconds % 60
  const text = `${label} ${m ? `${m}m ` : ''}${r}s`
  return { changelog: [...s.changelog, entry(kind, text)].slice(-CAP), notes: [...s.notes, note(text)].slice(-100) }
}
const entry = (kind: ChangeKind, text: string, taskId?: string): ChangeEntry => ({ id: crypto.randomUUID(), at: new Date().toISOString(), kind, text, taskId })
const CAP = 5000
/** Keeps the dependency rule (same project only), the notification list and the changelog in one place. */
function done(s: { notes: Note[]; changelog: ChangeEntry[] }, tasks: Task[], notes: Note[]) {
  const pr = pruneCross(tasks)
  const extra = pr.removed ? [note(`Removed ${pr.removed} ${pr.removed === 1 ? 'dependency' : 'dependencies'} on other projects`)] : []
  const all = [...notes, ...extra]
  return { tasks: pr.tasks, notes: [...s.notes, ...all].slice(-100), changelog: [...s.changelog, ...all.map((n) => ({ ...entry(n.taskId ? 'task' : 'data', n.text, n.taskId), at: n.at }))].slice(-CAP) }
}

type Undo = { noteIds: string[]; tasks: Task[]; releases: Record<string, ReleaseConfig>; projects: Record<string, ProjectConfig> }
/** Adds a one-step undo to the result of `done`: the state before the change, tied to the notes the change produced. */
function undoable(s: { tasks: Task[]; releases: Record<string, ReleaseConfig>; projects: Record<string, ProjectConfig>; notes: Note[] }, d: ReturnType<typeof done>) {
  const old = new Set(s.notes.map((n) => n.id))
  return { ...d, undo: { noteIds: d.notes.filter((n) => !old.has(n.id)).map((n) => n.id), tasks: s.tasks, releases: s.releases, projects: s.projects } as Undo }
}

type S = {
  undo: Undo | null // not persisted: undo only lasts while the page is open
  undoLast: () => void
  tasks: Task[]
  settings: Settings
  dash: Dash
  releases: Record<string, ReleaseConfig>
  projects: Record<string, ProjectConfig>
  contacts: Record<string, Contact>
  docs: Record<string, Doc>
  docTypes: DocTypeDef[]
  saveDoc: (url: string, d: Doc) => void
  saveDocTypes: (types: DocTypeDef[]) => void
  removeDoc: (url: string) => void
  changelog: ChangeEntry[]
  templates: Template[]
  display: Display
  table: TableLayout
  setTable: (t: Partial<TableLayout>) => void
  releaseUi: { mode: 'release' | 'env'; pick: string | null }
  setReleaseUi: (u: Partial<{ mode: 'release' | 'env'; pick: string | null }>) => void
  pinnedReleases: string[]
  togglePinRelease: (name: string) => void
  views: SavedView[]
  tasksUi: TasksUi
  journal: Record<string, string>
  setJournal: (day: string, text: string) => void
  setDisplay: (d: Partial<Display>) => void
  setTasksUi: (u: Partial<TasksUi>) => void
  saveView: (name: string) => void
  updateView: (id: string) => void
  renameView: (id: string, name: string) => void
  removeView: (id: string) => void
  applyView: (id: string) => void
  notes: Note[]
  notesSeenAt: string
  filter: Filter
  save: (t: Task) => void
  patch: (id: string, p: Partial<Task>) => void
  setStatus: (id: string, status: Status) => void
  setUrgentDays: (n: number) => void
  setStaleDays: (n: number) => void
  toggleWorkDay: (d: number) => void
  addHoliday: (iso: string) => void
  removeHoliday: (iso: string) => void
  setLang: (l: 'en' | 'th') => void
  setDash: (d: Partial<Dash>) => void
  setMapOpacity: (n: number) => void
  saveRelease: (name: string, c: ReleaseConfig) => void
  closeRelease: (name: string, closed: boolean) => void
  saveProject: (name: string, c: ProjectConfig) => void
  renameProject: (from: string, to: string) => void
  removeProject: (name: string) => void
  saveContact: (name: string, c: Contact) => void
  renameContact: (from: string, to: string) => void
  removeContact: (name: string) => void
  togglePin: (name: string) => void
  setMe: (name: string) => void
  reorderPins: (names: string[]) => void
  patchMany: (ids: string[], p: Partial<Task> | ((t: Task) => Partial<Task>), label: string) => void
  deleteMany: (ids: string[]) => void
  logChange: (kind: ChangeKind, text: string, taskId?: string) => void
  removeChange: (id: string) => void
  clearChangelog: () => void
  logBreak: (seconds: number) => void
  logBreathe: (seconds: number) => void
  setClock: (c: Partial<Settings['clock']>) => void
  setPet: (p: Partial<PetState>) => void
  setSettings: (p: Partial<Settings>) => void
  markNotified: (keys: string[]) => void
  markBackup: () => void
  removeRelease: (name: string) => void
  addLog: (id: string, kind: LogKind, text: string) => void
  toggleResolved: (id: string, index: number) => void
  answerQuestion: (id: string, index: number, text: string) => void
  saveTemplate: (t: Template) => void
  removeTemplate: (id: string) => void
  notify: (text: string, taskId?: string) => void
  markSeen: () => void
  clearNotes: () => void
  remove: (id: string) => void
  setFilter: (f: Partial<Filter>) => void
  replaceAll: (t: Task[], extra?: { releases?: Record<string, ReleaseConfig>; projects?: Record<string, ProjectConfig>; contacts?: Record<string, Contact>; docs?: Record<string, Doc>; docTypes?: DocTypeDef[] }) => void
  importJira: (rows: Row[]) => void
  reset: () => void
}

export const useStore = create<S>()(
  persist(
    (set) => ({
      undo: null,
      undoLast: () => set((s) => (s.undo ? { tasks: s.undo.tasks, releases: s.undo.releases, projects: s.undo.projects, undo: null, notes: [...s.notes, note('Undone')].slice(-100), changelog: [...s.changelog, entry('data', 'Undid the last change')].slice(-CAP) } : s)),
      tasks: [],
      settings: DEFAULT_SETTINGS,
      dash: DEFAULT_DASH,
      releases: {},
      projects: {},
      contacts: {},
      docs: {},
      docTypes: DOC_TYPES,
      saveDocTypes: (docTypes) => set((s) => ({ docTypes, changelog: [...s.changelog, entry('data', 'Doc types updated')].slice(-CAP) })),
      saveDoc: (url, d) => set((s) => ({ docs: { ...s.docs, [url]: d }, changelog: [...s.changelog, entry('data', `Doc ${s.docs[url] ? 'updated' : 'added'}: ${d.title || url}`)].slice(-CAP) })),
      removeDoc: (url) => set((s) => { const { [url]: gone, ...rest } = s.docs; return { docs: rest, changelog: [...s.changelog, entry('data', `Doc removed: ${gone?.title || url}`)].slice(-CAP) } }),
      changelog: [],
      templates: TEMPLATES,
      display: DEFAULT_DISPLAY,
      table: DEFAULT_TABLE,
      setTable: (t) => set((s) => ({ table: { ...s.table, ...t } })),
      releaseUi: { mode: 'release', pick: null },
      setReleaseUi: (u) => set((s) => ({ releaseUi: { ...s.releaseUi, ...u } })),
      pinnedReleases: [],
      togglePinRelease: (name) => set((s) => ({ pinnedReleases: s.pinnedReleases.includes(name) ? s.pinnedReleases.filter((x) => x !== name) : [...s.pinnedReleases, name] })),
      views: [],
      tasksUi: DEFAULT_TASKS_UI,
      journal: {},
      setJournal: (day, text) => set((s) => { const { [day]: _, ...rest } = s.journal; return { journal: text.trim() ? { ...rest, [day]: text } : rest } }),
      setDisplay: (d) => set((s) => ({ display: { ...s.display, ...d } })),
      setTasksUi: (u) => set((s) => ({ tasksUi: { ...s.tasksUi, ...u } })),
      saveView: (name) => set((s) => { const id = crypto.randomUUID(); return { views: [...s.views, { id, name: name.trim(), tab: s.tasksUi.tab, mode: s.tasksUi.mode, filter: { ...s.filter, q: '' }, display: s.display, table: s.table }], tasksUi: { ...s.tasksUi, view: id } } }),
      updateView: (id) => set((s) => ({ views: s.views.map((v) => (v.id === id ? { ...v, tab: s.tasksUi.tab, mode: s.tasksUi.mode, filter: { ...s.filter, q: '' }, display: s.display, table: s.table } : v)) })),
      renameView: (id, name) => set((s) => ({ views: s.views.map((v) => (v.id === id && name.trim() ? { ...v, name: name.trim() } : v)) })),
      removeView: (id) => set((s) => ({ views: s.views.filter((v) => v.id !== id) })),
      applyView: (id) => set((s) => { const v = s.views.find((x) => x.id === id); return v ? { filter: { ...v.filter }, tasksUi: { tab: v.tab, mode: v.mode, view: id }, display: { ...v.display }, table: { ...v.table, order: [...v.table.order], widths: { ...v.table.widths } } } : {} }),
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
      toggleWorkDay: (d) => set((s) => {
        const on = s.settings.workDays.includes(d), next = on ? s.settings.workDays.filter((x) => x !== d) : [...s.settings.workDays, d].sort()
        return next.length ? { settings: { ...s.settings, workDays: next } } : s // at least one work day stays
      }),
      addHoliday: (iso) => set((s) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= format(new Date(), 'yyyy-MM-dd') && !s.settings.holidays.includes(iso) ? { settings: { ...s.settings, holidays: [...s.settings.holidays, iso].sort() } } : s)),
      removeHoliday: (iso) => set((s) => ({ settings: { ...s.settings, holidays: s.settings.holidays.filter((h) => h !== iso) } })),
      setStaleDays: (n) => set((s) => ({ settings: { ...s.settings, staleDays: Math.min(60, Math.max(1, Math.round(n) || 1)) } })),
      setLang: (lang) => set((s) => ({ settings: { ...s.settings, lang } })),
      setMapOpacity: (n) => set((s) => ({ settings: { ...s.settings, mapOpacity: Math.min(1, Math.max(0.3, Number(n) || 0.8)) } })),
      saveRelease: (name, c) => set((s) => ({ releases: { ...s.releases, [name]: c } })),
      closeRelease: (name, closed) => set((s) => {
        const c = s.releases[name] ?? newRelease() // a release that only exists through its projects has no settings yet
        return { releases: { ...s.releases, [name]: { ...c, closedAt: closed ? format(new Date(), 'yyyy-MM-dd') : '' } }, changelog: [...s.changelog, entry('release', `Release ${name} ${closed ? 'closed' : 'reopened'}`)].slice(-CAP) }
      }),
      saveProject: (name, c) => set((s) => ({ projects: { ...s.projects, [name]: c }, changelog: [...s.changelog, entry('project', `Project ${name}: ${s.projects[name] ? 'updated' : 'created'}`)].slice(-CAP) })),
      renameProject: (from, to) =>
        set((s) => {
          const { [from]: cfg, ...rest } = s.projects
          return { projects: cfg ? { ...rest, [to]: cfg } : rest, tasks: s.tasks.map((t) => (t.project === from ? { ...t, project: to } : t)), changelog: [...s.changelog, entry('project', `Project renamed: ${from} → ${to}`)].slice(-CAP) }
        }),
      removeProject: (name) => set((s) => { const { [name]: _, ...rest } = s.projects; return { projects: rest, changelog: [...s.changelog, entry('project', `Project ${name}: settings removed`)].slice(-CAP) } }),
      saveContact: (name, c) => set((s) => ({ contacts: { ...s.contacts, [name]: c }, changelog: [...s.changelog, entry('contact', `Contact ${name}: ${s.contacts[name] ? 'updated' : 'created'}`)].slice(-CAP) })),
      renameContact: (from, to) =>
        set((s) => {
          const { [from]: cfg, ...rest } = s.contacts
          const swap = (v: string) => (v.trim() === from ? to : v)
          return { contacts: cfg ? { ...rest, [to]: cfg } : rest, tasks: s.tasks.map((t) => ({ ...t, assignee: swap(t.assignee), stakeholder: swap(t.stakeholder), approver: swap(t.approver) })), changelog: [...s.changelog, entry('contact', `Contact renamed: ${from} → ${to}`)].slice(-CAP) }
        }),
      removeContact: (name) => set((s) => { const { [name]: _, ...rest } = s.contacts; return { contacts: rest, changelog: [...s.changelog, entry('contact', `Contact ${name}: details removed`)].slice(-CAP) } }),
      togglePin: (name) => set((s) => {
        const { pin, ...c } = s.contacts[name] ?? blankContact()
        const next = pin === undefined ? { ...c, pin: Math.max(-1, ...Object.values(s.contacts).map((x) => x.pin ?? -1)) + 1 } : c
        return { contacts: { ...s.contacts, [name]: next }, changelog: [...s.changelog, entry('contact', `Contact ${name}: ${pin === undefined ? 'pinned' : 'unpinned'}`)].slice(-CAP) }
      }),
      setMe: (name) => set((s) => ({
        contacts: Object.fromEntries([...Object.entries(s.contacts).map(([n, { me: _, ...c }]) => [n, c] as const), ...(name ? [[name, { ...(s.contacts[name] ?? blankContact()), me: true }] as const] : [])]),
        changelog: [...s.changelog, entry('contact', name ? `Contact ${name}: set as me` : 'Contact: me cleared')].slice(-CAP),
      })),
      reorderPins: (names) => set((s) => ({ contacts: Object.fromEntries(Object.entries(s.contacts).map(([n, c]) => [n, names.includes(n) ? { ...c, pin: names.indexOf(n) } : c])) })),
      patchMany: (ids, p, label) =>
        set((s) => {
          const set = new Set(ids)
          const next = s.tasks.map((t) => (set.has(t.id) ? commit(t, { ...t, ...(typeof p === 'function' ? p(t) : p) }) : t))
          return undoable(s, done(s, next, [note(`${ids.length} ${ids.length === 1 ? 'task' : 'tasks'}: ${label}`)]))
        }),
      deleteMany: (ids) =>
        set((s) => {
          const set = new Set(ids)
          return undoable(s, done(s, s.tasks.filter((t) => !set.has(t.id)).map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => !set.has(d)) })), [note(`Deleted ${ids.length} ${ids.length === 1 ? 'task' : 'tasks'}`)]))
        }),
      logChange: (kind, text, taskId) => set((s) => ({ changelog: [...s.changelog, entry(kind, text, taskId)].slice(-CAP) })),
      removeChange: (id) => set((s) => ({ changelog: s.changelog.filter((e) => e.id !== id) })),
      clearChangelog: () => set({ changelog: [] }),
      logBreak: (seconds) => set((s) => logRest(s, 'break', 'Break', seconds)),
      logBreathe: (seconds) => set((s) => logRest(s, 'breathe', 'Breathing', seconds)),
      setClock: (c) => set((s) => ({ settings: { ...s.settings, clock: { ...s.settings.clock, ...c } } })),
      setPet: (p) => set((s) => ({ settings: { ...s.settings, pet: { ...s.settings.pet, ...p } } })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      markNotified: (keys) => set((s) => ({ settings: { ...s.settings, notified: [...s.settings.notified, ...keys].slice(-500) } })),
      markBackup: () => set((s) => ({ settings: { ...s.settings, lastBackup: new Date().toISOString() } })),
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
      notify: (text, taskId) => set((s) => ({ notes: [...s.notes, note(text, taskId)].slice(-100) })),
      markSeen: () => set({ notesSeenAt: new Date().toISOString() }),
      clearNotes: () => set({ notes: [], notesSeenAt: new Date().toISOString() }),
      remove: (id) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id)
          return undoable(s, done(s, s.tasks.filter((x) => x.id !== id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== id) })), t ? [note(`Deleted ${t.title}`)] : []))
        }),
      setFilter: (f) => set((s) => ({ filter: { ...s.filter, ...f } })),
      importJira: (rows) => set((s) => {
        if (!rows.length) return s
        let next = s.tasks
        for (const r of rows) {
          const t = applyRow(r)
          next = r.existing ? next.map((x) => (x.id === t.id ? commit(x, t) : x)) : [...next, commit(null, t)]
        }
        const added = rows.filter((r) => !r.existing).length
        return undoable(s, done(s, next, [note(`Imported from Jira: ${added} new, ${rows.length - added} updated`)]))
      }),
      replaceAll: (tasks, extra) => set((s) => { const d = undoable(s, done(s, tasks, [note(`Imported ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`)])); return { ...d, ...(extra?.releases && { releases: extra.releases }), ...(extra?.projects && { projects: extra.projects }), ...(extra?.contacts && { contacts: extra.contacts }), ...(extra?.docs && { docs: extra.docs }), ...(extra?.docTypes && { docTypes: extra.docTypes }) } }),
      reset: () => {
        set({ tasks: [], settings: DEFAULT_SETTINGS, dash: DEFAULT_DASH, releases: {}, projects: {}, contacts: {}, docs: {}, docTypes: DOC_TYPES, changelog: [], templates: TEMPLATES, display: DEFAULT_DISPLAY, table: DEFAULT_TABLE, pinnedReleases: [], releaseUi: { mode: 'release', pick: null }, views: [], tasksUi: DEFAULT_TASKS_UI, journal: {}, notes: [], notesSeenAt: '', filter: EMPTY })
        useStore.persist?.clearStorage() // absent when there is no localStorage (tests, private modes)
      },
    }),
    {
      name: 'secondmind-tasks',
      version: 15,
      partialize: (s) => ({ tasks: s.tasks, settings: s.settings, dash: s.dash, releases: s.releases, projects: s.projects, contacts: s.contacts, docs: s.docs, docTypes: s.docTypes, changelog: s.changelog, templates: s.templates, display: s.display, table: s.table, pinnedReleases: s.pinnedReleases, views: s.views, tasksUi: s.tasksUi, journal: s.journal, notes: s.notes, notesSeenAt: s.notesSeenAt }),
      migrate: (state) => migrateState(state) as never,
      // every load and cross-tab sync (migrate only runs on a version change): old holidays go, and a missing calendar falls back to the defaults
      merge: (persisted, current) => {
        const m = { ...current, ...(persisted as object) } as typeof current
        return { ...m, settings: { ...DEFAULT_SETTINGS, ...m.settings, holidays: pruneHolidays(m.settings.holidays ?? []), pet: cleanPet(m.settings.pet) } }
      },
    },
  ),
)

export const matches = (t: Task, f: Filter, projects: Record<string, ProjectConfig> = {}) =>
  (!f.project || t.project === f.project) && (!f.env || t.env === f.env) && (!f.tag || t.tags.includes(f.tag)) && (!f.release || releaseOf(t, projects) === f.release) && (!f.assignee || t.assignee === f.assignee) &&
  (!f.q.trim() || [t.title, t.notes, t.project, t.env, releaseOf(t, projects), t.stakeholder, t.approver, t.assignee, ...t.tags, ...t.links].join('\n').toLowerCase().includes(f.q.trim().toLowerCase()))

/** The urgent window with the work calendar: a stable object, new only when days, work days or holidays change. */
export const useUrgent = (): Urgent => {
  const days = useStore((s) => s.settings.urgentDays), work = useStore((s) => s.settings.workDays), holidays = useStore((s) => s.settings.holidays)
  return useMemo(() => urgentOf({ urgentDays: days, workDays: work, holidays }), [days, work, holidays])
}

export const useVisible = () => {
  const tasks = useStore((s) => s.tasks)
  const filter = useStore((s) => s.filter)
  const projects = useStore((s) => s.projects)
  return tasks.filter((t) => matches(t, filter, projects))
}

// The pet grows with finished tasks. A change that also replaces the pet is a load or a sync from another tab, not a new completion.
useStore.subscribe((s, prev) => {
  const pet = s.settings.pet
  if (!pet.on || pet !== prev.settings.pet || s.tasks === prev.tasks) return
  const gain = xpGain(doneCount(prev.tasks), doneCount(s.tasks))
  if (gain) s.setPet({ xp: pet.xp + gain })
})

if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __store: typeof useStore }).__store = useStore // for browser tests

// Another tab of this browser changed the data: take it over, so an idle tab never overwrites newer edits.
if (typeof window !== 'undefined') addEventListener('storage', (e) => { if (e.key === 'secondmind-tasks') useStore.persist.rehydrate() })
