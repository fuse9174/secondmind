import type { JiraIssue } from './jira'

type Creds = { site: string; email: string; token: string }
const post = async <T,>(body: object): Promise<T> => {
  let r: Response
  try { r = await fetch('/api/jira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) } catch { throw new Error('No connection') }
  if (r.status === 404) throw new Error('The Jira relay is not deployed on this site (api/jira.js).')
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Jira answered ${r.status}`)
  return j as T
}
export const testJira = (c: Creds) => post<{ name: string }>({ ...c, test: true })
export const fetchJira = (c: Creds, jql: string) => post<{ site: string; issues: JiraIssue[] }>({ ...c, jql })
