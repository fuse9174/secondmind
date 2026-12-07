import type { Priority } from './types'

export type Template = { id: string; label: string; title: string; notes: string; checklist: string[]; tags: string[]; priority: Priority }

export const GWT = ['Given ', 'When ', 'Then ']

export const TEMPLATES: Template[] = [
  {
    id: 'analysis', label: 'Feature analysis', title: 'Analyse: ', priority: 'high', tags: ['analysis'],
    notes: 'Goal:\nStakeholders:\nIn scope:\nOut of scope:\nOpen questions:',
    checklist: ['Confirm goal with the requester', 'List affected systems and interfaces', 'Write acceptance criteria', 'Review with the approver'],
  },
  {
    id: 'uat', label: 'UAT support', title: 'UAT: ', priority: 'high', tags: ['uat'],
    notes: 'Release:\nTest environment:\nTesters:\nKnown issues:',
    checklist: ['Prepare test data', 'Share test cases with testers', 'Log defects and triage daily', 'Collect sign-off'],
  },
  {
    id: 'incident', label: 'Incident review', title: 'Incident review: ', priority: 'high', tags: ['incident'],
    notes: 'Impact:\nTimeline:\nRoot cause:\nFollow-ups:',
    checklist: ['Build the timeline', 'Find the root cause', 'Agree follow-up actions with owners', 'Publish the review'],
  },
  {
    id: 'followup', label: 'Meeting follow-up', title: 'Follow up: ', priority: 'low', tags: ['meeting'],
    notes: 'Meeting:\nDecisions:\nActions:',
    checklist: ['Send the notes', 'Confirm action owners'],
  },
]
