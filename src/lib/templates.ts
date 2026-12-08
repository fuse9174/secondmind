import type { Priority, TaskType } from './types'

export type Template = {
  id: string; label: string; title: string; notes: string; checklist: string[]; tags: string[]; priority: Priority
  type: TaskType; estimate: number | null; assignee: string; stakeholder: string; approver: string; env: string; urgent: boolean | null
}

/** Fills the fields a template saved before v43 does not have. No project or dates: those belong to the task. */
export const tpl = (t: Partial<Template> & Pick<Template, 'id'>): Template => ({
  label: '', title: '', notes: '', checklist: [], tags: [], priority: '', type: '', estimate: null, assignee: '', stakeholder: '', approver: '', env: '', urgent: null, ...t,
})

export const GWT = ['Given ', 'When ', 'Then ']

/** No presets: templates are the ones you create. */
export const TEMPLATES: Template[] = []
