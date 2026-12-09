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
- **Templates** are stored in the browser (Settings → Task templates). None are preset: they prefill a new task (title start, priority, tags, notes, criteria). They are not part of the JSON backup.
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
- **Overview** starts with the calendar and upcoming list, then a dashboard you can change: **Customize** lets you drag widgets, pick a width (1/4 to full), remove them and add them back; **Reset layout** restores the default. The layout is saved in the browser.
- Every dashboard number, bar and row is a button that opens the list of tasks behind it (search and filters apply); hovering shows one line of help. The chart can show Created, Done, Open and Overdue lines over 4, 8, 12 or 26 weeks.
- **Search** shows a list of matches while you type and changes nothing until you pick one (Enter opens it) or choose "Show all N matches", which applies it to every page and shows a chip.
- **Priority matrix**: 2 x 2 with action labels, **+** to add a task straight into a quadrant, **Focus** to enlarge one, a Matrix | List switch, and a tray for unsorted tasks. Drag cards between quadrants.
- **Dependencies** opens at 100% zoom on the linked tasks; **Fit** shows everything. Toggles: **Critical path** (longest chain of open tasks, counted in tasks because tasks have no estimates), **Ready** (open tasks whose dependencies are done), **Impact**, direction, **Show finished**. Edges turn red when a task is due before what it waits for. "Blocking the most work" lists the top blockers. Drag from a card edge to another card to add a dependency (same project, no loops); click an arrow to remove it. **Export SVG** saves the graph as currently shown (filters apply) as `dependencies.svg`.
- Minimap on the Dependencies page is 80% opaque and floats; change it in Settings → Minimap opacity.
- **Timeline** group titles stay pinned under the date bar while you scroll that group; click a title (or Collapse all / Expand all) to hide or show its tasks.
- **Release** belongs to a project (Projects → Configure → Release), so a task's release is task → project → release (shown read-only on the card, filterable, searchable). **Releases** page → By release: pick a release, **Configure** its deployment date and periods (code freeze, UAT, anything you name; "Suggest dates" fills them from the deployment date). Each release shows days to deploy, the current period, a schedule strip, warnings (past due, blocked, depends on work outside the release, not in progress after UAT starts, due after deployment, waiting too long, no environment), progress by environment, sign-offs, a rollback plan, a Go / No-go switch (Go over blocking warnings asks to confirm) and release notes you can copy, made from the finished tasks. By environment keeps the earlier per-environment view. Release settings are stored in the browser and included in the JSON backup (older task-list backups still import).
- Light/dark switch sits next to the date.
- **Tools** (searchable list, two panes per tool): Format, Compare, Text tools, Convert (JSON, YAML, XML, CSV), JSON path, JSON to types, Encode and decode, Hash, URL parser, UUID and ULID, Test data, Regex tester, cURL to fetch, Timestamp, Cron, HTTP status codes. Everything runs in the browser.

## Language
Settings → Language: English (default) or ไทย. Thai covers the interface (navigation, dashboard, matrix, board, timeline, dependencies, links, releases, reports menu, settings). Not translated: the Tools page, your task text, history and notification lines written when a change happens, the copied daily summary, report dialogs, task forms, and dates (English month names, Gregorian years). Missing Thai text falls back to English.

