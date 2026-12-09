// Vercel serverless relay: Jira Cloud blocks API-token calls from browsers (no CORS), so the app posts here.
// Stateless: the credentials come in the request body, are used once and never stored or logged.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { site, email, token, jql, test } = req.body ?? {}
  if (typeof site !== 'string' || !/^[a-z0-9-]+\.atlassian\.net$/i.test(site)) return res.status(400).json({ error: 'Site must look like yourco.atlassian.net' })
  if (typeof email !== 'string' || typeof token !== 'string' || !email || !token) return res.status(400).json({ error: 'Email and API token are required' })
  if (!test && (typeof jql !== 'string' || !jql.trim() || jql.length > 1000)) return res.status(400).json({ error: 'JQL is required (max 1000 characters)' })
  const url = test
    ? `https://${site}/rest/api/3/myself`
    : `https://${site}/rest/api/3/search/jql?${new URLSearchParams({ jql, maxResults: '100', fields: 'summary,status,priority,assignee,duedate,labels,project,description,timetracking,reporter,components,fixVersions,issuetype' })}`
  try {
    const r = await fetch(url, { headers: { Authorization: 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64'), Accept: 'application/json' } })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) return res.status(r.status).json({ error: (body.errorMessages ?? []).join(' ') || body.message || `Jira answered ${r.status}` })
    return res.status(200).json(test ? { name: body.displayName ?? email } : { site, issues: body.issues ?? [] })
  } catch {
    return res.status(502).json({ error: 'Could not reach Jira' })
  }
}
