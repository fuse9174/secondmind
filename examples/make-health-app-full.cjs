#!/usr/bin/env node
/**
 * Builds examples/health-app-full.json: the health-app story from make-health-app.cjs plus extra data so that
 * every screen and edge case has something to show (docs, pinned projects, 14 releases, odd names, every link kind, ...).
 *   node examples/make-health-app-full.cjs
 * Load it with Reports & backup > Restore from JSON, and set the app date to 2026/12/08.
 */
const fs = require('fs')
const path = require('path')
const { build, AS_OF } = require('./make-health-app.cjs')

const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
const ts = (d, h = 9) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`
const d = (o) => addDays(AS_OF, o) // offset from the as-of day

function extend(base) {
  const specs = []
  // o: s status, pri, urg, due, start, est, type, who (assignee), by, ap, proj, env, tags, notes, links, deps (keys), check [[text, done]], log, c/st/w/f (dates), trail
  const add = (key, title, o = {}) => specs.push({ key, title, status: 'backlog', ...o })
  const L = {
    gh: 'https://github.com/healthapp/ios/pull/412', figma: 'https://www.figma.com/file/healthapp/Onboarding-v3', notion: 'https://www.notion.so/healthapp/Sleep-score-notes',
    jira: 'https://healthapp.atlassian.net/browse/HEALTH-231', gdoc: 'https://docs.google.com/document/d/1healthapp/edit', url: 'https://example.com/status', miro: 'https://miro.com/app/board/healthapp',
  }

  // ---- Wearables (empty project is below) and Mobile onboarding revamp (long name)
  add('o1', 'Redesign the first-run flow so consent comes before any HealthKit permission prompt and users can skip optional steps', { s: 'inprogress', proj: 'Mobile onboarding revamp', env: 'dev', pri: 'high', urg: true, due: d(0), start: d(-9), est: 16, type: 'feature', who: 'Priya Nair', by: 'Maya Lindqvist', ap: 'Noor Haddad', tags: ['ux', 'privacy', 'onboarding', 'consent', 'ios', 'research'], links: [L.figma, L.notion, L.gh], check: [['Consent screen copy approved', true], ['Skip path for optional steps', true], ['Permission prompt order', false], ['VoiceOver pass', false]], c: d(-20), st: d(-9) })
  add('o2', 'Onboarding analytics events (no personal data)', { s: 'backlog', proj: 'Mobile onboarding revamp', env: 'dev', pri: 'low', due: d(14), est: 4, type: 'chore', who: 'Marcus Hale', tags: ['analytics'], deps: ['o1'], c: d(-12) })
  add('o3', 'Usability test of the new first-run flow', { s: 'backlog', proj: 'Mobile onboarding revamp', pri: 'high', due: d(21), est: 12, type: 'research', who: 'Priya Nair', by: 'Maya Lindqvist', deps: ['o1'], c: d(-12), log: [{ d: d(-6), text: 'Do we need 8 or 12 participants?', kind: 'question', resolved: false }] })
  add('o4', 'Ship the new first-run flow to 10% of TestFlight users', { s: 'backlog', proj: 'Mobile onboarding revamp', env: 'staging', pri: 'high', due: d(28), est: 2, type: 'chore', who: 'Kenji Sato', deps: ['o2', 'o3'], ap: 'Tomas Weber', c: d(-12) })
  add('o5', 'Retire the old welcome carousel', { s: 'backlog', proj: 'Mobile onboarding revamp', pri: 'low', est: 0.5, type: 'chore', who: 'Kenji Sato', deps: ['o4'], c: d(-12) })

  // ---- Urgent override cases, quadrants, due windows (iOS App, Backend, Launch)
  add('u1', 'Fix crash when HealthKit returns no sleep samples', { s: 'inprogress', proj: 'iOS App', env: 'prod', pri: 'high', urg: true, due: d(30), start: d(-2), est: 3, type: 'bug', who: 'Kenji Sato', by: 'Sofia Rossi', tags: ['bug', 'crash'], notes: 'Marked urgent by hand: due date is far away but the crash is in production.\nSeen on iOS 17.4 only.', c: d(-3), st: d(-2) })
  add('u2', 'Review the privacy nutrition label', { s: 'backlog', proj: 'Compliance', env: 'prod', pri: 'high', urg: false, due: d(1), est: 2, type: 'chore', who: 'Noor Haddad', ap: 'Rachel Kim', tags: ['privacy', 'apple'], notes: 'Due tomorrow but deliberately not urgent: the label cannot change before review.', c: d(-5) })
  add('u3', 'Sleep score copy review', { s: 'backlog', proj: 'Insights', env: 'dev', pri: 'high', due: d(2), est: 1, type: 'chore', who: 'Marcus Hale', by: 'Dr. Amara Singh', tags: ['insights'], c: d(-4) })
  add('u4', 'Weekly insights email template', { s: 'backlog', proj: 'Insights', env: 'dev', pri: 'low', due: d(2), est: 3, type: 'feature', who: 'Marcus Hale', tags: ['insights', 'email'], c: d(-4) })
  add('u5', 'Collect crash-free session numbers', { s: 'backlog', proj: 'QA and Beta', env: 'staging', pri: 'low', due: d(45), est: 2, type: 'research', who: 'Sofia Rossi', tags: ['metrics'], c: d(-3) })
  add('u6', 'Triage new TestFlight feedback', { s: 'backlog', proj: 'QA and Beta', env: 'staging', c: d(0), who: 'Sofia Rossi', est: 1, type: 'chore', notes: 'To sort: no priority yet.' })
  add('u7', 'Quick idea: Apple Watch complication', { s: 'backlog', proj: 'Wearables', c: d(-1), tags: ['watch'] })
  add('u8', 'Standing task with no project, environment or dates', { s: 'backlog', c: d(-30) })
  add('u9', 'Order team lunch for the beta kickoff', { s: 'backlog', pri: 'low', due: d(3), c: d(-1), who: 'Owen Price', by: 'Jonas Berg', est: 0 })
  add('u10', 'Task of an unconfigured project', { s: 'inprogress', proj: 'Partner API', env: 'uat', pri: 'low', due: d(10), start: d(-1), est: 5, type: 'feature', who: 'Lena Okafor', tags: ['api'], c: d(-2), st: d(-1) })
  add('u11', 'Hotfix: sync loop on slow networks', { s: 'inprogress', proj: 'Hotfixes', env: 'hotfix', pri: 'high', urg: true, due: d(3), start: d(-1), est: 6, type: 'bug', who: 'Lena Okafor', by: 'Sofia Rossi', tags: ['bug', 'sync', 'hotfix'], links: [L.jira], c: d(-1), st: d(-1) })
  add('u12', 'Hotfix verification on the qa environment', { s: 'backlog', proj: 'Hotfixes', env: 'qa', pri: 'high', due: d(2), est: 2, type: 'chore', who: 'Sofia Rossi', deps: ['u11'], c: d(-1) })

  // ---- Overdue by 1 day and by 60 days; start without due; due without start
  add('v1', 'Update the data-processing agreement for the new analytics vendor', { s: 'inprogress', proj: 'Compliance', env: 'prod', pri: 'high', due: d(-1), start: d(-6), est: 6, type: 'chore', who: 'Rachel Kim', by: 'Noor Haddad', tags: ['legal', 'privacy'], c: d(-8), st: d(-6) })
  add('v2', 'Backfill sleep data for beta users after the schema change', { s: 'inprogress', proj: 'Backend', env: 'staging', pri: 'high', due: d(-60), start: d(-75), est: 24, type: 'chore', who: 'Lena Okafor', tags: ['data', 'migration'], notes: 'Long overdue: blocked on the vendor export.', c: d(-80), st: d(-75) })
  add('v3', 'Exploratory: sleep staging from heart-rate variability', { s: 'inprogress', proj: 'Insights', env: 'dev', pri: 'low', start: d(-14), est: 40, type: 'research', who: 'Marcus Hale', tags: ['research', 'ml'], c: d(-15), st: d(-14) })
  add('v4', 'Plan the 1.0 launch webinar', { s: 'backlog', proj: 'Launch', pri: 'low', due: d(90), est: 4, type: 'chore', who: 'Jonas Berg', c: d(-5) })

  // ---- Waiting: fresh, stale 14 days, stale 40 days, with trail
  add('w1', 'Waiting for legal reply on the medical-claims wording', { s: 'waiting', proj: 'Compliance', env: 'prod', pri: 'high', due: d(10), start: d(-5), est: 3, type: 'chore', who: 'Noor Haddad', by: 'Maya Lindqvist', ap: 'Rachel Kim', tags: ['legal', 'apple'], c: d(-6), st: d(-5), w: d(-1) })
  add('w2', 'Waiting for Apple to answer the entitlement request', { s: 'waiting', proj: 'iOS App', env: 'prod', pri: 'high', due: d(20), start: d(-30), est: 2, type: 'chore', who: 'Kenji Sato', tags: ['apple'], links: [L.url], log: [{ d: d(-14), text: 'Which entitlement do we need for background delivery?', kind: 'question', resolved: true, answer: 'HealthKit background delivery, plus Background Modes.', an: d(-10) }], c: d(-31), st: d(-30), w: d(-14) })
  add('w3', 'Waiting for the clinical advisor to sign off the sleep score wording', { s: 'waiting', proj: 'Insights', env: 'dev', pri: 'low', est: 1, type: 'chore', who: 'Marcus Hale', by: 'Dr. Amara Singh', tags: ['clinical'], c: d(-45), st: d(-42), w: d(-40), trail: [[d(-45), 'Created'], [d(-42), 'Backlog → In progress'], [d(-40), 'In progress → Waiting'], [d(-33), 'Waiting → In progress'], [d(-32), 'In progress → Waiting']] })

  // ---- Dependency chain of four, a task that blocks two, a done dependency, a blocked task
  add('c1', 'Define the HealthKit data types we read', { s: 'done', proj: 'iOS App', env: 'dev', pri: 'high', due: d(-40), start: d(-55), f: d(-41), est: 4, type: 'research', who: 'Kenji Sato', tags: ['healthkit'], c: d(-58), st: d(-55) })
  add('c2', 'Implement the HealthKit reader', { s: 'done', proj: 'iOS App', env: 'dev', pri: 'high', due: d(-25), start: d(-38), f: d(-24), est: 12, type: 'feature', who: 'Kenji Sato', deps: ['c1'], tags: ['healthkit'], c: d(-58), st: d(-38) })
  add('c3', 'Map HealthKit samples to the sync schema', { s: 'inprogress', proj: 'iOS App', env: 'dev', pri: 'high', due: d(7), start: d(-5), est: 8, type: 'feature', who: 'Kenji Sato', deps: ['c2'], tags: ['healthkit', 'sync'], check: [['Sleep', true], ['Heart rate', true], ['Steps', false], ['Workouts', false], ['Mindfulness', false]], c: d(-20), st: d(-5) })
  add('c4', 'Upload mapped samples with retry', { s: 'backlog', proj: 'iOS App', env: 'staging', pri: 'high', due: d(18), est: 10, type: 'feature', who: 'Kenji Sato', deps: ['c3'], tags: ['sync'], c: d(-20) })
  add('c5', 'Show the upload status in settings', { s: 'backlog', proj: 'iOS App', env: 'staging', pri: 'low', due: d(24), est: 6, type: 'feature', who: 'Priya Nair', deps: ['c4'], tags: ['ux', 'sync'], c: d(-20) })
  add('c6', 'Alert on upload failures', { s: 'backlog', proj: 'iOS App', env: 'prod', pri: 'low', due: d(30), est: 4, type: 'chore', who: 'Lena Okafor', deps: ['c4'], tags: ['monitoring'], c: d(-20) })

  // ---- Checklists and logs: all done, 12 items, empty, decisions and notes
  add('k1', 'App Store submission checklist', { s: 'inprogress', proj: 'Launch', env: 'prod', pri: 'high', due: d(60), start: d(-3), est: 6, type: 'chore', who: 'Jonas Berg', ap: 'Tomas Weber', tags: ['release', 'apple'], check: [['Screenshots 6.7"', true], ['Screenshots 5.5"', true], ['Preview video', false], ['Privacy policy URL', true], ['Support URL', true], ['Age rating', false], ['Review notes', false], ['Test account', false], ['Export compliance', true], ['Keywords', false], ['Promo text', false], ['What is new text', false]], c: d(-6), st: d(-3) })
  add('k2', 'Close the closed-beta feedback round', { s: 'done', proj: 'QA and Beta', env: 'staging', pri: 'low', due: d(-3), start: d(-20), f: d(-4), est: 6, type: 'chore', who: 'Sofia Rossi', check: [['Summary written', true], ['Top 5 fixed or planned', true], ['Testers thanked', true]], log: [{ d: d(-8), text: 'Keep the beta open to everyone who asked.', kind: 'decision' }, { d: d(-6), text: 'Two testers asked for a dark mode.', kind: 'note' }], c: d(-22), st: d(-20) })
  add('k3', 'Review the accessibility labels', { s: 'inprogress', proj: 'Accessibility', env: 'dev', pri: 'high', due: d(1), start: d(-4), est: 8, type: 'chore', who: 'Priya Nair', tags: ['a11y', 'ios'], log: [{ d: d(-2), text: 'Do charts need a text alternative?', kind: 'question', resolved: false }, { d: d(-1), text: 'Is Dynamic Type tested at the largest size?', kind: 'question', resolved: false }], c: d(-6), st: d(-4) })

  // ---- Titles and tags: Thai, emoji, quotes, a very long tag
  add('t1', 'ทดสอบการแจ้งเตือนการนอนหลับ (แจ้งเตือนก่อนนอน 30 นาที)', { s: 'inprogress', proj: 'Insights', env: 'dev', pri: 'low', due: d(9), start: d(-2), est: 3, type: 'feature', who: 'Marcus Hale', tags: ['i18n'], c: d(-3), st: d(-2) })
  add('t2', 'Fix the "Good night" greeting 🌙 for users in UTC+14', { s: 'backlog', proj: 'iOS App', env: 'dev', pri: 'low', due: d(35), est: 1, type: 'bug', who: 'Kenji Sato', tags: ['bug', 'i18n', 'a-very-long-tag-name-that-should-be-truncated-by-the-chip'], c: d(-2) })
  add('t3', 'Alt text for charts', { s: 'backlog', proj: 'Accessibility', pri: 'low', due: d(40), est: 4, type: 'feature', who: 'Priya Nair', tags: ['a11y', 'ux', 'charts', 'ios', 'i18n', 'docs'], links: [L.gdoc, L.miro, L.gh, L.jira], c: d(-2) })

  // ---- Done: early, on time, late, same-day, never started, an assignee with many tasks
  add('f1', 'Finish the sleep chart a week early', { s: 'done', proj: 'Insights', env: 'dev', pri: 'high', due: d(-3), start: d(-20), f: d(-10), est: 16, type: 'feature', who: 'Marcus Hale', tags: ['insights'], c: d(-24), st: d(-20) })
  add('f2', 'Ship the heart-rate card on the due day', { s: 'done', proj: 'Insights', env: 'dev', pri: 'high', due: d(-12), start: d(-22), f: d(-12), est: 12, type: 'feature', who: 'Marcus Hale', c: d(-26), st: d(-22) })
  add('f3', 'Dark mode for the settings page, two weeks late', { s: 'done', proj: 'iOS App', env: 'dev', pri: 'low', due: d(-30), start: d(-28), f: d(-16), est: 6, type: 'feature', who: 'Priya Nair', c: d(-32), st: d(-28) })
  add('f4', 'Fix the typo in the consent screen', { s: 'done', proj: 'Compliance', env: 'prod', pri: 'low', est: 0.5, type: 'bug', who: 'Noor Haddad', f: d(-9), c: d(-9) })
  add('f5', 'Straight to done: confirm the TestFlight group names', { s: 'done', proj: 'QA and Beta', est: 0.5, type: 'chore', who: 'Sofia Rossi', f: d(-2), c: d(-8) })
  for (let i = 1; i <= 10; i++) add('m' + i, `Weekly beta triage, week ${i + 20}`, { s: i < 8 ? 'done' : 'inprogress', proj: 'QA and Beta', env: 'staging', pri: 'low', due: d(-7 * (10 - i)), start: d(-7 * (10 - i) - 2), f: i < 8 ? d(-7 * (10 - i)) : undefined, est: 3, type: 'chore', who: 'Sofia Rossi', by: 'Maya Lindqvist', tags: ['beta'], c: d(-7 * (10 - i) - 3), st: d(-7 * (10 - i) - 2) })

  // ---- Release warning cases: after-deploy due, outside dependency, UAT not started, no environment
  add('r1', 'Localise the app to Thai', { s: 'inprogress', proj: 'Localisation', env: 'staging', pri: 'high', due: d(40), start: d(-6), est: 24, type: 'feature', who: 'Priya Nair', tags: ['i18n'], c: d(-10), st: d(-6) })
  add('r2', 'Localise the store listing', { s: 'backlog', proj: 'Localisation', pri: 'low', due: d(-2), est: 4, type: 'chore', who: 'Jonas Berg', deps: ['r1'], tags: ['i18n', 'marketing'], c: d(-10) })
  add('r3', 'Translate push notification copy', { s: 'backlog', proj: 'Localisation', env: 'dev', pri: 'low', due: d(3), est: 3, type: 'chore', who: 'Jonas Berg', deps: ['r1'], c: d(-10) })

  const idOf = Object.fromEntries(specs.map((x, i) => [x.key, 'hx-' + String(i + 1).padStart(2, '0')]))
  const hist = (x) => {
    if (x.trail) return x.trail.map(([at, text]) => ({ at: ts(at), text }))
    const h = [{ at: ts(x.c), text: 'Created' }]
    if (x.st) h.push({ at: ts(x.st), text: 'Backlog → In progress' })
    if (x.w) h.push({ at: ts(x.w), text: `${x.st ? 'In progress' : 'Backlog'} → Waiting` })
    if (x.f) h.push({ at: ts(x.f, 17), text: x.st ? 'In progress → Done' : 'Backlog → Done' })
    for (const l of x.log ?? []) h.push({ at: ts(l.d, 12), text: l.text, ...(l.kind && { kind: l.kind }), ...(l.resolved !== undefined && { resolved: l.resolved }), ...(l.answer && { answer: l.answer, answeredAt: ts(l.an, 12) }) })
    return h.sort((a, b) => a.at.localeCompare(b.at))
  }
  const tasks = specs.map((x) => ({
    id: idOf[x.key], title: x.title, notes: x.notes ?? '', status: x.s, priority: x.pri ?? '', urgent: x.urg ?? null, due: x.due ?? '',
    dependsOn: (x.deps ?? []).map((k) => idOf[k]), links: x.links ?? [], project: x.proj ?? '', env: x.env ?? '', tags: x.tags ?? [],
    createdAt: ts(x.c), startedAt: x.st ? ts(x.st) : '', waitingAt: x.w ? ts(x.w) : '', finishedAt: x.f ? ts(x.f, 17) : '',
    history: hist(x), stakeholder: x.by ?? '', approver: x.ap ?? '', start: x.start ?? '', estimate: x.est ?? null, type: x.type ?? '', assignee: x.who ?? '',
    checklist: (x.check ?? []).map(([text, done], i) => ({ id: `${idOf[x.key]}-c${i + 1}`, text, done })),
  }))
  // a done task may not depend on an open one
  const byId = new Map(tasks.map((t) => [t.id, t]))
  for (const t of tasks) if (t.status === 'done') t.dependsOn = t.dependsOn.filter((id) => byId.get(id)?.status === 'done')

  const proj = (color, description, status, release, pinned) => ({ color, description, status, release, ...(pinned && { pinned: true }) })
  const projects = {
    ...base.projects,
    'iOS App': { ...base.projects['iOS App'], pinned: true },
    Launch: { ...base.projects.Launch, pinned: true },
    'Mobile onboarding revamp': proj('#7a4a8c', 'First-run flow, consent order and onboarding analytics', 'active', 'v0.9 Public beta'),
    Wearables: proj('#0f766e', 'Apple Watch: no tasks yet, kept for the roadmap', 'planned', ''),
    Accessibility: proj('#5c7a62', 'VoiceOver, Dynamic Type and chart alternatives', 'active', 'v0.7 Accessibility'),
    Localisation: proj('#8a5a3c', 'Thai and German app and store listing', 'active', 'v0.8 Localisation'),
    Hotfixes: proj('#b4476b', 'Production fixes outside the normal schedule', 'active', 'v0.9.1 Hotfix'),
    Telemetry: proj('#64748b', 'Crash and usage reporting without personal data', 'done', 'v2.0 Platform'), // release without a saved config
  }

  const phase = (n, name, start, end) => ({ id: `hp${n}`, name, start, end })
  const ap = (n, label, done) => ({ id: `ha${n}`, label, done })
  const rel = (deployDate, phases, approvals, rollback, go, closedAt) => ({ deployDate, phases, approvals, rollback, go, closedAt })
  const releases = {
    ...base.releases,
    'v0.2 Closed alpha': rel('2026-07-06', [phase(1, 'Internal alpha', '2026-07-06', '2026-07-31')], [ap(1, 'Product owner', true), ap(2, 'QA sign-off', true)], 'Disable the alpha flag in TestFlight.', 'go', '2026-07-31'),
    'v0.3 Prototype': rel('2026-05-04', [], [], '', '', '2026-05-29'),
    'v0.4 Hardening': rel(d(4), [phase(2, 'Code freeze', d(-2), d(-2)), phase(3, 'UAT', d(-1), d(3))], [ap(3, 'Product owner', true), ap(4, 'QA sign-off', false), ap(5, 'Security review', false), ap(6, 'Privacy officer', true), ap(7, 'Legal', false), ap(8, 'Clinical advisor', false)], 'Roll back to build 0.3.9 and keep the sync schema; the migration is reversible for 14 days.', 'nogo', ''),
    'v0.6 Wearables beta': rel('', [phase(4, 'UAT', '', '')], [], '', '', ''),
    'v0.7 Accessibility': rel(d(1), [phase(5, 'UAT', d(-4), d(0))], [ap(9, 'Accessibility lead', false), ap(10, 'QA sign-off', false)], 'Re-enable the previous accessibility labels (config flag a11y_v2).', '', ''),
    'v0.8 Localisation': rel(d(0), [phase(6, 'UAT', d(-6), d(-1)), phase(7, 'Deployment window', d(0), d(0))], [ap(11, 'Translator review', true)], '', 'go', ''),
    'v0.9.1 Hotfix': rel(d(-1), [], [ap(12, 'QA sign-off', true)], 'Re-submit build 0.9.0.', 'go', ''),
    'v1.0.1 Patch': rel(d(3), [phase(8, 'Review window', d(-5), d(2))], [ap(13, 'Product owner', false)], 'Release the previous binary from App Store Connect.', '', ''),
    'v1.1 Android': rel('2027-06-30', [phase(9, 'Health Connect spike', '2027-04-05', '2027-04-30'), phase(10, 'Build', '2027-05-03', '2027-06-11'), phase(11, 'Beta', '2027-06-14', '2027-06-25')], [], '', '', ''),
  }

  const contact = (role, team, email, phone) => ({ role, team, email, phone })
  const contacts = {
    ...base.contacts,
    'Aiko Tanaka': contact('Senior iOS engineer, HealthKit and watchOS integration, on loan from the platform team for the beta', 'Engineering', 'aiko.tanaka@example.com', '+81 80 9876 5432'),
    'Gwen Park': contact('Site reliability engineer', 'Operations', '', ''),
    'Ravi Menon': contact('', '', '', ''),
    'Elena Petrova': contact('Data protection consultant', 'External', 'elena@example.com', ''),
    'Chidi Eze': contact('Support lead', 'Support', '', '+234 802 345 6789'),
    'Sam Doe': contact('', '', 'sam.doe@example.com', ''),
  }

  const doc = (title, type, project, pinned, addedAt) => ({ title, type, project, pinned, addedAt })
  const docs = {
    'https://www.notion.so/healthapp/Product-spec-v1': doc('Product spec v1', 'spec', 'Discovery', true, '2026-04-06T09:00:00.000Z'),
    'https://www.notion.so/healthapp/Sleep-score-spec': doc('Sleep score spec', 'spec', 'Insights', false, '2026-09-14T09:00:00.000Z'),
    'https://www.figma.com/file/healthapp/Design-system': doc('Design system and tokens', 'design', 'Design', true, '2026-05-22T09:00:00.000Z'),
    'https://www.figma.com/file/healthapp/Onboarding-v3': doc('Onboarding v3 flows', 'design', 'Mobile onboarding revamp', false, '2026-11-20T09:00:00.000Z'),
    'https://github.com/healthapp/ios/pull/412': doc('PR 412: HealthKit reader refactor', 'pr', 'iOS App', false, '2026-11-28T09:00:00.000Z'),
    'https://github.com/healthapp/backend/pull/88': doc('PR 88: Sync API v1', 'pr', 'Backend', false, '2026-08-07T09:00:00.000Z'),
    'https://docs.google.com/document/d/1healthapp-meeting-0302': doc('Kickoff meeting notes', 'meeting', 'Discovery', false, '2026-03-02T09:00:00.000Z'),
    'https://docs.google.com/document/d/1healthapp-meeting-1124': doc('Beta retro, 24 Nov', 'meeting', 'QA and Beta', true, '2026-11-24T09:00:00.000Z'),
    'https://docs.google.com/document/d/1healthapp-privacy': doc('Privacy policy draft with the full list of data we collect, why we collect it and how long we keep it', 'other', 'Compliance', false, '2026-08-28T09:00:00.000Z'),
    'https://example.com/apple-review-guidelines': doc('Apple review guidelines: health apps', 'other', '', false, '2026-10-02T09:00:00.000Z'),
    'https://example.com/hipaa-faq': doc('HIPAA FAQ', 'other', 'Compliance', false, '2026-03-20T09:00:00.000Z'),
    'https://www.notion.so/healthapp/Launch-plan': doc('Launch plan', 'spec', 'Launch', false, '2026-12-01T09:00:00.000Z'),
    'https://www.notion.so/healthapp/Hotfix-runbook': doc('Hotfix runbook', 'other', 'Hotfixes', false, '2026-12-07T09:00:00.000Z'),
    'https://www.notion.so/healthapp/Wearables-ideas': doc('Wearables ideas', 'design', 'Wearables', false, '2026-12-05T09:00:00.000Z'),
  }

  return { tasks: [...base.tasks, ...tasks], releases, projects, contacts, docs }
}

module.exports = { extend }

if (require.main === module) {
  const data = extend(build())
  fs.writeFileSync(path.join(__dirname, 'health-app-full.json'), JSON.stringify(data, null, 2) + '\n')
  console.log(`${data.tasks.length} tasks, ${Object.keys(data.projects).length} projects, ${Object.keys(data.releases).length} releases, ${Object.keys(data.contacts).length} contacts, ${Object.keys(data.docs).length} docs (as of ${AS_OF})`)
}