## v15: table, projects, changelog, clock, quick add
- **Tasks → Table** groups tasks by due week (Overdue, Mon–Sun weeks, No due date). Click a row for a side panel; select rows (checkbox, Shift-click range, group checkbox) for bulk status, priority, due date, project, tag or delete. **List** uses the same table grouped by quadrant.
- **Projects**: configure colour, status and release. Cards of a project take its colour. A project works like a Jira epic: it summarises its tasks (progress = done ÷ all, first and last task date). Tabs: Overview, Tasks, Links (all links of the project's cards), Timeline.
- **Changelog**: every change and break, grouped by day. Remove one entry, clear all, or export `changelog.md`.
- **Clock**: floating, draggable, minimisable; click the date/temperature in the header to show or hide it. **Break** opens a full-screen timer; Esc or the cross saves the break to the changelog.
- **Quick add** (press `C`, Ctrl/Cmd+Enter adds): one task per line: `#tag @Project_name !` `!low` `!!` (high+urgent) `due fri|next mon|in 3d|2026-12-31` `env:dev` `status:progress` `ask:Ann` `ok:Bob` `link:https://…`. A live preview shows what was understood.
- **Backup** JSON is `{ tasks, releases, projects }`; the changelog stays in the browser and is exported from its own page as `.md` or `.csv`. Old task lists and v14/v15 files still import (a changelog inside them is ignored). **All data lives only in this browser**: a footer reminds you to export regularly.

- v16: dates are shown as `yyyy/MM/dd` (stored as ISO, so old backups still import); date pickers have month and year dropdowns; a release can be **closed** (Released badge, read-only) and reopened; Changelog sits under Settings in the sidebar.

## v17: always-on tab
- Error screen with **Download backup** instead of a blank page; the tab title shows `(n)` overdue + due today; the page refreshes itself at midnight and when the tab wakes; tabs of the same browser stay in sync; the browser is asked to keep the storage.
- **Settings**: Desktop reminders (due today, newly overdue, newly waiting too long, a daily plan; only while the tab is open) and Auto-backup to a file (Chromium only; the browser may ask to re-allow access after a restart).
- **Undo** on the toast after deleting tasks, bulk changes and Restore.

## v18

- Tasks page has four views: Matrix, Table, Board, Dependencies. The Table groups by due week, priority, status or project (radio buttons) and keeps the side panel.
- The bulk action bar floats at the bottom of the screen while rows are selected.
- Sidebar: Overview, Tasks, Timeline, Projects, Releases, Links, Tools. Settings, Changelog, Version history and Reports are popups at the bottom.
- Version notes live in `src/lib/versions.ts`; add a line per release.

## v19

- Tasks page views hide done tasks (Board keeps its Done lane; Dependencies keeps done tasks only when linked).
- Table can group by release.

## v20

- Tasks page has a Done view (finished tasks by month).
- Yearly report adds KPIs (on-time rate, cycle time, quarters, high-priority share, releases shipped), highlights, left-unfinished and review notes.
- Status pills are coloured; Matrix cards show status and tags; project dialog previews light/dark; project status is one click.
- Settings: keep screen awake (Screen Wake Lock, works while the tab is visible).

## v82
- The pet roams the whole window (`roamTarget` in `lib/pet.ts`, margin -8 so the sprite nearly touches every edge) instead of the bottom half or a patch around where it was dragged; a dragged spot only sets where it starts next time. Speed 40 px/s.
- Pixel ground shadow (`shadow()` in `lib/petSprites.ts`): two dithered rows at 28% ink, one empty row below the feet, wider for bigger forms. `PetSprite` is now two stacked SVGs: a static shadow layer (squashes and fades during the hop) under the body layer (bob, hop, page-colour halo).
- The pet and its shadow follow Settings > Opacity through `opacity: max(var(--panel-a, 1), 0.5)` on the sprite, so there is no extra state and it never fades below half. The bubble and menu use `panel-raised backdrop-blur-sm` like the clock, so they follow the same setting with the text kept opaque.

## v81
- Pixel pet (desktop only, `components/Pet.tsx`, logic in `lib/pet.ts`, art in `lib/petSprites.ts`, drawn by code as inline SVG so there are no image files). A hollow monochrome outline in the text colour with a thin page-colour halo, 2-frame animation at 2 fps, six species (slime, cat, bird, bunny, frog, ghost; picked from a stored random `seed`) and four stages (egg, baby at 3 finished tasks, child at 15, adult at 40; all numbers in `PET`).
- State lives in `settings.pet` (`on, seed, xp, x, y, seen`), cleaned by `cleanPet` on every load and sync. A store subscription adds the rise in done tasks to `xp`; a jump bigger than 3 (file import) and any change that also replaces the pet (a load or another tab) count for nothing, and `xp` never goes down. Everyone starts from an egg.
- It glides to a random spot every few seconds (still under reduced motion, while you type, talk, drag it or sleep), sleeps after 10 idle minutes, hops when a task is finished and has its own hatch and grow-up messages. Drag it to set its home spot.
- It speaks: after 50 active minutes (tab visible, input in the last 5 minutes) it asks you to rest with Break / Breathe / Later buttons (they open the clock overlays through a `secondmind:rest` event); every 15 to 25 minutes it mentions something true from `petLines` (due today, overdue, waiting too long, top priority, tasks finished today; silent on days off unless something is due), click the bubble to open the task. Later or the cross silences it for 30 minutes.
- Click the pet for a menu (stage, count, Rest now, Quiet for an hour, Hide). Settings has a Pixel pet switch; off means nothing runs.
- Fix found on the way: the xp subscription must skip updates that replace the pet, otherwise a page load looked like a completion.

## v80
- Timeline pans by mouse drag: pointer events on the scroll box (`Timeline.tsx`), mouse only (touch keeps native scrolling), ignored when the press starts on a button, link or input, so cards, day pills and lane chips behave as before. Cursor is grab / grabbing.

## v79
- Timeline card titles: the sticky title wrapper is capped at `70vw` instead of 18rem, so a title fills the bar and only truncates with an ellipsis at the bar end (it still slides with the scroll).

## v78
- The breathing orb takes its colour from `--glow-tint`, the same variable the page glow uses (`--primary` in light mode, `--q2-dot` in dark mode), so the two always match.

## v77
- Breathing exercise: the clock has a Breathe button next to Break (a joined icon group, the clock keeps its size; the small pill gets a third icon). It opens a full-screen one-minute guide (`components/Breathe.tsx`): a soft circle grows for 4 s (in) and shrinks for 6 s (out), six breaths in the minute, a text cue and a countdown. Esc or the cross stops early; at 0:00 it shows Done for 2 s and closes. Reduced motion: the circle fades instead of scaling.
- It is logged like a break (`logBreathe`, changelog kind `breathe` with a wind icon, plus a journal note: `Breathing 1m 0s` or `Breathing 35s`; under 5 s is ignored). `logBreak` and `logBreathe` share one helper in `store.ts`.
- Desktop only (the clock is hidden on phones).

## v76
- Holidays before today are dropped on every load and sync (`pruneHolidays` in `lib/migrate.ts`, applied in the store's persist `merge`, in `migrateState` for imports, and `addHoliday` ignores past dates). They never affected a result (the count looks forward from today), so this only keeps the stored list and the per-task `includes` scan small. Today and later dates stay.

## v75
- Fix: v74 added `workDays` and `holidays` to settings but the stored-data version stayed at 14, so `migrateState` never ran for existing browsers and the app crashed with `Cannot read properties of undefined (reading 'includes')`. The store version is now 15, so old data is upgraded on load (rule: any new field in `Settings` or the persisted state needs a version bump).

## v74
- Urgent window counts working days: Thursday to next Monday with Sat and Sun off is 2 days, not 4 (`workDaysUntil` in `lib/tasks.ts`). Settings has Work days (Mon to Sun toggles, default Mon to Fri, at least one stays on) and Holidays (dates you add). The default due date of a new task is the first working day past the window, so a new task is not urgent by default.
- A task with a due date and no priority is treated as Low: far due date = Maybe later, due inside the window = Low and Urgent. Only tasks with neither priority nor due date stay in To sort (dragging a dated task back to To sort therefore puts it in Maybe later).
- `isUrgent`, `quadrantOf`, `computeStats`, `groupTasks` and `drill` take a number (every day counts, used by old tests) or an `Urgent` object; components get it from `useUrgent()` in `store.ts`.

## v73
- Dependencies diagram: React Flow draws its canvas with `light-dark()`, so `.react-flow` now has its `color-scheme` pinned to the app theme (`html.dark`) in `index.css`. Before, it followed the device setting, so the canvas, grid and controls stayed dark when the app was in light mode on a dark device.

## v72
- Notes: `[[` suggests open tasks of the same project first (newest created first), then other open tasks; with no project selected it lists the newest open tasks. Typing still filters; done tasks only appear when they match what you typed, after the open ones (`linkCandidates` in `lib/links.ts`).

## v71
- Calendar: on a phone it fills the bottom sheet (7 equal columns, arrows at the edges, month and year centred) instead of sitting in the left half; applies to every date picker.
- Phone sheets (popovers and dialogs) have a solid background, so the + button and page text no longer show through.
- Yearly, Project and Weekly reports: Print, Download Excel, Copy Markdown and Excel are icon-only on a phone and share one row with the selector; Weekly status shows a short range (7 Dec – 13 Dec 2026) between the arrows. Report content no longer overflows to the right.
- New task: Create more, Cancel and Create are one compact row on a phone instead of three stacked rows.

## v70
- Phone page switch: the tab bar, + button and top bar have their own view-transition names, so they are drawn above the sliding page and never disappear (the v69 opaque page was covering them). Cards inside the page no longer fade or rise during the switch.
- Fields: the 16px minimum that stops iOS zooming is now unlayered and `!important`, so no `text-xs` or `text-sm` on a field can beat it (the Releases notes, Tools inputs and JQL box were 12-14px).
- Keyboard: on touch screens autofocus waits 280ms (`src/lib/focus.ts`, `useAutoFocus`) so the keyboard does not rise while a sheet is still sliding; dialogs and popovers do not steal focus on open; picker search boxes do not open the keyboard by themselves; the extra smooth scroll-into-view is gone (the browser already scrolls, the two fought and made the page drift).
- Popover sheets slide up from the bottom (260ms) instead of the desktop zoom.

## v69
- Phone: the page that slides in is opaque and no longer fades, so the old page never shows through it during a tab switch.
- Phone: the floating + opens Quick add (the header Quick add button is desktop only); Quick add has a Full form button that opens the New task dialog with the first line as the title.
- Phone bottom sheets (dialogs and pickers) anchor to the screen bottom and pad by the keyboard height (`--kb`) with a short transition, so no page content shows between a sheet and the keyboard.

## v68
- Scrollbars: native bars are hidden (no layout space, no reserved gutter); `src/lib/scrollbars.ts` draws a thin floating thumb on whatever scrolls, visible for about 0.8s after the last scroll. Indicator only, not draggable; wheel, trackpad, touch and keyboard scroll as before.

## v67
- Tasks table: the bulk action bar (N selected) is sticky inside the table column, so it matches the table width and stays centred with the sidebar collapsed or the detail panel open (it was fixed at a hard-coded 504px offset).

## v66
- Contacts: pin people (drag to reorder) and mark one as **Me**. Every people field (task dialog, quick add, table, templates) lists Me, then pinned, then everyone else A-Z; pinned rows are never cut from the short list. New tasks default their assignee to Me.
- Docs: **Type** is a label that groups and filters links. The list is editable (Manage types: add, rename, recolour, reorder, delete; Other stays) and saved in backups. The Docs page has type filter chips.
- Settings > Jira > Field mapping: choose where Reporter, Assignee, Labels, Project, Components, Fix versions and Issue type go (Assignee, Requested by, Approver, Environment, Tags, Project or Ignore) and map Jira status or priority names to app values. Defaults equal the old behaviour. Custom fields are not mapped.
- Overview Created vs done: Open and Overdue are end-of-week balances rebuilt from each task history (reopened tasks and moved due dates no longer rewrite the past); clicking a week lists Open and Overdue at that week end.
- Drill list rows show the project badge before the title.

## v65
- Release timeline: hovering a bar or the deployment diamond highlights its row and shows the name with the date or date range; the diamond is clamped so the card edge never cuts it.
- Release and Project headers: Close release, Pin and Configure are icon-only and unfold their label on hover or focus (always labelled on touch screens). Order: Close release, Pin, Configure.
- Settings > Jira: fields no longer poke out of the section border (sections now use `minmax(0,1fr)` columns).

## v64
- Release > Configure: the deployment date no longer wraps and period dates show as `25 Jan – 29 Jan 2027` (weekday dropped, shared year) so the end date is never cut off.

## v63
- Phone: New task is a round + button; overview calendar fills the width and no longer links to the Calendar page; the tab bar pill slides between tabs; pages slide in over the old one (no flash); the More sheet opens and closes with a slide and can be dragged down to close.
- Keyboard: `interactive-widget=resizes-content`, plus `--vvh`/`--kb` (see `src/lib/viewport.ts`) keep sheets above the keyboard and scrollable; the tab bar and + button hide while typing; inputs are 16px (no iOS zoom); small controls get a 44px tap area.
- **PWA**: `manifest.webmanifest`, icons, `sw.js` (offline shell, network-first pages, never caches `/api`). Install from the browser menu (Add to Home Screen). The app shortcut "New task" opens `/?new=1`.

## v62
- **Phone layout** (below 1024px): bottom tab bar (Overview, Today, Tasks, Calendar, More); **More** opens a sheet with every page, saved views, pinned projects and releases, Changelog, Settings, theme and About. Slim top bar with logo, title, search and notifications; Filter, Display and Quick add sit in a scrolling chip row; New task is a floating button. Dialogs and popovers open as bottom sheets below 640px, Matrix quadrants stack full width, and the Table shows card rows. The floating clock is hidden on phones. Desktop is unchanged.

## v61
- **Jira import** (Jira Cloud, one-way): Settings > Jira: site (`yourco.atlassian.net`), account email and an API token (Atlassian account > Security > API tokens). Test connection, then **Import from Jira**: write a JQL query (default: my open issues), Fetch, review the list (untick or remove rows), Import. New issues become tasks (status from the Jira status category, priority, assignee, due date, labels, project, estimate, issue link); issues already imported are matched by their link and only status, title, priority, assignee, due date, estimate and tags are updated. Your own notes, checklist, history and dependencies are kept. Nothing is written back to Jira.
- The browser cannot call Jira directly (no CORS), so the small relay `api/jira.js` forwards the request. It stores and logs nothing; the token is kept in this browser's settings and is not part of backups. Deploy note: the relay needs `api/jira.js` and a root `package.json` with `"type": "module"` in the deployment files.

## v60
- Releases: in **Configure**, drag a period by its grip (or Space + arrow keys) to change the order; the schedule chart shows periods in that order.

## v59
- Project page, Overview tab: every box follows **Opacity**.

## v58
- Dark mode: task cards (Matrix, Board), timeline bars and dependency nodes use the dark card colour instead of near white.

## v57
- Sidebar: **Projects** is highlighted while a pinned project is open (same as Releases). New project colours (clean mid-tones for light and dark); existing projects keep the colour they have until you pick another.
- Dashboard widget cards follow **Opacity**. In light mode the effective opacity never drops below 60% so text stays readable (dark mode goes all the way down to 30%).

## v56
- Popovers, select lists, search results and all dialogs follow the **Opacity** setting (with a soft blur). Scrollbars are inset so they never touch rounded corners or borders.

## v55
- Sidebar: minimised rail like a classic icon rail. The app logo expands it (no separate arrow); when open, a small `<` next to the name collapses it. 40px centred items with tooltips, short dividers, icons that never shift while animating, and pinned projects, releases and saved views as colour dots. All chevrons line up.
- **Opacity** (Settings, was Minimap opacity) now also sets the transparency of page panels and the floating clock, so the glow shows through. Charts, cards, widgets and timeline bars stay solid.
- Display menu follows the tab: table columns in table order (incl. Estimate) or card fields. Filter menu and Changelog Export buttons redesigned.
- Table: columns follow the pointer while resizing, wider handle, double click resets, reordering tints the column. New tab icon.

## v54
- Overview upcoming list: the due date column is wide enough for the full date (it was cut off); the task title is shortened instead.

## v53
- Sidebar: **Views**, **Projects** and **Releases** sit together in one section, in that order; the "+" on Projects is removed (use New project on the Projects page). The dot of a pinned release is green for Go, red for No-go and grey when not set.
- Table: every column aligns left; long text is cut with an ellipsis and never widens a column (the full title shows on hover). Drag the right edge of a header to make a column wider.
- The cursor glow follows the pointer slowly.

## v52
- **Releases** remembers the selected release and the By release / By environment tab while you visit other pages. A **Pin** button on a release shows it under Releases in the sidebar (hide or show with the chevron, unpin on hover).
- **Table columns**: drag a header to move the column, drag its right edge to resize; long text wraps. The layout is part of saved views; Display > Reset display and columns restores the default.
- Sidebar **Projects** now lists only pinned projects (no more recent ones), can be hidden with a chevron, and each has an unpin button on hover. Child rows are indented.
- Names are the same in the side panel, details and form: Due date, Requested by, Acceptance criteria. The task side panel slides in slower.
- Overview upcoming list: dividers between Overdue / Today / Upcoming and bolder headers. Calendar heat map and selected day are blue in dark mode. A soft glow follows the cursor behind every page (still with reduced motion).

## v51
- **Task links**: in a task's notes type `[[` to pick another task (arrows and Enter; the last row creates a new backlog task). The note stores plain `[[Task title]]`. The target task shows **Linked from (n)** with the words around the link. Links match by title, ignoring case, open tasks first; rename a task and old links to it go dim.
- **Today** page (sidebar, `G` then `D`): Due today, Carried over (overdue, not done) and a **Journal** per day (links show as chips, earlier entries listed). The journal is added to the daily summary (dialog and Ctrl/Cmd+Shift+Y). It is kept in this browser (persist version 13) and is not part of the JSON backup.

## v50
- **Command menu**: Ctrl/Cmd+K. Type to find a task, page, project or saved view, or run an action (new task, Quick add, switch theme, download backup, reports, collapse menu). Arrow keys move, Enter runs.
- **Shortcuts** (when no text box has focus and no dialog is open): `?` sheet, `N` new task, `C` Quick add (it used to be Ctrl+K), `/` search, `G` then `O T C L R P` to go to Overview, Tasks, Calendar, Timeline, Releases, Reporting.
- **Display** (Tasks page header): choose what cards and table rows show (status, due date, environment, tags, times, priority/project/assignee columns). The project badge before the title always stays.
- **Saved views**: name the current Tasks tab, Group by, filters and display; they appear under Views in the sidebar (hover to delete). Update view saves changes to the one you applied last. Views are kept in this browser and are not part of the JSON backup (like templates).

## v49
- Removed the planned **Start date** and **Type** fields. **Started** stays: it is stamped automatically when a task first moves to In progress (card stamp, timeline bar start, cycle time). Calendar bars now sit on the due day; the timeline bar starts at Started, else Created.
- Quick add no longer reads `start:` or `type:`; the Type filter, Group by type and the Type field in templates are gone. Old backups load fine and drop both fields (persist version 11).
- Dates read `EEE, d MMM yyyy` and date-times `EEE, d MMM yyyy, HH:mm`, kept on one line (fixed columns widened). Storage is still ISO; the changelog CSV keeps `yyyy/MM/dd` so it sorts.

## v48
- Full-coverage mock data: `node examples/make-health-app-full.cjs` writes `examples/health-app-full.json` (153 tasks, 15 projects, 14 releases, 18 contacts, 14 docs). It is the health-app story from `make-health-app.cjs` plus every edge case: all statuses, types and urgent values, every link kind, stale and blocked tasks, open questions, a dependency chain, a long project name, an empty and an unconfigured project, pinned projects, open and closed releases with Go, No-go, no date and no saved config, and docs of every type. Load it with Reports & backup, Restore from JSON, and set the app date to 2026/12/08. `src/lib/fullData.test.ts` guards the coverage.
- Fix: Restore from JSON kept no pinned projects; it now does.

## v47
- Release schedule row lines are continuous across the label and bar columns.

## v46
- Releases By environment: a Prod readiness card that lists what blocks prod, environment cards in pipeline order with a state pill, done count and a stacked status colour bar, project badges on task rows.

## v45
- Releases page: filled floating panels, a labelled header (deployment, now, progress, projects), release notes in a read-only text box, a framed schedule with row and column lines.
- Release picker: one searchable button with an Open / Released / All filter, grouped Upcoming / No date / Released, previous and next arrows; works for any number of releases.
- Go / No-go shows as a badge in the header and picker. It is only a note for your team and blocks nothing.

## v44
- Cards, diagram nodes, timeline and calendar bars are no longer tinted by project. The project is a coloured badge in front of the task title (max 7rem, long names end in an ellipsis).
- Cards show the status as a dot and coloured text; tables keep the status pill.
- Overview "Calendar and upcoming": one calendar card with a heat legend and a Today button, and an agenda grouped into Overdue, Today and Upcoming with one-line rows.

## v43
- Overview: an Open Calendar icon next to "Calendar and upcoming" jumps to the Calendar tab.
- Templates also carry type, estimate, environment, urgent, assignee, requested by and approver (never project or dates); older templates still load.
- Projects can be pinned (Pin button in the project header). The sidebar shows pinned projects first, then the most recently active ones, up to 5 (more if you pin more).
- Task popup: Duplicate and Edit are icon-only in a button group (`ui/button-group.tsx`), on the same line as the status bar, now a glass capsule with icon over label and a sliding lens.

## v42

The Overview **Needs action** card is now solid ink (`bg-foreground`, text `text-background`) with a 6px vermilion edge, replacing the blue-to-orange gradient. In dark mode it flips to a light card, the same way the primary button does.

## v41

Page-level pass for **Settings**, **Contacts** and **Overview**. Settings: seven boxes became three (one list for language, urgent window, waiting flag and minimap opacity; one for the toggles; one for actions); the two steppers got plain names with a one-line unit hint instead of a sentence split across label and hint; the slider is full width. Contacts: the edit button is a pencil (it was a sliders icon that looked like settings); on phones the name, edit button, badges and contact details stack in that order instead of squeezing the name to one letter; the helper line is shorter. Overview: on phones the upcoming list drops the status and project columns so titles stay readable; the created-vs-done chart no longer cuts off its last date and end values do not touch. Left as is: the blue-to-orange "Needs action" card on Overview is still a hue gradient (against the unslop rules); changing it is a design choice for you.

## v40

**Forms use the right control for the data.** New shared pieces in `src/components/ui/`: `Field` (label, control, hint or error), `Combobox` / `OptionList` (known values first, or use what you typed; replaces the browser datalist in Docs, Contacts, Projects), `TagInput` (tags as chips: Enter or comma adds, Backspace removes) and `ListInput` (one box per link or criterion). **Task dialog**: properties are grouped as Schedule (start, due, estimate), Classification (priority, type, project, environment) and People (assignee, requested by, approver; the old People section is gone). Tags and Links use the new inputs. **Table side panel** now edits estimate, assignee, project, environment, stakeholder and approver in place (project change still drops dependencies from other projects). **Board cards** show project and environment with the tags on their own line, so long project names are no longer cut to a letter. Number fields lose the browser spinner arrows. Fixed: pressing Enter in a picker inside the task dialog no longer submits the whole task. Not done: the page-level pass was a layout check (no sideways scroll on any sidebar page at 1440 and 390) plus the card change; Overview, Contacts and Settings were not redesigned.

## v39

**Quick add** has a row of property chips under the box: Project, Due date, Start date, Priority, Type, Assignee, Estimate, Environment, Tags. A chip shows what the line you are on already has and sets or replaces that token on that line (typing still works the same). New token `start:mon` (or an ISO date). The syntax list is now a collapsed Cheatsheet with keycaps, the preview is one compact block, and token colours come from the theme (accent for project, amber for dates, red for priority, neutral for the rest). **Bug fix**: when a long line wrapped, the caret could sit on a different line than the text. The box no longer relies on `field-sizing` (missing in Safari and Firefox); it is sized in code, never scrolls on its own, and both layers share one wrapping rule. I could not reproduce the drift in Chromium (the only browser here), so the fix targets the Safari differences and is not tested in Safari. Notes, dependencies and checklist items are still only in the task dialog.

## v38

**Links is now Docs** (sidebar Resources, and the Docs tab inside a project). Rows are every URL on a task plus the docs you add yourself, so a doc no longer needs a task. **Add doc** takes a URL, title, type (Spec, Design, Pull request, Meeting notes, Other) and project; the pencil edits them, Remove details drops the extra info but leaves task links alone. **Pin** floats a doc to the top; the project overview shows its pinned docs. Group by Project, Type or App. The app stores links only, never files: keep files in your own drive. Docs are part of Backup and Restore (stored data version 10).

## v37

**Reporting** (sidebar, after Releases) is the landing for reports. Top: a period switch (Week, Month, Quarter, Year, or a custom range) with the previous period of the same length as the comparison. **Delivery**: a burn-up chart (tasks that existed vs tasks finished, stopping at today) and four numbers: finished, on-time rate, median cycle time, hours finished (with hours still open). **Portfolio status**: one row per project with health (same rule as the project overview), progress, open, overdue, next due and release date; click a row to open the project. **Workload**: open hours and task count per assignee. **Risks and decisions**: overdue, blocked, open questions, decisions logged in the period. **Reports**: Daily summary, Weekly status, Project report and Yearly report open from here; Settings keeps Backup and Restore only (Ctrl+Shift+Y still copies yesterday's summary). Global filters apply to every number. The chart has no table view yet, only an aria-label with the end values. Maths lives in `src/lib/reporting.ts`.

## v36

**Calendar** (sidebar, after Tasks): a Monday-first month grid (always 6 weeks) or a week grid. Tasks are bars from the planned start to the due date (one day when only one is set), coloured by project; the month grid shows 3 bars per week and `+N` for the rest. Release deploy dates show a rocket. Click a day for its list and an Add task button; drag a bar to move its dates by the same number of days (the day you grab is the day that lands under the pointer; Undo is in the toast). **Sidebar**: Essentials, then a Projects row (opens the Projects page, with `+` for a new project) and the 5 most recently active projects as shortcuts (dots only in the collapsed rail; one Projects icon on mobile), then Contacts, Docs, Tools. Not done yet: release phase strips on the calendar.

## v35

Tasks gain four fields: planned **start** date, **estimate** (hours), **type** (Feature, Bug, Chore, Research) and **assignee**. They show as chips in the task form, rows in the task panel and details, and Assignee / Est. columns in the table. Tasks can be grouped and filtered by assignee and type; Contacts shows an Assigned count; the Timeline bar starts at the planned start when set. Quick add understands `to:Name`, `type:bug` and `~3h`. Stored data moves to version 9 (older tasks get blank values). The health-app sample includes the new fields.

## v34

Motion (`motion` package) added with `MotionConfig reducedMotion="user"` and `LazyMotion` (domAnimation) at the root. Tab and status pills animate with one shared spring (`SPRING` in `lib/utils.ts`); toasts use `AnimatePresence`. Board card glide stays on View Transitions and the Timeline stays on CSS. Main bundle grew about 35 kB gzip.

## v33
- Project Overview redesigned (`components/ProjectOverview.tsx`): project-coloured header card with description, status control, progress ring, health and status-split bar; four key numbers; Next up and Needs attention; Schedule with a Today marker and release countdown; People; Where the work sits (environments, tags); Recent activity.
- `projectHealth()` in `lib/projects.ts`: Complete / On track / At risk / Off track from overdue, blocked and long-waiting tasks.

## v32
- Release schedule: dates beside each period (never inside the bar), time axis with gridlines, grey/accent/outlined bars for past/current/upcoming, deployment diamond with its date, labelled Today line (`scheduleTicks` in `lib/releases.ts`).
- Calendars always show 6 weeks (`fixedWeeks`), so the popup keeps its size.
- Period Start/End is one range calendar (`RangeField`): click the start, then the end (same day twice = one day).

## v31
- Projects list and Changelog popup no longer overflow (grid tracks use `minmax(0,1fr)`); Changelog entries wrap.
- Daily summary: one sentence per task, first state of the day to the last (`lib/daily.ts`).
- Timeline cards take the project colour (`useProjectCard`).
- Sidebar: round collapse button, groups (Overview…Releases | Contacts, Docs, Tools), bottom order Changelog, Settings, About.
- Reports & backup is a drill-in page inside Settings; About shows the app, credit and the last 3 versions.

## v30
- Projects page: a last "No project (n)" entry lists tasks with no project (Overview, Tasks, Links, Timeline work; no Configure).
- Tasks tab: "Add existing tasks (n)" opens a searchable checklist of unassigned tasks and moves the chosen ones into the project (one Undo-able change).
- Tabs and projects switch with no content animation (`.no-enter`); the sliding pill stays.
- Timeline: "No project" / "No environment" lanes stay last (`laneOrder`); Group by and Week/Month changes fade in with `.swap`.

## v29

- Tabs and the status control share one pill that slides to the chosen option (and takes the status colour).
- Text swaps (Copy → Copied, menu label, "n selected") blur and rise; KPI numbers roll from the old value; timeline lanes animate their height; toasts slide out; Quick add's preview grows in.
- Board and Matrix cards glide to their new column (View Transitions, off above 40 cards per column). All of it is off with reduced motion.

## Design skill

The app's design language is saved as a Claude skill in `.claude/skills/tracker-kits-design/` (rules, tokens, component code, screen anatomy). To use it in other apps, upload `tracker-kits-design.zip` once on claude.ai (Settings → Capabilities → Skills), or copy the folder into a new repo's `.claude/skills/`.

## v28

- Minimal sidebar is a rail of round icons; the width animates and the toggle stays put.
- **Quick add** suggests while you type (`@` projects, `#` tags, `env:`, `status:`, `ask:`/`ok:`, `due `, `!`), filtered as you go; Up/Down, Enter or Tab to pick, Esc to close. Tokens show as coloured chips inside the text box.
- The orange bar on hover is gone. Timeline card titles no longer slide under the avatars.

## v27

- **Duplicate** button in task details opens a pre-filled new task (backlog, unticked checklist, no history or dependencies).
- **Minimal sidebar**: chevron at the top switches 256px / 72px icon rail (desktop); remembered.
- Done check on Timeline cards is green; Overview **Breakdown** bars are split by status colour with a legend.
- Dependency rows in task details no longer push the status chip out of the panel.

## v26

Timeline redesigned after the "vessel" release screen: a day strip with a selected-day pill and spine line, lanes by status (or project, environment), and pill cards with a progress ring, status line and initials of the requester and approver. Week, Month and Quarter zoom; click a card to open the task.

## v25

Quick add no longer copies the latest project and environment: a line without `@Project` or `env:` is saved with both blank. The New task dialog still prefills them.

## v24

Date picker month and year use the shadcn Select. Contacts get a Role; click a name for a details popup with the related tasks (Requested, Approves, Done), or click the "Requested (n)" / "Approves (n)" badges. The project overview no longer repeats the project name. Both sample files now carry roles.

## v23

Health-app scenario: `node examples/make-health-app.cjs` writes `examples/health-app-tasks.json` (99 tasks, 9 projects, 4 releases, 12 contacts). A team starts in March 2026 and ships v1.0 on the App Store on 2027-03-15; the data is as of 2026-12-08 (month 9, closed TestFlight beta running, hardening in progress, submission ahead). Load it with Reports & backup → Restore from JSON, and set the app date to 2026/12/08 to see it exactly.

## v22

Sample data: `node examples/make-sample.cjs [yyyy-MM-dd]` writes `examples/sample-tasks.json` (84 tasks, 11 projects, 4 releases, 7 contacts) covering every case, with dates relative to the given day. Load it with Reports & backup → Restore from JSON.

## v21

- Contacts tab (after Releases): people named as requester or approver appear automatically; add team, email and phone; grouped by team. Included in the JSON backup.
- Task details: one-click coloured status control; Edit aligned with the panel.
- Project Overview shows task dates as badges; table select-all is a square box with a partial state, rows are round.
- Yearly report no longer has review notes.
