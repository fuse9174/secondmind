import type { Priority } from './types'

export type Template = { id: string; label: string; title: string; notes: string; checklist: string[]; tags: string[]; priority: Priority }

export const GWT = ['Given ', 'When ', 'Then ']

/** No presets: templates are the ones you create. */
export const TEMPLATES: Template[] = []
