# Tracker kits

Personal task tracker: Eisenhower matrix + backlog, status board, dependency diagram, calendar.
Data lives in your browser (localStorage); use the download/upload icons to back up as JSON.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
```

Stack: Vite, React, TypeScript, Tailwind, shadcn/ui (sources in `src/components/ui`), dnd-kit, React Flow, zustand.

## Templates, time in status, answers, links
- **Templates** are stored in the browser (Settings → Task templates). The four defaults come from `src/lib/templates.ts`; "Restore defaults" brings them back. They are not part of the JSON backup.
- **Time in status** is rebuilt from the status-change lines in a task's history.
- **Questions** in the history can be answered; the answer and how long it took are shown under the question.
- **Links** page lists every link from every task, grouped by app (Jira, Confluence, Figma, Notion, Miro, Slack, Google, Microsoft, API docs, repos).
