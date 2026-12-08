# Screen anatomy

How each screen type in Tracker kits is put together. Reuse these layouts in new apps, renaming only the domain words.

## Dashboard (Overview)
1. Header row (see the shell).
2. "Calendar and upcoming" (`text-base` section label above, not inside a card):
   - On the left, a calendar panel (fixed ~300px). Busy days are tinted with `.heat-n`, and today is solid vermilion.
   - On the right, a panel with grouped lists, "Overdue (3)" then "Upcoming (39)". Each row: title, status chip, project (muted), and the date in mono on the right (red when overdue).
3. "Dashboard" label with a "Customize" outline button (widgets can be shown, hidden, reordered and resized: 12/8/6/4 of a 12-col grid).
4. A row of 4 KPI tiles (Open, Overdue in red, In progress, Done this week with "vs last week").
5. A wide line chart panel ("Created vs done", series toggles as outline pills, range Select), next to the **moment** card (dusk gradient "Needs action").
6. A row of three panels:
   - "Needs you": row list with tinted round icons.
   - "Where the work sits": one stacked bar + a quadrant list.
   - "Due next 7 days": columns, the late one in red.
7. A full-width Breakdown panel with Project / Environment / Tag tabs and stacked status bars.
8. A footer note.
Every number drills down: clicking opens a dialog listing exactly those items.

## List / table (Tasks)
- Tabs for views (Matrix, Table, Board, Dependencies) as shadcn `Tabs`, with the filter chips beside them.
- Table: compact rows (`h-10`), sticky header with muted `text-xs` labels, status chip column, mono dates. Row hover is a tint. Clicking opens the detail dialog. Checkbox selection brings up a floating bulk bar at the bottom (`float rounded-2xl`, dark primary actions).
- Matrix (Eisenhower): 2×2 cards tinted `--q1…--q4` with dot headers and `(n)` counts, and an "Add" ghost button per quadrant.
- Board: columns per status, each with a dot + label + `(n)`. Cards are `rounded-xl border bg-card p-3 hover-lift`, and project colours tint the card with a 3px left stripe (`.proj-card`, `--pc`).
- Done items are hidden by default, with a toggle to show them.

## Timeline
- One big panel. At the top, the month label (it follows the scroll) and zoom Tabs (Week / Month / Quarter), plus "Group by" checkboxes.
- Day strip of columns. The selected day is a raised pill with a dot; a thin spine runs down from it through all lanes.
- Lanes by status with mono uppercase chips. Pill cards are placed by start→due date and packed into rows so they never overlap. The sticky title stays clear of the avatars, and overdue cards get a red outline.
- Clicking a card opens the detail dialog.

## Detail dialog
- Header:
  - Title (`text-lg`).
  - Status segmented control.
  - Warning badges (waiting Nd, open questions), tinted amber.
  - Right-aligned outline buttons: Duplicate, Edit.
- Body sections:
  - Details: a `dl` grid of Priority, Urgent, Due, Project, Environment, Release, Tags, Requested by, Approver, Started, Waiting since, Finished. Empty values read "None" in muted text.
  - Notes, Checklist (with progress), Links (a kind badge + link), Depends on / Blocks (rows with a status chip), History log (decision / question / note, with an add form), and the time in each status.
- The edit form is the same dialog in edit mode, with fields grouped in Sections and optional sections added via chips ("+ Links", "+ Tags").

## Popovers (Settings, Changelog, Version history, Reports & backup)
- Triggered from the sidebar bottom group. `PopoverContent side="right" align="end"` is `grid w-80 gap-2 p-2`, with menu items as ghost rows (icon + label + optional keycap), groups separated by hairlines, and destructive items in red at the bottom behind a confirm dialog.
- Settings holds steppers (urgent days, stale days), the language select, notifications, keep-awake, auto backup and templates.

## Reports
- Dialogs with Tabs (Weekly, Monthly, Yearly KPI, Project) and print-friendly content (a `#report` block printed alone). Each has copy and download (Markdown/CSV) actions in the footer, using outline buttons and one dark primary.

## Contacts and people
- Card grid of people: initials avatar (hashed hue), name, role, team, and mono email/phone.
- Clicking opens a details dialog with tabs "Requested (n)", "Approves (n)" and "Done (n)" listing the related items.

## Tools page
- Left list of tools (icon + name), right pane with the tool. Inputs and outputs use mono `text-sm` with syntax colours (`--syn-*`). Results update as you type (debounced).

## Mobile (390px)
- The sidebar becomes a top bar row, and the header controls wrap.
- Grids stack to one column, with lanes and tables scrolling inside their panel.
- Dialogs go full width.
- Never zoom a dense view down. Show fewer columns instead, and keep text at 11px or more.
