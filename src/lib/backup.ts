/** The JSON backup: tasks, releases and projects. The changelog stays in the browser and is exported on its own. */
export const backupJson = (s: { tasks: unknown; releases: unknown; projects: unknown }) => JSON.stringify({ tasks: s.tasks, releases: s.releases, projects: s.projects }, null, 2)
