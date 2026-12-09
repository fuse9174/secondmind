---
name: tracker-kits-design
description: The Tracker kits UX/UI design language (calm graphite chrome, one vermilion accent, Geist type, round icon rail, floating cards, status colours that carry meaning). Use whenever creating a new web app, a new screen, or restyling UI for this user, or when they ask for "the same style", "my style" or "like Tracker kits". Covers stack, tokens, layout shell, components, motion, copy, accessibility and a done-checklist.
---

# Tracker kits design language

Every new app for this user should look like a sibling of **Tracker kits** (live: https://secondmind-tau.vercel.app, repo `fuse9174/secondmind`). Copy the values below exactly. Do not invent new colours, sizes or effects.

**Character:** calm, exact and a little warm. The chrome (sidebar, header, borders, buttons) is quiet graphite. Colour lives only in content: status, charts, tags, and one rich "moment" per screen.

Reference files (read them when building):
- `references/tokens.css`: the whole theme (light and dark variables, the `@theme inline` mapping, and every utility class). Paste it as the app's `src/index.css`.
- `references/components.md`: copy-paste code for the shell, sidebar, panels, tiles, chips, rings, bars and dialogs.
- `references/screens.md`: anatomy of each screen type (dashboard, list, board, timeline, detail dialog, popovers, reports).

## 1. Stack (use the same, so the components drop in)
- Vite + React 19 + TypeScript, Tailwind CSS v4 (`@import "tailwindcss"`, `tw-animate-css`), shadcn/ui on `radix-ui`, `class-variance-authority`, `lucide-react` icons.
- Fonts: `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, plus `@fontsource-variable/noto-sans-thai` (the user writes in Thai too).
- `date-fns` for dates. `zustand` with `persist` for local-first state (versioned with a `migrate`). `vitest` for tests, Playwright for visual checks.
- Path alias `@/` → `src/`. A `cn()` helper (clsx + tailwind-merge) in `lib/utils.ts`.
- Set the theme before React mounts, in an inline script in `index.html`: read `localStorage.theme`, else `prefers-color-scheme`, then toggle the `dark` class on `<html>`.

## 2. Colour
- **Neutral ramp, graphite.** Light: background `#ebebea`, card `#fafaf9`, raised `#f3f3f1`, popover `#fff`, text `#1c1c1e`, muted text `#6b6b70`. Dark: background `#141416`, card `#1d1d20`, raised `#2c2c31`, text `#ececea`, muted `#9b9ba2`. The dark mode is designed in its own right, not inverted.
- **One accent: stamp vermilion** `--primary` `#b93a0e` (dark `#e8673a`). Use it rarely: the "now" marker, the current item in a chart, calendar heat, links of note. The primary *button* is not vermilion. It is `bg-foreground text-background` (near-black in light, near-white in dark).
- **Borders are hairlines:** `--border` = text colour at 7% (dark 10%), `--section` at 16% (22%) for panel outlines, `--input` at 14% (16%). `--hover` = text at 9% (14%).
- **Status colours (meaning only, never decoration):** backlog `#7b8794`, in progress `#c2410c`, waiting `#b7791f`, done `#059669`, each with a dot class. Done is green everywhere (checks, ring, segment).
- **Quadrant / series colours:** q1 vermilion `#c2410c`, q2 blue `#2563a8`, q3 amber `#a16207`, q4 sage `#5c7a62`, each with a pale background (`--q1`…`--q4`) and a `-dot` colour. Dark versions are in tokens.css.
- **Chips from one colour:** set `--c` to a hex and add `.st-chip`. Background, border and text all come from `color-mix`, so the chip reads on light, dark and tinted cards. Tags get a hashed hue (`tagColor(name)`: `hsl(h 55% 88%)` background, `hsl(h 45% 22%)` text). Avatars get a hashed hue at `hsl(h 38% 46%)` with white initials.
- **Never:** hue gradients on chrome, glows, coloured shadows, neon borders, gradient text. The only gradient allowed is the single "moment" card per screen (see §8).

## 3. Type
- Geist Variable for the UI (Noto Sans Thai as fallback), Geist Mono for numbers, dates, counts, IDs and keycaps. `body` has `font-variant-numeric: tabular-nums` and `antialiased`.
- Weights 400 and 500 only (600 at most for a tiny label). Hierarchy comes from size and muted colour, not weight.
- Sizes:
  - Page title `text-4xl tracking-tight` (400).
  - Panel title `text-base font-medium`; section heading `text-sm font-medium`.
  - Body `text-sm`; meta `text-xs text-muted-foreground`.
  - Big KPI number `font-mono text-5xl tracking-tighter`.
  - Lane chips `font-mono text-[11px] uppercase tracking-wider`. This is the only uppercase, and it is mono.
- Sentence case everywhere. No periods on labels, headings, buttons or captions.
- **Counts:** `Title (n)`, with the count in mono muted `text-xs` (`<Count n={…}/>`).
- **Dates:** show `EEE, d MMM yyyy` (e.g. Tue, 8 Dec 2026) and date-times `EEE, d MMM yyyy, HH:mm`, always on one line (`whitespace-nowrap`, fixed columns about 8rem); store ISO `yyyy-MM-dd`.

## 4. Space, radius, depth
- 4px grid. Page padding `p-4 sm:p-6 lg:p-8`. Panels and tiles `p-5`. Sections in dialogs `p-3`. Grid gaps 12–16 (`gap-3`/`gap-4`), list rows `py-2.5`.
- Radii: `--radius` 0.75rem. Controls and buttons `rounded-xl` (h-9). Panels and tiles `rounded-2xl`. Inner sections `rounded-xl`. Chips `rounded-full` (status) or `rounded-md` (tags). Pills and round icons `rounded-full`.
- Depth: `.float` (`--shadow-float`, a soft neutral drop plus a 1px ring) on cards and header pills; `--shadow-float-lg` on hover or lifted things. On dark, depth comes from surface steps plus an inner 1px top highlight in the shadow token.
- Panels: `float rounded-2xl border border-section bg-card p-5`.

## 5. Layout shell
- Grid `lg:grid-cols-[256px_1fr]`, or `[72px_1fr]` when minimal; the columns animate (`transition-[grid-template-columns] duration-300 ease-out`).
- **Sidebar** (sticky, `h-screen`, `border-r`, `p-4`):
  - Logo row: a 28px vermilion "T" square and the app name.
  - A collapse toggle row, then the nav rows, then a bottom group pushed down with `mt-auto` (Settings, Changelog, Version history, Reports & backup).
  - **Rows:** `h-10 w-full rounded-full overflow-hidden whitespace-nowrap pl-3`, icon 16px, label `text-sm`. The icon sits at the same x in both widths, so the row shrinks into a 40px circle when minimal and nothing jumps.
  - **Minimal state:** labels fade with `opacity-0` and are clipped. Inactive icons become white raised circles (`bg-card shadow-sm`). The active item is a dark circle (`bg-foreground text-background`).
  - Store the state in persisted settings (`sidebarMin`). Each icon has a `title` tooltip.
- On mobile (<1024px) the sidebar is replaced by a bottom tab bar (4 main pages + More); More is a bottom sheet holding the whole sidebar (pages, saved views, pinned items, library, settings). Slim 56px top bar (logo, title, search, bell), one scrolling chip row for page actions, a floating New task button above the tab bar. Below 640px dialogs and popovers are bottom sheets (rounded top, max 90dvh, safe-area padding), wide tables become card rows, vertical axis labels are dropped. Floating widgets (clock) are hidden on phones. New task is a round 56px + button. Motion: tab pill slides, page slides in over the old one (old stays opaque: no fade-through-blank), sheets slide and drag down to close. Keyboard: `interactive-widget=resizes-content` + visualViewport vars for sheets, tab bar hidden while typing, 16px inputs, 44px hit areas. Ship a manifest + service worker for installability.
- **Main:** `mx-auto w-full max-w-[1400px] min-w-0`.
  - Header: `h1` on the left (`mr-auto`), then the pill controls: date pill, theme switch, bell, search, Filter, outline "Quick add", dark primary "New task". All are `h-9 rounded-xl`, header pills use `float border bg-card`.
  - Footer note at the bottom: a hairline amber top border with a warning icon, for things like local-only data.
- Page change: a View Transition crossfade (old 120ms out, new 180ms in), and only for page switches. In-page toggles swap instantly. No movement, so nothing shakes.

## 6. Components (code in references/components.md)
- **Panel:** title + muted sub, an action slot on the right (often shadcn `Tabs`), body `mt-4`.
- **Tile (KPI):**
  - Label (muted `text-sm`), a big mono number that counts up, and a note at the bottom.
  - The note compares: "+2 vs last week" with an arrow icon.
  - The whole tile is a button that drills into the list (`hover:bg-hover`), with a `Hint` tooltip saying what clicking does.
- **Row list:** `flex items-center gap-3 border-b py-2.5 last:border-0 hover-row`. A tinted 36px round icon on the left, title + count, muted sub, chevron on the right.
- **Status chip:** `st-chip rounded-full border px-2 py-0.5 text-xs font-medium` with a 6px dot.
  - **Status segmented control:** `rounded-xl border p-0.5`; the selected option becomes a `st-chip`.
- **Breakdown bar:** a track `h-2 rounded-full bg-secondary`, filled with segments in status order (done, in progress, waiting, backlog), `gap-0.5`. The bar's length is relative to the largest group. A legend of dots sits above, and "n open · p% done" in mono on the right.
- **Progress ring** (30px SVG, r=9, stroke 2.4):
  - In progress: a vermilion arc.
  - Waiting: a dashed amber ring. Backlog: a dashed grey ring.
  - Done: a solid green circle with a white check.
- **Avatar stack:** 26px circles with a 2px card-coloured border, overlapping `-ml-2`, initials `text-[10px] font-semibold`.
- **Hint:** a radix tooltip, 250ms delay, `rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md`.
- **Dialogs:**
  - Shape: `max-h-[88vh] flex-col p-0 sm:max-w-xl`. The header (`px-6 pt-6 pb-3`) holds the title, a status control and actions (outline buttons "Duplicate", "Edit").
  - The body scrolls (`grid grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto px-6 pb-6`) and is made of `Section` blocks (`rounded-xl border border-section p-3`, heading + `(n)`).
  - Details are a `dl` grid of label/value pairs (2–3 columns).
- **Buttons:** primary = `bg-foreground text-background hover:bg-foreground/90 rounded-xl h-9`; secondary = `variant="outline" rounded-xl`; icon buttons get `aria-label` and a `title`. Keycaps: `rounded border px-1 font-mono text-[11px] text-muted-foreground`.
- **Theme switch:** a 68px pill with sun and moon icons; a dark 28px knob slides 32px (`duration-200 ease-out`).
- **Calendar:** shadcn Calendar with a month/year Select dropdown. Busy days use `.heat-1…4` (vermilion at 18/36/58/85%); today is solid vermilion.
- **Timeline (vessel style):**
  - One big rounded panel with a day strip, and a thin spine marking the selected day.
  - Lanes per status with mono uppercase chips ("IN PROGRESS 01").
  - Pill cards (`rounded-[22px] bg-card-raised`) with a ring, title, a muted line ("Project · In progress 40%") and avatars on the right.
  - The title sticks to the left edge while scrolling, inside its own `flex-1 min-w-0` wrapper, so it never covers the avatars.
- **Quick add / smart input:**
  - One task per line, with tokens `@Project`, `#tag`, `!`/`!high`/`!low`/`!!`, `due fri`, `env:`, `status:`, `ask:`/`ok:`, `link:`.
  - A mirror layer behind a transparent-text textarea paints the recognised tokens as `.tok` chips. There is no padding, so the caret never shifts.
  - A suggestion listbox opens under the box on `@`, `#`, `env:` and the other triggers. It filters as you type (prefix matches first), and Up/Down, Enter/Tab and Esc work.
  - A live "Preview" section shows the parsed result.
- **Empty states:** one muted line ("None yet", "Nothing late"). No illustrations.

## 7. Motion
Tokens (in tokens.css): `--ease-out: cubic-bezier(.2,0,0,1)`, `--t-fast 120ms` (press, hover), `--t-base 200ms` (swap, enter), `--t-slow 300ms` (slide, height). Only transform, opacity and blur animate. Exits are ~75% of the enter time. Nothing bounces. Everything is off under `prefers-reduced-motion`.
- **Settings-like pages switch instantly:** wrap tab content in `.no-enter` (keyed by selection) so mount animations don't replay when switching tabs or items; keep the sliding pill. Layout toggles (Group by, zoom) do get one `.swap`.
- **Selection slides, it does not swap:** tabs and segmented controls use ONE absolutely-positioned pill that moves to the selected option (`useSlider` measures `offsetLeft/Top/Width/Height` with a MutationObserver + ResizeObserver; no slide on first paint). The status control's pill also takes the status colour (`st-chip`).
- **Text and number swaps** play `.swap` (opacity 0→1, blur 3px→0, rise 4px) through `<Swap value>`, which skips the first render: Copy → Copied with a popping check (`.pop`), menu labels, "n selected". KPI numbers roll from the previous value (`useCountUp` keeps the last number).
- **Height animates:** `<Collapse open>` uses `grid-template-rows` 0fr↔1fr + opacity (works in every browser; `interpolate-size` is Chrome-only). Absolutely-sized blocks (timeline lanes) use `transition: height 300ms` with `overflow-clip` (not `hidden`, which breaks sticky children).
- **Things that leave get an exit:** toasts play `animate-out slide-out-to-right` for 150ms before unmounting. Bulk bars slide up (`animate-in slide-in-from-bottom-2`).
- **Moves glide with View Transitions, locally:** give draggable cards `view-transition-name: t-<id>` (valid ident, so prefix the uuid; cap named cards per column) and run the change inside `transition(fn, true)`. The root and `page` groups stay `animation: none` and named groups use `--t-slow`/`--ease-out`. Never morph the whole page height (it shakes).
- Dashboard entry: cards `.rise` with a 30ms stagger, bars `.grow-x`, columns `.grow-y` (700ms), lines `.draw`. Press feedback `active:scale-[.97]`; errors `.shake`.
- Hover is a background tint only (`hover-row`), cards may lift 2px (`hover-lift`). No pulsing, bouncing or infinite animations, and no orange or coloured stripes on hover (the user explicitly removed them).

## 8. The one "moment" per screen
- Each screen may have **one** rich element; everything else stays quiet. On the Overview it is the "Needs action" card: a deep blue-to-peach dusk gradient (`linear-gradient(160deg, #0d1b45 0%, #1f4f9c 38%, #8fa9c9 66%, #f3b27a 100%)`), white text, a giant number and a "Next up" line.
- Charts follow the dataviz rules: one accent, neutral other series, mono axis labels, direct labels when there are ≤4 series, and a tooltip on hover.

## 9. Copy and language
- Short and specific, no exclamation marks, no hype words, no emoji in the UI. A title names the context ("Overview", "December 2026"), never a greeting.
- Changes say what they compare to ("vs last week"). Hints explain the click: "Open tasks past their due date. Click to list them."
- i18n: English text is the key, and `t('…', { n })` fills placeholders. A `TH` map gives Thai, and a test fails if a literal key has no Thai. Language is a setting, and `<html lang>` follows it.
- Mock data must look real (plausible names, dates and counts), never `[X]` or `123,456`.

## 10. Accessibility and robustness
- Focus ring `focus-visible:ring-2 ring-ring/50` on every custom control. Icon-only buttons have `aria-label` + `title`. Segmented controls use `role="radiogroup"`/`radio`, and switches use `role="switch"`.
- Text contrast ≥ 4.5:1 in both themes (white on vermilion passes; the dark theme uses dark text on its lighter vermilion).
- Layout lessons from this project:
  - Grids holding text use `grid-cols-[minmax(0,1fr)]` or `min-w-0`; long titles `truncate` and chips `shrink-0`. These stop panels from overflowing.
  - `position: sticky` is confined to its parent, so wrap a sticky element in the area it may move in.
  - `overflow-x-clip` on page containers kills 1px horizontal scroll.
  - A zustand selector must never return a new array or object (it loops). Select raw state and derive with `useMemo`.
  - Radix Select, Popover and Dialog stack fine when portaled. Overlays must not cover clickable controls (`pointer-events-none` on decorative overlays).
- Local-first apps show a footer warning plus backup and export (JSON), with a "last backup" stamp that turns amber when stale.

## 11. Done checklist (run every time)
1. `npx tsc -b`, `npm test` and `npm run build` are clean.
2. Playwright screenshots at **1440×900** and **390×800**, in **light and dark**: no console errors, and `document.documentElement.scrollWidth <= innerWidth`.
3. Every new string has Thai. Every icon button has a label.
4. Hover states are tint-only. Exactly one accent use per region. No new colours outside the tokens.
5. Counts are `(n)`, dates are `EEE, d MMM yyyy`, and numbers are tabular.

## Sidebar updates (v31)
- Group nav items with a hairline + gap (primary views | reference views); no group labels in the rail.
- The collapse toggle is a small round icon-only outline button (`size-8`), never a nav row, so it is not clicked by accident.
- Bottom group order: Changelog, Settings, About. Long settings lists drill in to a sub page (back row `‹ Settings`), not accordions. About = app, credit, last 3 versions.
- Grids that hold long text use `grid-cols-[minmax(0,1fr)]`; popups wrap text instead of scrolling sideways.

## Dates and schedules (v32)
- Calendars use `fixedWeeks` (always 6 rows) so a popup never changes height.
- A from/to pair is ONE range field (`RangeField`: first click start, second click end, same day twice = one day), never two date fields.
- Gantt/schedule rows keep text outside the bars: name + mono dates on the left, a time axis with dashed gridlines, a labelled Today line; bars are grey (past), accent (current), outlined (upcoming).

## Project overview anatomy (v33)
Header card tinted with the project colour (stripe + 8% mix) holding description, status control, progress ring, a health pill with its reason and the stacked status bar; then 4 KPI tiles; then paired panels (Next up | Needs attention, Schedule | People, Where the work sits | Recent activity) on a 12-col grid with `minmax(0,1fr)` tracks. Rows are h-9, dates mono right-aligned, one accent only.

## Motion (v34)
Use the `motion` package through `LazyMotion` + `m`, under `MotionConfig reducedMotion="user"`. One spring everywhere: stiffness 520, damping 38 (`SPRING`). Use it for sliding pills (animate x/y/width/height) and for enter/exit of toasts via `AnimatePresence`. Keep CSS for hover, colour and sticky layouts; keep View Transitions for page changes and drag drops. Skip layout animation inside dnd-kit lists.

## Task properties (v35)
Property chips in the task form, in this order: Priority, Start, Due, Project, Environment, Type, Estimate, Assignee. An empty chip is muted and shows its name. Estimates are hours, shown as mono `5h`. Type is a plain word (Feature, Bug, Chore, Research): no coloured badge, since status already owns colour.

## Sidebar sections and calendar (v36)
Sidebar order: Essentials (Overview, Tasks, Calendar, Timeline, Releases), Projects (heading row with `+`, then up to 5 recent projects as colour-dot rows, h-8), then Resources (Contacts, Docs, Tools). Calendar grid: 6 fixed weeks, 1.5rem bars packed with `packRows`, project colour via `.proj-card`, `+N` after 3 rows, today as a filled accent circle, one drop target per day. Moving by drag always shows an Undo toast.

## Reporting page anatomy (v37)
Order: period switch; delivery card (one main chart, two series with legend and end labels, hover crosshair + tooltip; four number tiles beside it); portfolio table (health dot + word, thin progress bar, mono numbers right-aligned); workload as ranked thin bars; risks and decisions as short lists capped at 4 with `+N`; a row of report cards. Series colour: done is the status green, scope stays neutral grey. Use `grid-cols-[minmax(0,1fr)]` on every grid so the page never scrolls sideways.

## Docs list (v38)
One bordered card per group (Pinned first), rows `divide-y`: app icon, title with the short URL under it, type pill, task chips, then 32px icon buttons Pin / Edit / Copy. Links only; say so once in a muted line under the toolbar.

Doc **types** are an editable list (label + colour dot, stored with the data, Other undeletable); the Docs page filters by them with chips and a Manage types dialog.

## Phone capture and sheets (v69)
The round + is Quick add (a Full form button leads to the long form). Bottom sheets anchor to `bottom: 0` and add the keyboard height as padding-bottom, with a 200ms transition, so the sheet fills the gap above the keyboard bar. Page slides are opaque (background on the view-transition pseudo-elements) and never fade.

## Phone motion rules (v70)
Persistent chrome (top bar, tab bar, round +) gets its own `view-transition-name` with `z-index` above the page group, so an opaque sliding page never covers it. Page content does not animate in while the page itself slides (`html[data-vt]`). Fields are at least 16px on touch (unlayered `!important`). Autofocus on touch waits for the sheet slide to end (280ms); dialogs and popovers do not auto-focus on open; never add a second scroll-into-view on top of the browser's own. Popover sheets slide up from the bottom, no zoom.

## Calm full-screen overlays (v77)
Break and Breathe are full-screen overlays: one moving element at most (the breathing circle, cool `--q2-dot` tint), a text cue, a big countdown, Esc or a cross to end, time from `Date.now()`, reduced-motion fallback (fade, not scale). Both log to the changelog.

A companion pet (desktop only) is drawn in code as a 16x16 pixel grid in inline SVG, never as image files: hollow monochrome outline in the text colour so the page shows through like a 90s LCD toy, a 2px halo in the page colour so it stays readable on dark cards, 2 frames at 2 fps, stepped (not eased) movement, a pixel speech bubble in the mono font. It stands on a two-row dithered pixel shadow that stays on the ground when it hops, roams the whole window, and follows the Opacity setting (never below 50%) like the panels. It must stay quiet: no message while a dialog is open or the user types, at most one every 15 to 25 minutes, a cross that silences it, a switch in Settings, still under reduced motion.

## Phone sheets (v71)
Sheets are solid (no blur, no see-through). A Calendar inside a sheet fills the width. Toolbar buttons that carry words on desktop (Print, Excel, Copy) become icon-only with aria-label and title on a phone and stay on the same row as their selector. Dialog footers are one row on a phone.

## People pickers (v66)
Every people field uses one ordered list: Me, then pinned people in their set order, then everyone else A-Z. Pinned rows show a small pin and are never dropped by the six-row limit. New tasks default the assignee to Me.

## Quick add anatomy (v39)
Smart text box (chips drawn behind a transparent textarea: both layers share one wrapping recipe, size the textarea in JS, never `field-sizing`), then a row of 32px property chips that show the current line's value and open a small picker, a collapsed cheatsheet with keycaps, a compact preview (one row per task, neutral chips), and a footer with the `Ctrl Enter` hint. Token colours use theme variables: accent = project, amber = dates, destructive = priority, muted = the rest.

## Form controls by data type (v40)
Free text: `Input`. One of a few fixed values: `Select`. Known values plus new ones (project, team, release, people): `Combobox` (never a browser datalist). Many short values: `TagInput` chips. Many lines: `ListInput`. Number: `Input type=number` (no spinner). Dates: `Calendar` in a popover. Every label + control + hint sits in `Field`. Property buttons are 32px chips grouped by meaning (Schedule, Classification, People). A form inside a popover that sits in a dialog must `stopPropagation` on submit, or it submits the dialog's form too.

## Feature card (v42)
The one highlighted card on a dashboard is solid ink with the accent as a 6px left edge, never a hue-to-hue gradient. It inverts with the theme (`bg-foreground text-background`).

## Button group and glass status bar (v43)
Related icon actions (Duplicate, Edit) join into one `ButtonGroup`: shared borders, outer corners rounded only, each icon-only with `aria-label` and a `Hint` tooltip. A short single-choice set that matters (task status) is a glass capsule: `bg-card/60`, backdrop blur, hairline border, icon over a 10-11px label, and one lens pill that slides to the chosen item and takes its colour. Put it on the same row as the group; secondary badges go on a second line.

## Pinning (v43)
Let the user pin the few items a shortcut list should always show (`pinned` on the project). Order: pinned (A-Z) first, then the most recent up to the usual cap; pins beyond the cap all show.

## Project identity on cards (v44)
Never tint a card, node or bar with the project colour (it reads cheap). Cards stay the normal card colour; the project is a small `ProjectBadge` in its colour in front of the title (max 7rem, ellipsis). Cards show status as a dot plus coloured text (`StatusText`); tables and lists keep the `StatusChip` pill.

## Page panels, pickers and copy text (v45)
Page panels are filled floating cards (`Section card`), never an outline on the page colour; plain outlined Sections are for dialogs. Headers show labelled stats (muted label over value), not a run-on line. A time scale sits in a frame with a tinted label column, row hairlines and a header row. Once a set can grow (releases, projects) pick from one searchable button with a filter, grouped list and previous/next, not a tab row. Text a user copies goes in a read-only `Textarea`, never a bare `pre`.

## Environment pipeline view (v46)
Environments are shown in pipeline order (dev, staging, prod) as filled cards with a state pill, a labelled done count and a stacked bar in the four status colours (never one green bar). A readiness card above lists exactly what blocks the last stage, capped in height and scrollable.

## Keyboard and views (v50)
- A command menu on Ctrl/Cmd+K is a centered dialog (top 16%), one search row, grouped rows (Tasks, Go to, Projects, Views, Actions) with `Kbd` caps on the right and a footer of hints; Enter runs, Esc closes. Single letters (`N`, `C`, `G` + letter, `?`) only work when no input or dialog has focus.
- A **Display** popover (checkboxes) sits beside Filter; saved views are quiet rows under a "Views" label in the sidebar, shown only when at least one exists.

## Links and journal (v51)
- Task links are plain `[[Title]]` text; shown as small `bg-hover` rounded chips (dim and struck through when the target is missing). The `[[` picker is a small popover list under the notes box with a muted "Create ..." last row. The Today page is two floating cards (due, carried over) beside one Journal card.

## Glow, columns and pinned nav (v52)
- The page background carries one radial glow that eases toward the pointer (warm tint in light, calm blue at about 12% in dark, never bright); cards stay opaque. Dark mode swaps the vermilion heat map for the blue `--q2-dot` ramp.
- Table headers are draggable and resizable (right edge), text wraps instead of truncating, and the layout belongs to saved views.
- Sidebar groups collapse with a chevron; children (pinned projects or releases) are indented and show an unpin button on hover. Use the same field names in panel, details and form.
- Table cells never wrap or widen a column: one line, ellipsis at the end, full text in a tooltip; all columns align left. The glow eases slowly (about 3% per frame). A pinned release dot uses Go green, No-go red, grey when unset.

## Rail and panel rules (v55)
- Minimised sidebar = icon rail: logo tile on top is the only expand control (the collapse `<` lives beside the name when open and disappears in the rail); 40px centred items, tooltips on every icon, short centred dividers, pinned children as 32px letter chips.
- One **Opacity** setting drives `--panel-a`; use the `.panel` / `.panel-raised` classes (not `bg-card`) on page panels and floating chrome only. Charts, cards, widgets, bars stay solid.
- Chevrons in a column share one `right-2` position. Resizing a table column updates the `<col>` live; long cells end with an ellipsis.
- Popups (popover, select, dialog, search list) use `.panel-pop` / `.panel-dialog` (opacity from `--panel-a` + blur). Scrollbar track is inset 12px and the thumb has a 3px transparent border so it clears rounded corners.
- Dark mode cards and timeline bars are dark (no near-white cards).
- Light mode floors panel opacity at 60% (`--panel-floor`), dark mode has none. Project swatches are clean mid-tones, not earth tones.
