#!/usr/bin/env node
/**
 * Builds examples/sample-tasks.json: a backup (tasks, releases, projects, contacts) that exercises every screen and edge case.
 * Dates are offsets from a day, so overdue / today / this-week cases stay true:
 *   node examples/make-sample.cjs [yyyy-MM-dd]      (default: today)
 * Load it with Reports & backup > Restore from JSON.
 */
const fs = require('fs')
const path = require('path')

function build(today = new Date().toISOString().slice(0, 10)) {
  const T0 = Date.parse(today + 'T00:00:00Z')
  const day = (o) => new Date(T0 + o * 864e5).toISOString().slice(0, 10)
  const ts = (o, h = 9) => new Date(T0 + o * 864e5 + h * 36e5).toISOString()
  const specs = []
  // o: pri high|low, urg, due (offset), proj, env, tags, c/s/w/f (offsets), notes, links, deps, check [[text, done]], log [{o,text,kind,resolved,answer}], trail (full history), by (requested by), ap (approver)
  const add = (key, title, status, o = {}) => specs.push({ key, title, status, ...o })

  // ---- Backlog: every quadrant, To sort, due windows, urgent overrides
  add('b_sort', 'Draft Q1 roadmap', 'backlog', { proj: 'Personal', c: -3 })
  add('b_q4', 'Plan team offsite', 'backlog', { pri: 'low', due: 30, proj: 'Personal', c: -2, by: 'Finn Olsen' })
  add('b_q4b', 'Fix typo on pricing page', 'backlog', { pri: 'low', due: 2, proj: 'Website', env: 'prod', tags: ['copy'], c: -1 })
  add('b_q2', 'Add dark mode to settings screen', 'backlog', { pri: 'high', due: 14, proj: 'Mobile app', env: 'dev', tags: ['ui'], c: -12, by: 'Bo Chen', ap: 'Ana Reyes' })
  add('b_q1', 'Renew domain certificates', 'backlog', { pri: 'high', due: 1, proj: 'Infra', env: 'prod', tags: ['ops', 'security'], c: -9, links: ['https://letsencrypt.org/docs/'], ap: 'Elif Kaya' })
  add('b_q1_over', 'Send expense report', 'backlog', { pri: 'high', due: -3, proj: 'Personal', c: -14, notes: 'Overdue and still open: counts as urgent automatically.', by: 'Carla Diaz' })
  add('b_q1_force', 'Audit npm dependencies', 'backlog', { pri: 'high', urg: true, due: 40, proj: 'Billing API', env: 'staging', tags: ['security', 'deps', 'audit', 'quarterly'], c: -20, log: [{ o: -15, text: 'Urgent Auto → Yes' }], ap: 'Ana Reyes' })
  add('b_q3', 'Update onboarding email copy', 'backlog', { pri: 'low', urg: false, due: 1, proj: 'Website', env: 'prod', tags: ['copy'], c: -4, log: [{ o: -3, text: 'Urgent Auto → No' }], by: 'Bo Chen' })
  add('b_q3b', 'Reply to partner survey', 'backlog', { pri: 'low', urg: true, due: 20, proj: 'Partner Portal', c: -3, by: 'Hiro Tanaka' })
  add('b_long', 'Investigate why the nightly export sometimes finishes twice and produces duplicate rows in the analytics warehouse for EU customers only', 'backlog', { pri: 'low', due: 18, proj: 'Analytics', env: 'prod', tags: ['bug', 'data', 'investigation'], c: -7, notes: 'Repro: run the export twice within 5 minutes.\nCheck the scheduler lock first.\nThen the retry policy.\n\nSee the incident doc for the timeline.', by: 'Dev Patel' })
  add('b_links', 'Explore offline sync for the mobile app', 'backlog', { pri: 'low', proj: 'Mobile app', env: 'dev', tags: ['research', 'sync', 'idea'], c: -30, links: ['https://github.com/acme/mobile/issues/412', 'https://acme.atlassian.net/browse/MOB-88', 'https://www.notion.so/acme/Offline-sync-3f2a', 'https://www.figma.com/file/abc/Offline', 'https://miro.com/app/board/uXjVPlan01=/', 'https://docs.google.com/document/d/1abc/edit', 'see the wiki page "Offline"', 'javascript:alert(1)'] })
  add('b_thai', 'เตรียมเอกสารสำหรับประชุมไตรมาส', 'backlog', { pri: 'high', due: 6, proj: 'Support', tags: ['เอกสาร', 'ประชุม'], c: -2, by: 'สมชาย ใจดี', notes: 'รวบรวมตัวเลขจากทีมก่อนวันศุกร์' })
  add('b_week', 'Write migration guide', 'backlog', { due: 9, proj: 'Billing API', tags: ['docs'], c: -5, by: 'Carla Diaz' })
  add('b_next', 'Research invoice PDF libraries', 'backlog', { due: 20, proj: 'Billing API', env: 'dev', tags: ['research', 'billing'], c: -6, notes: 'Compare pdf-lib, pdfmake and a headless browser.\nPrice and bundle size matter most.' })
  add('b_far', 'Plan 2027 hiring', 'backlog', { pri: 'low', due: 120, proj: 'Personal', c: -1 })
  add('b_noenv', 'Update runbook for rollbacks', 'backlog', { pri: 'low', due: 5, proj: 'Billing API', tags: ['docs', 'ops'], c: -4 })
  add('b_after', 'Backfill March invoices', 'backlog', { pri: 'high', due: 25, proj: 'Billing API', env: 'prod', tags: ['billing'], c: -8, notes: 'Due after the v2.4 deploy date.' })

  // ---- Dependencies (same project only)
  add('ch1', 'Provision staging cluster', 'inprogress', { pri: 'high', due: 3, proj: 'Infra', env: 'staging', tags: ['infra', 'k8s'], c: -50, s: -40 })
  add('ch2', 'Migrate DB to Postgres 16', 'inprogress', { pri: 'high', due: 6, proj: 'Infra', env: 'staging', tags: ['database', 'migration'], c: -25, s: -7, deps: ['ch1'], ap: 'Elif Kaya' })
  add('ch3', 'Run load test on new DB', 'backlog', { pri: 'high', due: 12, proj: 'Infra', env: 'staging', tags: ['database', 'perf'], c: -10, deps: ['ch2'] })
  add('ch4', 'Cut over production traffic', 'backlog', { pri: 'high', due: 20, proj: 'Infra', env: 'prod', tags: ['database'], c: -9, deps: ['ch3'], by: 'Elif Kaya' })
  add('d_schema', 'Design refund data schema', 'done', { pri: 'high', due: -20, proj: 'Billing API', env: 'dev', tags: ['api', 'design'], c: -40, s: -32, f: -22, notes: 'Agreed with finance: refunds are append-only.', by: 'Carla Diaz' })
  add('d_auth', 'Add refund permission scope', 'done', { pri: 'low', proj: 'Billing API', env: 'dev', tags: ['api', 'security'], c: -30, s: -25, f: -14 })
  add('i1', 'Implement refund endpoint', 'inprogress', { pri: 'high', due: 2, proj: 'Billing API', env: 'dev', tags: ['api', 'payments'], c: -22, s: -6, deps: ['d_schema', 'd_auth'], notes: 'POST /refunds\n- idempotency key required\n- partial refunds allowed', links: ['https://github.com/acme/billing/pull/231', 'https://example.com/spec'], by: 'Carla Diaz', ap: 'Ana Reyes', check: [['Idempotency key', true], ['Partial refunds', true], ['Audit log entry', false], ['Docs updated', false]] })
  add('w_block', 'Stripe webhook secret rotation', 'waiting', { pri: 'high', due: 2, proj: 'Billing API', env: 'staging', tags: ['payments', 'security'], c: -10, s: -4, w: -3, deps: ['i1'], ap: 'Ana Reyes' })
  add('ready', 'Write refund runbook', 'backlog', { pri: 'low', due: 15, proj: 'Billing API', env: 'prod', tags: ['docs'], c: -5, deps: ['d_auth'] })
  add('sc0', 'Finalize API contract with partners', 'inprogress', { pri: 'high', due: 10, proj: 'Partner Portal', env: 'dev', tags: ['api', 'partner'], c: -12, s: -3, by: 'Hiro Tanaka' })
  add('sc1', 'Publish partner SDK', 'backlog', { pri: 'high', due: 3, proj: 'Partner Portal', env: 'prod', tags: ['sdk'], c: -6, deps: ['sc0'], notes: 'Conflict on purpose: due before the task it waits on.' })
  add('dc1', 'Collect data requirements', 'done', { pri: 'high', due: -40, proj: 'Data Platform', tags: ['data'], c: -60, s: -55, f: -42, by: 'Bo Chen' })
  add('dc2', 'Choose warehouse vendor', 'done', { pri: 'high', due: -25, proj: 'Data Platform', tags: ['data', 'decision'], c: -45, s: -40, f: -26, deps: ['dc1'] })
  add('dc3', 'Sign vendor contract', 'done', { pri: 'low', due: -15, proj: 'Data Platform', tags: ['vendor'], c: -30, s: -28, f: -16, deps: ['dc2'], ap: 'Carla Diaz' })
  add('dp_open', 'Draft data model v1', 'inprogress', { pri: 'high', due: 22, proj: 'Data Platform', tags: ['data', 'design'], c: -8, s: -2, deps: ['dc3'] })

  // ---- In progress
  add('i2', 'Checkout page redesign', 'inprogress', { pri: 'high', due: 5, proj: 'Website', env: 'staging', tags: ['ui', 'conversion'], c: -18, s: -9, log: [{ o: -8, text: 'Due none → ' + day(5) }], check: [['Wireframes', true], ['Review with design', true], ['Mobile layout', true]], by: 'Bo Chen' })
  add('i3', 'Push notification permission flow', 'inprogress', { pri: 'high', due: 0, proj: 'Mobile app', env: 'prod', tags: ['ios', 'android'], c: -11, s: -4, ap: 'Ana Reyes' })
  add('i5', 'Write API rate-limit docs', 'inprogress', { pri: 'low', due: 6, proj: 'Billing API', env: 'dev', tags: ['docs'], c: -9, s: -2 })
  add('i6', 'Fix flaky login test', 'inprogress', { pri: 'low', due: -2, proj: 'Mobile app', env: 'dev', tags: ['tests'], c: -16, s: -12, log: [{ o: -10, text: 'Reproduces only on CI, never locally.', kind: 'note' }] })
  add('i7', 'Set up error alerting', 'inprogress', { pri: 'high', due: 8, proj: 'Infra', env: 'prod', tags: ['monitoring'], c: -13, s: -3, check: [['Pick tool', true], ['Alert rules', false], ['On-call routing', false]], ap: 'Elif Kaya' })
  add('i8', 'Blog post: launch notes', 'inprogress', { pri: 'low', urg: true, due: 25, proj: 'Website', tags: ['blog', 'marketing'], c: -10, s: -1 })
  add('i9', 'Quarterly budget review', 'inprogress', { pri: 'high', proj: 'Personal', tags: ['finance'], c: -25, s: -7, by: 'Carla Diaz', ap: 'Carla Diaz' })
  add('i10', 'Refactor auth middleware', 'inprogress', { pri: 'high', due: 3, proj: 'Billing API', env: 'dev', tags: ['refactor', 'security'], c: -15, s: -5, check: [['Extract session store', true], ['Add tests', true], ['Remove legacy path', true]] })
  add('i11', 'Accessibility pass on forms', 'inprogress', { pri: 'low', due: 4, proj: 'Website', env: 'staging', tags: ['a11y'], c: -8, s: -2 })
  add('i12', 'Prepare demo for investors', 'inprogress', { pri: 'high', urg: true, due: 1, proj: 'Website', env: 'prod', tags: ['demo'], c: -5, s: -1, log: [{ o: -2, text: 'Priority None → High' }], by: 'Bo Chen' })
  add('i13', 'Spike: GraphQL gateway', 'inprogress', { proj: 'Billing API', env: 'dev', tags: ['spike'], c: -50, s: -40, notes: 'Stale on purpose: started 40 days ago.', log: [{ o: -30, text: 'Which auth scheme should the gateway use?', kind: 'question', resolved: false }] })
  add('i14', 'Analytics dashboard v2', 'inprogress', { pri: 'low', due: 16, proj: 'Analytics', env: 'staging', tags: ['dashboard', 'data'], c: -14, s: -6, by: 'Dev Patel' })
  add('i15', 'Support macro library', 'inprogress', { pri: 'low', due: 11, proj: 'Support', tags: ['support'], c: -9, s: -4, by: 'สมชาย ใจดี' })

  // ---- Waiting: recent, stale, full back-and-forth trail
  add('w1', 'Waiting on legal: terms update', 'waiting', { pri: 'high', due: 7, proj: 'Website', env: 'prod', tags: ['legal'], c: -26, s: -22, w: -16, links: ['https://example.com/terms-draft'], by: 'Bo Chen', log: [{ o: -15, text: 'Is the new arbitration clause final?', kind: 'question', resolved: true, answer: 'Yes, final as of Friday.', answeredAt: -12 }] })
  add('w2', 'Apple review of v2.4', 'waiting', { pri: 'high', due: 1, proj: 'Mobile app', env: 'prod', tags: ['ios', 'release'], c: -14, s: -6, w: -2 })
  add('w3', 'Vendor quote for CDN', 'waiting', { pri: 'low', due: 10, proj: 'Infra', tags: ['vendor'], c: -12, s: -8, w: -5 })
  add('w4', 'Security pentest report', 'waiting', { pri: 'high', urg: true, due: -1, proj: 'Infra', env: 'prod', tags: ['security', 'audit'], c: -35, s: -30, w: -9, ap: 'Elif Kaya', log: [{ o: -8, text: 'Decided to share the report with the board only.', kind: 'decision' }] })
  add('w5', 'Design handoff for onboarding', 'waiting', { pri: 'low', due: 3, proj: 'Mobile app', tags: ['design'], c: -14, s: -12, w: -1, trail: [[-14, 'Created'], [-12, 'Backlog → In progress'], [-8, 'In progress → Waiting'], [-6, 'Waiting → In progress'], [-1, 'In progress → Waiting']] })
  add('w6', 'Access to analytics account', 'waiting', { proj: 'Analytics', c: -24, w: -20, by: 'Dev Patel' })
  add('w8', 'Client feedback on landing page', 'waiting', { pri: 'low', urg: false, due: 6, proj: 'Website', env: 'prod', tags: ['client'], c: -9, s: -6, w: -4 })
  add('w9', 'Budget approval for new laptop', 'waiting', { pri: 'low', due: 21, proj: 'Personal', c: -3, w: -3, ap: 'Carla Diaz' })
  add('w10', 'Hardware delivery: test devices', 'waiting', { pri: 'high', due: 15, proj: 'Mobile app', env: 'dev', tags: ['hardware'], c: -19, s: -15, w: -10, links: ['https://example.com/tracking/1Z999'] })
  add('w11', 'Partner legal review', 'waiting', { pri: 'low', due: 14, proj: 'Partner Portal', tags: ['legal', 'partner'], c: -15, s: -9, w: -8, by: 'Hiro Tanaka' })

  // ---- Done across 2025 and 2026 (due offset from finish; negative = finished late)
  const done = [
    ['dn1', 'Set up CI pipeline', 'high', 'Infra', 'dev', ['ci', 'infra'], -690, 4, -700],
    ['dn2', 'Launch beta program', 'high', 'Mobile app', 'prod', ['launch', 'beta'], -650, 10, -660],
    ['dn3', 'Migrate user table', 'high', 'Billing API', 'prod', ['database'], -610, -6, -620],
    ['dn4', 'Create invoice template', 'low', 'Billing API', 'dev', ['billing'], -575, 10, null],
    ['dn5', 'Quarterly security review', 'high', 'Infra', '', ['security', 'audit'], -530, 3, -540],
    ['dn6', 'Annual tax filing 2024', 'high', 'Personal', '', ['finance'], -480, 3, null],
    ['dn7', 'Rotate production secrets', 'high', 'Infra', 'prod', ['security', 'ops'], -440, 14, -442],
    ['dn8', 'Add CSV export to reports', 'low', 'Billing API', 'prod', ['feature'], -400, 18, -405],
    ['dn9', 'Fix payment timeout bug', 'high', 'Billing API', 'prod', ['bug', 'payments'], -365, 4, -366],
    ['dn10', 'Redesign pricing page', 'low', 'Website', 'prod', ['ui', 'pricing', 'copy'], -330, 12, -334],
    ['dn11', 'Choose payment provider', 'high', 'Billing API', '', ['payments', 'decision'], -300, null, -303],
    ['dn12', 'Launch marketing site', 'high', 'Website', 'prod', ['launch'], -270, 20, -272],
    ['dn13', 'Move images to a CDN', 'low', 'Infra', 'prod', ['perf'], -240, null, -243],
    ['dn14', 'Ship mobile app 2.0', 'high', 'Mobile app', 'prod', ['release', 'ios', 'android'], -210, -9, -216],
    ['dn15', 'Book flights for conference', 'low', 'Personal', '', [], -180, 1, null],
    ['dn16', 'Android crash fix 3.1', 'high', 'Mobile app', 'prod', ['android', 'bug'], -150, 6, -151],
    ['dn17', 'Publish changelog v2.2', 'low', 'Website', 'prod', ['docs'], -120, 2, -121],
    ['dn18', 'Legacy portal sunset plan', 'high', 'Legacy Portal', 'prod', ['migration'], -95, 5, -98],
    ['dn19', 'Archive legacy portal data', 'low', 'Legacy Portal', 'prod', ['data', 'migration'], -75, -4, -80],
    ['dn20', 'Write postmortem for Nov outage', 'high', 'Infra', 'prod', ['incident', 'docs'], -50, 7, -52],
    ['dn21', 'Support runbook v1', 'low', 'Support', '', ['support', 'docs'], -35, 3, -37],
    ['dn22', 'Publish changelog v2.3', 'low', 'Website', 'prod', ['docs'], -12, 2, -13],
    ['dn23', 'Pay hosting invoice', '', 'Personal', '', [], -5, null, null],
    ['dn24', 'Hotfix: wrong currency symbol', 'high', 'Billing API', 'prod', ['bug', 'hotfix'], 0, 0, -1],
    ['dn25', 'Clean up staging data', 'low', 'Analytics', 'staging', ['data'], -3, -2, -6],
  ]
  done.forEach(([key, title, pri, proj, env, tags, f, due, s]) =>
    add(key, title, 'done', { pri, due: due === null ? null : f + due, proj, env, tags, c: (s ?? f) - 4, s: s ?? undefined, f, notes: key === 'dn9' ? 'Root cause: 30s gateway timeout vs 10s client timeout.' : '', by: key === 'dn9' ? 'Carla Diaz' : undefined, ap: key === 'dn14' ? 'Ana Reyes' : undefined, check: key === 'dn18' ? [['Inventory pages', true], ['Redirect map', true]] : undefined }))
  add('dn_nodate', 'Misc admin cleanup', 'done', { proj: 'Personal', c: -100, notes: 'Done with no finish stamp and no due date: left out of the yearly report.' })
  add('dn_sup', 'Close out old support queue', 'done', { pri: 'low', due: -20, proj: 'Support', tags: ['support'], c: -60, s: -50, f: -22, by: 'สมชาย ใจดี' })

  // ---- Not configured project, empty project and spacing in names
  add('adhoc1', 'Pick up printer toner', 'backlog', { due: 4, proj: 'Ad-hoc', c: -1, by: ' Dev Patel ' })
  add('adhoc2', 'Return conference badge', 'inprogress', { pri: 'low', proj: 'Ad-hoc', c: -6, s: -2 })

  const hist = (x) => {
    if (x.trail) return x.trail.map(([o, text]) => ({ at: ts(o), text }))
    const h = [{ at: ts(x.c), text: 'Created' }]
    if (x.s !== undefined) h.push({ at: ts(x.s), text: 'Backlog → In progress' })
    if (x.w !== undefined) h.push({ at: ts(x.w), text: `${x.s !== undefined ? 'In progress' : 'Backlog'} → Waiting` })
    if (x.f !== undefined) h.push({ at: ts(x.f, 17), text: x.s !== undefined ? 'In progress → Done' : 'Backlog → Done' })
    for (const l of x.log ?? []) h.push({ at: ts(l.o, 12), text: l.text, ...(l.kind && { kind: l.kind }), ...(l.resolved !== undefined && { resolved: l.resolved }), ...(l.answer && { answer: l.answer, answeredAt: ts(l.answeredAt, 12) }) })
    return h.sort((a, b) => a.at.localeCompare(b.at))
  }
  const id = Object.fromEntries(specs.map((s, i) => [s.key, 'sm-' + String(i + 1).padStart(2, '0')]))
  const tasks = specs.map((x) => ({
    id: id[x.key], title: x.title, notes: x.notes ?? '', status: x.status, priority: x.pri ?? '', urgent: x.urg ?? null,
    due: x.due === undefined || x.due === null ? '' : day(x.due),
    dependsOn: (x.deps ?? []).map((k) => id[k]), links: x.links ?? [], project: x.proj ?? '', env: x.env ?? '', tags: x.tags ?? [],
    createdAt: x.trail ? ts(x.trail[0][0]) : ts(x.c),
    startedAt: x.s !== undefined ? ts(x.s) : '', waitingAt: x.w !== undefined ? ts(x.w) : '', finishedAt: x.f !== undefined ? ts(x.f, 17) : '',
    history: hist(x), stakeholder: x.by ?? '', approver: x.ap ?? '',
    checklist: (x.check ?? []).map(([text, done], i) => ({ id: `${id[x.key]}-c${i + 1}`, text, done })),
  }))

  const project = (color, description, status, release) => ({ color, description, status, release })
  const projects = {
    'Billing API': project('#3b82f6', 'Invoices and payments service', 'active', 'v2.4'),
    Website: project('#ec4899', 'Marketing site redesign', 'active', 'v2.4'),
    Analytics: project('#0ea5c6', 'Dashboards and the data export', 'active', 'v2.4'),
    Infra: project('#10a37f', 'Cloud migration and monitoring', 'active', 'v2.5'),
    'Mobile app': project('#e8a317', 'iOS and Android app', 'active', 'v2.5'),
    'Data Platform': project('#8b5cf6', 'New warehouse and pipelines', 'planned', 'v3.0'),
    'Partner Portal': project('#65b32e', 'Partner API and SDK', 'active', 'v2.3'),
    'Legacy Portal': project('#6366f1', 'Sunset of the old portal', 'done', 'v1.9'),
    Support: project('#f0603a', 'Helpdesk macros and runbooks', 'active', ''),
    Personal: project('#64748b', '', 'active', ''),
    'Research Lab': project('#f0603a', 'Configured but no tasks yet', 'planned', ''),
  }
  const phase = (n, name, s, e) => ({ id: `ph${n}`, name, start: day(s), end: day(e) })
  const releases = {
    'v2.4': { deployDate: day(9), phases: [phase(1, 'Code freeze', -3, -3), phase(2, 'UAT', -2, 4)], approvals: [{ id: 'a1', label: 'Product owner', done: true }, { id: 'a2', label: 'QA sign-off', done: false }, { id: 'a3', label: 'Security', done: false }], rollback: 'Revert the deploy tag, then run the down migration 0042.', go: '', closedAt: '' },
    'v2.5': { deployDate: day(30), phases: [phase(3, 'Code freeze', 24, 24), phase(4, 'UAT', 25, 29)], approvals: [{ id: 'a4', label: 'Product owner', done: true }, { id: 'a5', label: 'QA sign-off', done: true }], rollback: '', go: 'go', closedAt: '' },
    'v2.3': { deployDate: day(-6), phases: [], approvals: [{ id: 'a6', label: 'Partner sign-off', done: false }], rollback: 'Pin the SDK to 2.2.', go: 'nogo', closedAt: '' },
    'v1.9': { deployDate: day(-64), phases: [phase(5, 'UAT', -70, -65)], approvals: [{ id: 'a7', label: 'Product owner', done: true }], rollback: '', go: 'go', closedAt: day(-62) },
  }
  const contact = (role, team, email, phone) => ({ role, team, email, phone })
  const contacts = {
    'Ana Reyes': contact('Platform lead', 'Platform', 'ana.reyes@example.com', '+66 81 234 5678'),
    'Dev Patel': contact('Backend engineer', 'Platform', 'dev.patel@example.com', ''),
    'Bo Chen': contact('Product manager', 'Product', 'bo.chen@example.com', '+66 82 345 6789'),
    'สมชาย ใจดี': contact('Support lead', 'Product', '', '+66 83 456 7890'),
    'Carla Diaz': contact('Finance controller', 'Finance', 'carla.diaz@example.com', '+66 84 567 8901'),
    'Elif Kaya': contact('Operations manager', 'Ops', 'elif.kaya@example.com', ''),
    'Gwen Park': contact('Site reliability engineer', 'Ops', 'gwen.park@example.com', '+66 85 678 9012'), // named on no task
  }
  return { tasks, releases, projects, contacts }
}

module.exports = { build }

if (require.main === module) {
  const data = build(process.argv[2])
  fs.writeFileSync(path.join(__dirname, 'sample-tasks.json'), JSON.stringify(data, null, 2) + '\n')
  console.log(`${data.tasks.length} tasks, ${Object.keys(data.projects).length} projects, ${Object.keys(data.releases).length} releases, ${Object.keys(data.contacts).length} contacts`)
}
