/** The JSON backup: tasks, releases, projects, contacts and docs. The changelog stays in the browser and is exported on its own. */
export const backupJson = (s: { tasks: unknown; releases: unknown; projects: unknown; contacts?: unknown; docs?: unknown }) => JSON.stringify({ tasks: s.tasks, releases: s.releases, projects: s.projects, contacts: s.contacts ?? {}, docs: s.docs ?? {} }, null, 2)
