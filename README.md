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

## Search, notifications, reports
- **Search** (press `/`) and **Filter** (project, environment, tag) apply to every task page.
- **Notifications**: every task change shows a toast bottom-right for 5 s and is kept in the bell's history (last 100, with a link to the card).
- **Reports & backup** menu: daily summary, weekly status, project report (with Depends on / Blocks), yearly report, JSON backup and restore.
- **Ctrl/Cmd+Shift+Y** copies yesterday's summary ("Start working on X", "Finish Y") to the clipboard.
- Dependencies can only point at tasks of the same project; anything else is removed on save or import.
- Units are metric (temperature in °C).

## Overview, diagram, tools
- **Overview**: four headline numbers, created vs done per week (8 weeks, from each task's created and finished dates), open work by quadrant, next 7 days, breakdown by project, environment or tag, then the calendar.
- **Dependencies** opens at 100% zoom on the linked tasks; **Fit** shows everything. **Export SVG** saves the graph as currently shown (filters apply) as `dependencies.svg`.
- Light/dark switch sits next to the date.
- **Tools** (searchable list, two panes per tool): Format, Compare, Text tools, Convert (JSON, YAML, XML, CSV), JSON path, JSON to types, Encode and decode, Hash, URL parser, UUID and ULID, Test data, Regex tester, cURL to fetch, Timestamp, Cron, HTTP status codes. Everything runs in the browser.
