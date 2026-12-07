/** The JSON backup: tasks, releases, projects and contacts. The changelog stays in the browser and is exported on its own. */
export const backupJson = (s: { tasks: unknown; releases: unknown; projects: unknown; contacts?: unknown }) => JSON.stringify({ tasks: s.tasks, releases: s.releases, projects: s.projects, contacts: s.contacts ?? {} }, null, 2)
