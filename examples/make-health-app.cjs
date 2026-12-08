#!/usr/bin/env node
/**
 * Builds examples/health-app-tasks.json: a backup for one team making a health-tracking app from scratch.
 * Scenario: work starts 2026-03-02, v1.0 ships on the App Store 2027-03-15, and "today" is 2026-12-08 (month 9 of 12).
 *   node examples/make-health-app.cjs
 * Load it with Reports & backup > Restore from JSON.
 */
const fs = require('fs')
const path = require('path')

const AS_OF = '2026-12-08'

function build() {
  const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  const ts = (d, h = 9) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`
  const specs = []
  // pri high|low, urg, due, proj, env, tags, c/s/w/f (ISO dates), notes, links, deps, check [[text, done]], log [{d,text,kind,resolved,answer,answeredAt}], by, ap
  const add = (key, title, status, o = {}) => specs.push({ key, title, status, ...o })
  const done = (key, title, proj, s, f, due, o = {}) => add(key, title, 'done', { proj, s, f, due, c: addDays(s, -3) < '2026-03-02' ? '2026-03-02' : addDays(s, -3), pri: 'high', ...o })

  // ---- Discovery (Mar-Apr): research, interviews, scope
  done('kick', 'Kickoff workshop', 'Discovery', '2026-03-02', '2026-03-02', undefined, { pri: 'low', tags: ['kickoff'], by: 'Tomas Weber' })
  done('d_comp', 'Competitor and market research', 'Discovery', '2026-03-02', '2026-03-13', '2026-03-13', { tags: ['research'], by: 'Tomas Weber' })
  done('d_int', 'User interviews (12 participants)', 'Discovery', '2026-03-09', '2026-03-27', '2026-03-27', { tags: ['research', 'users'], links: ['https://www.notion.so/healthapp/Interview-notes'] })
  done('d_scope', 'Define MVP scope and non-goals', 'Discovery', '2026-03-23', '2026-04-03', '2026-04-03', { tags: ['scope'], ap: 'Tomas Weber', log: [{ d: '2026-04-03', text: 'iOS first, Android after 1.0. Scope is frozen until the 1.0 submission.', kind: 'decision' }] })
  done('d_stack', 'Choose tech stack: SwiftUI, HealthKit, Postgres backend', 'Discovery', '2026-03-30', '2026-04-08', '2026-04-08', { tags: ['architecture', 'decision'], by: 'Kenji Sato', ap: 'Tomas Weber' })
  done('d_ws', 'Set up shared drive, Slack and Jira', 'Discovery', '2026-03-02', '2026-03-04', undefined, { pri: 'low' })

  // ---- Compliance (starts in discovery, runs to submission)
  done('d_hipaa', 'Decide whether HIPAA applies', 'Compliance', '2026-03-16', '2026-04-01', '2026-03-31', { tags: ['privacy', 'legal'], ap: 'Noor Haddad', by: 'Maya Lindqvist', log: [{ d: '2026-03-20', text: 'Are we a covered entity or a business associate?', kind: 'question', resolved: true, answer: 'No provider or insurer link in v1. Follow GDPR, state laws and the FTC health breach rule.', answeredAt: '2026-04-01' }] })
  done('d_map', 'Data map: which health data we collect and why', 'Compliance', '2026-03-30', '2026-04-10', '2026-04-10', { tags: ['privacy', 'data'], ap: 'Noor Haddad' })
  done('d_princ', 'Write privacy principles: no ads, no data sale', 'Compliance', '2026-04-01', '2026-04-09', '2026-04-10', { tags: ['privacy'], log: [{ d: '2026-04-09', text: 'HealthKit data is never used for ads or sold to brokers (App Review guideline 5.1.3).', kind: 'decision' }], links: ['https://developer.apple.com/healthkit/'] })
  done('d_pp1', 'Draft privacy policy v1', 'Compliance', '2026-08-03', '2026-08-28', '2026-08-28', { tags: ['privacy', 'legal'], by: 'Noor Haddad' })
  done('d_phi', 'Keep PHI out of analytics: tool review', 'Compliance', '2026-09-07', '2026-09-18', '2026-09-18', { pri: 'low', tags: ['privacy', 'analytics'], ap: 'Noor Haddad' })
  done('d_dev', 'Register Apple Developer organisation', 'Compliance', '2026-04-06', '2026-04-24', '2026-04-17', { pri: 'low', tags: ['apple'], notes: 'D-U-N-S number took longer than planned.' })

  // ---- Design (Apr-Jun)
  done('g_ia', 'Information architecture and user flows', 'Design', '2026-04-13', '2026-04-24', '2026-04-24', { tags: ['ux'], by: 'Maya Lindqvist' })
  done('g_wire', 'Low-fidelity wireframes', 'Design', '2026-04-20', '2026-05-08', '2026-05-08', { tags: ['ux'] })
  done('g_sys', 'Design system and tokens', 'Design', '2026-05-04', '2026-05-22', '2026-05-22', { tags: ['ui'], links: ['https://www.figma.com/file/healthapp/Design-system'] })
  done('g_hifi', 'High-fidelity onboarding and consent screens', 'Design', '2026-05-11', '2026-05-29', '2026-05-29', { tags: ['ui', 'privacy'], links: ['https://www.figma.com/file/healthapp/Onboarding'] })
  done('g_proto', 'Clickable prototype', 'Design', '2026-05-18', '2026-06-05', '2026-06-05', { tags: ['ux'] })
  done('g_test', 'Usability tests with 8 participants', 'Design', '2026-05-25', '2026-06-10', '2026-06-05', { tags: ['ux', 'research'], notes: 'Two days late: recruiting took longer.' })
  done('g_gate', 'Design approval gate', 'Design', '2026-06-03', '2026-06-10', '2026-06-05', { ap: 'Tomas Weber', by: 'Maya Lindqvist' })

  // ---- Backend foundation and build
  done('k_arch', 'Backend architecture and data model', 'Backend', '2026-05-11', '2026-05-29', '2026-05-29', { env: 'dev', tags: ['architecture'], by: 'Lena Okafor' })
  done('k_stg', 'Staging environment', 'Backend', '2026-05-18', '2026-05-29', '2026-05-29', { env: 'staging', pri: 'low', tags: ['infra'] })
  done('k_auth', 'Sign in with Apple and email login', 'Backend', '2026-05-25', '2026-06-12', '2026-06-12', { env: 'dev', tags: ['auth', 'security'] })
  done('k_ci', 'CI/CD with TestFlight automation', 'Backend', '2026-06-01', '2026-06-12', '2026-06-12', { env: 'dev', pri: 'low', tags: ['ci'] })
  done('k_enc', 'Encrypt health data at rest and in transit', 'Backend', '2026-06-01', '2026-06-19', '2026-06-19', { env: 'dev', tags: ['security', 'privacy'], ap: 'Noor Haddad' })
  done('k_cons', 'Consent and data-deletion API', 'Backend', '2026-06-08', '2026-06-26', '2026-06-19', { env: 'dev', tags: ['privacy', 'api'], notes: 'A week late: the deletion job needed a second pass for backups.' })
  done('k_sync', 'Sync API v1', 'Backend', '2026-07-06', '2026-08-07', '2026-08-07', { env: 'dev', tags: ['api', 'sync'], links: ['https://github.com/healthapp/backend/pull/88'] })
  done('k_conf', 'Conflict resolution for offline edits', 'Backend', '2026-08-10', '2026-09-04', '2026-09-04', { env: 'dev', tags: ['sync'] })
  done('k_del', 'Delete account and all data', 'Backend', '2026-09-21', '2026-10-02', '2026-10-02', { env: 'staging', tags: ['privacy'], ap: 'Noor Haddad' })
  done('k_exp', 'Export my data as CSV and JSON', 'Backend', '2026-09-21', '2026-10-09', '2026-10-09', { env: 'staging', pri: 'low', tags: ['privacy', 'api'] })
  done('k_crash', 'Crash reporting without personal data', 'Backend', '2026-09-28', '2026-10-05', '2026-10-05', { env: 'staging', pri: 'low', tags: ['monitoring'] })

  // ---- iOS app (Jun-Nov)
  done('a_shell', 'App shell and navigation', 'iOS App', '2026-06-08', '2026-06-19', '2026-06-19', { env: 'dev', tags: ['ios'] })
  done('a_onb', 'Onboarding and consent flow', 'iOS App', '2026-06-22', '2026-07-10', '2026-07-10', { env: 'dev', tags: ['ios', 'privacy'] })
  done('a_hk', 'HealthKit permissions and step reading', 'iOS App', '2026-06-29', '2026-07-17', '2026-07-17', { env: 'dev', tags: ['ios', 'healthkit'] })
  done('a_act', 'Activity tracking screen', 'iOS App', '2026-07-13', '2026-07-31', '2026-07-31', { env: 'dev', tags: ['ios'] })
  done('a_wt', 'Weight and body measurements', 'iOS App', '2026-07-20', '2026-08-07', '2026-08-07', { env: 'dev', tags: ['ios', 'healthkit'] })
  done('a_sleep', 'Sleep tracking from HealthKit', 'iOS App', '2026-08-03', '2026-08-28', '2026-08-21', { env: 'dev', tags: ['ios', 'healthkit'], notes: 'A week late: sleep stages differ between watch models.' })
  done('a_mood', 'Mood and symptom journal', 'iOS App', '2026-08-10', '2026-08-28', '2026-08-28', { env: 'dev', tags: ['ios'] })
  done('a_goal', 'Goals and streaks', 'iOS App', '2026-08-24', '2026-09-11', '2026-09-11', { env: 'dev', tags: ['ios'] })
  done('a_set', 'Settings and units', 'iOS App', '2026-09-14', '2026-09-25', '2026-09-25', { env: 'dev', pri: 'low', tags: ['ios'] })
  done('a_push', 'Push reminders', 'iOS App', '2026-09-07', '2026-09-25', '2026-09-25', { env: 'dev', tags: ['ios', 'notifications'] })
  done('a_frz', 'Feature freeze for alpha', 'iOS App', '2026-10-01', '2026-10-02', '2026-10-02', { env: 'dev', ap: 'Tomas Weber' })
  done('a_crash', 'Fix top 10 alpha crashers', 'iOS App', '2026-10-12', '2026-10-28', '2026-10-28', { env: 'staging', tags: ['ios', 'bug'] })

  // ---- Insights
  done('n_trend', 'Baseline trends for steps and weight', 'Insights', '2026-09-07', '2026-10-09', '2026-10-09', { env: 'dev', pri: 'low', tags: ['insights'], by: 'Marcus Hale' })
  done('n_sleep0', 'Sleep score model v0', 'Insights', '2026-08-24', '2026-09-25', '2026-09-25', { env: 'dev', tags: ['insights', 'sleep'], by: 'Marcus Hale' })
  done('n_rules', 'Weekly insights v1 (rule based)', 'Insights', '2026-09-07', '2026-10-02', '2026-10-02', { env: 'dev', tags: ['insights'] })

  // ---- QA and beta
  done('q_plan', 'Test plan and device matrix', 'QA and Beta', '2026-09-14', '2026-09-30', '2026-09-30', { tags: ['qa'], by: 'Sofia Rossi' })
  done('q_alpha', 'Internal alpha, build 0.1', 'QA and Beta', '2026-10-05', '2026-10-30', '2026-10-30', { env: 'staging', tags: ['alpha'], by: 'Sofia Rossi' })
  done('q_bash', 'Alpha bug bash, three rounds', 'QA and Beta', '2026-10-12', '2026-10-23', '2026-10-23', { env: 'staging', tags: ['qa', 'bug'] })
  done('q_recruit', 'Recruit 60 TestFlight testers', 'QA and Beta', '2026-10-12', '2026-10-30', '2026-10-30', { pri: 'low', tags: ['beta'] })
  done('q_b1', 'TestFlight beta 0.5, first build', 'QA and Beta', '2026-11-02', '2026-11-02', '2026-11-02', { env: 'prod', tags: ['beta'], ap: 'Tomas Weber' })
  done('q_survey', 'Beta onboarding survey', 'QA and Beta', '2026-11-02', '2026-11-13', '2026-11-13', { pri: 'low', tags: ['beta', 'research'] })

  // ---- Launch groundwork
  done('l_brand', 'App name and trademark check', 'Launch', '2026-05-04', '2026-06-12', '2026-06-05', { pri: 'low', tags: ['brand', 'legal'], by: 'Jonas Berg' })
  done('l_land', 'Landing page and waitlist', 'Launch', '2026-10-12', '2026-11-06', '2026-11-06', { pri: 'low', tags: ['marketing'], by: 'Jonas Berg' })
  add('d_nodate', 'Archive early brainstorm boards', 'done', { proj: 'Discovery', c: '2026-03-20', notes: 'Done with no finish stamp and no due date: left out of the yearly report.' })

  // ---- In progress today (month 9): closed beta, hardening, slipped items
  add('i_triage', 'Beta triage: top crashes from TestFlight', 'inprogress', { pri: 'high', due: '2026-12-11', proj: 'iOS App', env: 'staging', tags: ['ios', 'bug', 'beta'], c: '2026-11-02', s: '2026-11-03', by: 'Sofia Rossi', check: [['Group crashes by signature', true], ['Fix top 5', false], ['Ship build 0.5.4', false]] })
  add('i_bg', 'HealthKit background delivery', 'inprogress', { pri: 'high', due: '2026-11-27', proj: 'iOS App', env: 'dev', tags: ['ios', 'healthkit'], c: '2026-10-28', s: '2026-11-09', notes: 'Slipped: iOS kills the observer after a force quit. Overdue by almost two weeks.', ap: 'Kenji Sato' })
  add('i_sleep2', 'Sleep insights v2', 'inprogress', { pri: 'high', due: '2026-12-18', proj: 'Insights', env: 'dev', tags: ['insights', 'sleep'], c: '2026-10-30', s: '2026-11-16', by: 'Marcus Hale', notes: 'Planned for 11-13, slipped three weeks: waits on clinical copy review.' })
  add('i_a11y', 'Accessibility pass: VoiceOver and Dynamic Type', 'inprogress', { pri: 'high', due: '2026-12-22', proj: 'iOS App', env: 'staging', tags: ['a11y', 'ios'], c: '2026-11-16', s: '2026-11-30', check: [['VoiceOver labels', true], ['Dynamic Type to XXL', false], ['Colour contrast', false], ['Reduce motion', false]] })
  add('i_rate', 'Rate limits and abuse protection', 'inprogress', { pri: 'high', due: '2026-12-18', proj: 'Backend', env: 'staging', tags: ['security', 'api'], c: '2026-11-16', s: '2026-11-23' })
  add('i_perf', 'Cold start under 2 seconds', 'inprogress', { pri: 'low', due: '2026-12-20', proj: 'iOS App', env: 'staging', tags: ['perf', 'ios'], c: '2026-11-25', s: '2026-12-01' })
  add('i_syn', 'Beta feedback synthesis, week 5', 'inprogress', { pri: 'low', due: '2026-12-11', proj: 'QA and Beta', tags: ['beta', 'research'], c: '2026-11-28', s: '2026-12-01', by: 'Maya Lindqvist' })
  add('i_copy', 'Insight notification copy, no medical claims', 'inprogress', { pri: 'high', due: '2026-12-14', proj: 'Insights', tags: ['copy', 'compliance'], c: '2026-11-30', s: '2026-12-03', by: 'Marcus Hale', ap: 'Dr. Amara Singh' })
  add('i_loc', 'Localisation: English and German', 'inprogress', { pri: 'low', due: '2027-01-15', proj: 'iOS App', env: 'dev', tags: ['ios', 'i18n'], c: '2026-11-25', s: '2026-12-02' })
  add('i_dele', 'Data deletion verification test', 'inprogress', { pri: 'high', due: '2026-12-12', proj: 'Backend', env: 'staging', tags: ['privacy', 'qa'], c: '2026-11-30', s: '2026-12-04', ap: 'Noor Haddad' })
  add('i_pp2', 'Privacy policy v2', 'inprogress', { pri: 'high', due: '2026-12-10', proj: 'Compliance', tags: ['privacy', 'legal'], c: '2026-11-18', s: '2026-11-23', by: 'Noor Haddad', links: ['https://docs.google.com/document/d/1healthapp/edit'] })
  add('i_store', 'Store listing copy and screenshot storyboard', 'inprogress', { pri: 'low', due: '2027-01-15', proj: 'Launch', tags: ['store', 'marketing'], c: '2026-12-01', s: '2026-12-05', by: 'Jonas Berg' })
  add('i_faq', 'Support site and FAQ', 'inprogress', { pri: 'low', due: '2027-02-05', proj: 'Launch', tags: ['support'], c: '2026-11-28', s: '2026-12-01', by: 'Jonas Berg' })
  add('i_notes', 'Release notes for build 0.5.3', 'inprogress', { pri: 'low', due: '2026-12-09', proj: 'QA and Beta', tags: ['beta'], c: '2026-12-05', s: '2026-12-07' })
  add('i_icloud', 'Spike: may HealthKit-derived data live in iCloud?', 'inprogress', { proj: 'iOS App', env: 'dev', tags: ['spike', 'privacy'], c: '2026-10-25', s: '2026-10-29', notes: 'Stale on purpose: started 40 days ago, no answer from App Review forums.', log: [{ d: '2026-11-05', text: 'Does guideline 5.1.3(ii) allow CloudKit for personal health information?', kind: 'question', resolved: false }, { d: '2026-11-12', text: 'Keep health data on our own encrypted backend for 1.0.', kind: 'decision' }] })

  // ---- Waiting
  add('w_pen', 'Pentest report from the security vendor', 'waiting', { pri: 'high', due: '2026-12-04', proj: 'Backend', env: 'prod', tags: ['security', 'audit'], c: '2026-10-28', s: '2026-11-16', w: '2026-11-27', ap: 'Noor Haddad', notes: 'Overdue and stale: the vendor said Dec 4, no report yet.' })
  add('w_legal', 'Legal review of privacy policy v2', 'waiting', { pri: 'high', due: '2026-12-18', proj: 'Compliance', tags: ['legal', 'privacy'], c: '2026-11-18', s: '2026-11-23', w: '2026-12-04', by: 'Noor Haddad', ap: 'Rachel Kim' })
  add('w_clin', 'Clinical advisor review of insight wording', 'waiting', { pri: 'high', due: '2026-12-16', proj: 'Insights', tags: ['clinical', 'compliance'], c: '2026-11-20', s: '2026-11-25', w: '2026-12-03', by: 'Marcus Hale', ap: 'Dr. Amara Singh', log: [{ d: '2026-12-03', text: 'Insights must not diagnose or suggest treatment.', kind: 'decision' }] })
  add('w_dpa', 'Data processing agreement with cloud and crash vendors', 'waiting', { pri: 'low', due: '2026-12-20', proj: 'Compliance', tags: ['legal', 'vendor'], c: '2026-11-05', s: '2026-11-10', w: '2026-11-20', ap: 'Rachel Kim' })
  add('w_tf', 'TestFlight external review for build 0.5.4', 'waiting', { pri: 'high', due: '2026-12-10', proj: 'QA and Beta', env: 'prod', tags: ['beta', 'apple'], c: '2026-12-02', s: '2026-12-04', w: '2026-12-07', by: 'Sofia Rossi' })
  add('w_age', 'App Store Connect: age rating and health questionnaire', 'waiting', { pri: 'low', due: '2027-01-08', proj: 'Launch', tags: ['apple', 'store'], c: '2026-11-30', s: '2026-12-02', w: '2026-12-05', log: [{ d: '2026-12-05', text: 'Does a sleep score count as a medical claim?', kind: 'question', resolved: false }], links: ['https://appstoreconnect.apple.com/'] })
  add('w_brand', 'Brand assets from the agency', 'waiting', { pri: 'low', due: '2026-12-18', proj: 'Launch', tags: ['brand', 'marketing'], c: '2026-11-15', trail: [['2026-11-15', 'Created'], ['2026-11-20', 'Backlog → In progress'], ['2026-11-26', 'In progress → Waiting'], ['2026-12-01', 'Waiting → In progress'], ['2026-12-05', 'In progress → Waiting']], s: '2026-11-20', w: '2026-12-05', by: 'Jonas Berg' })

  // ---- Backlog: public beta, hardening, store submission, Android
  add('b_pb', 'Plan public beta: invite 500 testers', 'backlog', { pri: 'high', due: '2027-01-08', proj: 'QA and Beta', tags: ['beta'], c: '2026-11-25', by: 'Maya Lindqvist' })
  add('b_pbb', 'Public beta build 0.9', 'backlog', { pri: 'high', due: '2027-01-11', proj: 'QA and Beta', env: 'prod', tags: ['beta', 'release'], c: '2026-11-25', deps: ['b_pb'], ap: 'Tomas Weber' })
  add('b_pbfix', 'Public beta bug triage', 'backlog', { pri: 'high', due: '2027-02-05', proj: 'QA and Beta', env: 'prod', tags: ['beta', 'bug'], c: '2026-11-25', deps: ['b_pbb'] })
  add('b_load', 'Load test sync API at 10k users', 'backlog', { pri: 'high', due: '2027-01-22', proj: 'Backend', env: 'staging', tags: ['perf'], c: '2026-11-28' })
  add('b_fix', 'Fix pentest findings', 'backlog', { pri: 'high', due: '2026-12-22', proj: 'Backend', env: 'prod', tags: ['security'], c: '2026-11-28', deps: ['w_pen'], notes: 'Blocked until the pentest report arrives.', ap: 'Noor Haddad' })
  add('b_dr', 'Backup and disaster recovery drill', 'backlog', { pri: 'low', due: '2027-01-29', proj: 'Backend', env: 'prod', tags: ['ops'], c: '2026-11-28', by: 'Lena Okafor' })
  add('b_sign', 'Release build config and signing', 'backlog', { pri: 'high', due: '2027-02-05', proj: 'iOS App', env: 'prod', tags: ['ios', 'release'], c: '2026-11-28', ap: 'Kenji Sato' })
  add('b_usage', 'Review HealthKit usage strings', 'backlog', { pri: 'high', due: '2026-12-02', proj: 'iOS App', env: 'dev', tags: ['healthkit', 'apple'], c: '2026-11-20', notes: 'Overdue: reviewers reject vague purpose strings.' })
  add('b_watch', 'Apple Watch app', 'backlog', { proj: 'iOS App', tags: ['idea', 'post-1.0'], c: '2026-10-01' })
  add('b_m3', 'Insights v3: monthly report', 'backlog', { pri: 'low', due: '2027-02-05', proj: 'Insights', env: 'dev', tags: ['insights'], c: '2026-11-25', by: 'Marcus Hale' })
  // privacy chain: waiting legal review -> final policy -> labels -> sign-off (labels due before the policy: schedule conflict on purpose)
  add('b_ppf', 'Privacy policy final and published', 'backlog', { pri: 'high', due: '2027-01-15', proj: 'Compliance', tags: ['privacy', 'legal'], c: '2026-11-18', deps: ['w_legal'], ap: 'Noor Haddad' })
  add('b_lab', 'App Privacy labels in App Store Connect', 'backlog', { pri: 'high', due: '2027-01-12', proj: 'Compliance', tags: ['privacy', 'apple'], c: '2026-11-18', deps: ['b_ppf'], notes: 'Conflict on purpose: due before the policy it depends on.', links: ['https://developer.apple.com/support/app-privacy-on-the-app-store'] })
  add('b_sign2', 'Compliance sign-off for submission', 'backlog', { pri: 'high', due: '2027-02-08', proj: 'Compliance', tags: ['privacy', 'release'], c: '2026-11-18', deps: ['b_lab'], ap: 'Noor Haddad' })
  add('b_notes', 'Write App Review notes for health features', 'backlog', { pri: 'low', due: '2027-01-29', proj: 'Compliance', tags: ['apple', 'review'], c: '2026-11-30', deps: ['d_hipaa'], notes: 'Ready: its dependency is done.' })
  // submission chain
  add('b_shots', 'Store screenshots and app preview video', 'backlog', { pri: 'high', due: '2027-02-01', proj: 'Launch', tags: ['store', 'marketing'], c: '2026-12-01', deps: ['i_store'], by: 'Jonas Berg' })
  add('b_aso', 'Keywords and subtitle (ASO)', 'backlog', { pri: 'low', due: '2027-02-05', proj: 'Launch', tags: ['store'], c: '2026-12-01', by: 'Jonas Berg' })
  add('b_submit', 'Submit v1.0 for App Review', 'backlog', { pri: 'high', due: '2027-02-15', proj: 'Launch', env: 'prod', tags: ['release', 'apple'], c: '2026-12-01', deps: ['b_shots'], ap: 'Tomas Weber', check: [['Privacy policy URL live', false], ['App Privacy labels complete', false], ['Support URL and contact', false], ['Demo account for reviewers', false], ['Review notes for health features', false], ['Age rating and category', false]] })
  add('b_rev', 'Respond to App Review (medical claims buffer)', 'backlog', { pri: 'high', due: '2027-03-05', proj: 'Launch', env: 'prod', tags: ['release', 'apple'], c: '2026-12-01', deps: ['b_submit'], notes: 'Budget 3-6 weeks for health-app review before the launch date.' })
  add('b_run', 'Launch day runbook and rollback', 'backlog', { pri: 'high', due: '2027-03-10', proj: 'Launch', env: 'prod', tags: ['release', 'ops'], c: '2026-12-01', ap: 'Tomas Weber' })
  add('b_rel', 'Release v1.0 on the App Store (phased)', 'backlog', { pri: 'high', due: '2027-03-15', proj: 'Launch', env: 'prod', tags: ['release'], c: '2026-12-01', deps: ['b_rev'], ap: 'Tomas Weber', by: 'Maya Lindqvist' })
  add('b_press', 'Press kit and launch announcement', 'backlog', { pri: 'low', due: '2027-03-08', proj: 'Launch', tags: ['marketing'], c: '2026-12-01', by: 'Jonas Berg' })
  // Android (post-1.0)
  add('b_and', 'Android feasibility: Health Connect', 'backlog', { pri: 'low', due: '2027-04-30', proj: 'Android', tags: ['research', 'android'], c: '2026-11-10' })
  add('b_and2', 'Decide the Android timeline', 'backlog', { proj: 'Android', tags: ['android', 'decision'], c: '2026-11-10', by: 'Tomas Weber' })

  const hist = (x) => {
    if (x.trail) return x.trail.map(([d, text]) => ({ at: ts(d), text }))
    const h = [{ at: ts(x.c), text: 'Created' }]
    if (x.s) h.push({ at: ts(x.s), text: 'Backlog → In progress' })
    if (x.w) h.push({ at: ts(x.w), text: `${x.s ? 'In progress' : 'Backlog'} → Waiting` })
    if (x.f) h.push({ at: ts(x.f, 17), text: x.s ? 'In progress → Done' : 'Backlog → Done' })
    for (const l of x.log ?? []) h.push({ at: ts(l.d, 12), text: l.text, ...(l.kind && { kind: l.kind }), ...(l.resolved !== undefined && { resolved: l.resolved }), ...(l.answer && { answer: l.answer, answeredAt: ts(l.answeredAt, 12) }) })
    return h.sort((a, b) => a.at.localeCompare(b.at))
  }
  const id = Object.fromEntries(specs.map((s, i) => [s.key, 'ha-' + String(i + 1).padStart(2, '0')]))
  // v35 fields, derived so the file stays reproducible: owner by project, type from tags, estimate from the title, start before due
  const OWNER = { Discovery: 'Maya Lindqvist', Design: 'Priya Nair', Compliance: 'Noor Haddad', Backend: 'Lena Okafor', 'iOS App': 'Kenji Sato', Insights: 'Marcus Hale', 'QA and Beta': 'Sofia Rossi', Launch: 'Jonas Berg' }
  const typeOf = (x) => { const g = x.tags ?? []; return g.some((t) => /bug|fix|crash/.test(t)) || /^fix /i.test(x.title) ? 'bug' : g.some((t) => /research|decision|spike/.test(t)) ? 'research' : g.some((t) => /ops|store|release|review/.test(t)) ? 'chore' : 'feature' }
  const est = (x) => [2, 3, 4, 6, 8, 12, 16][[...x.title].reduce((n, c) => n + c.charCodeAt(0), 0) % 7]
  const startOf = (x) => (x.s ? x.s : x.due ? addDays(x.due, -Math.max(1, Math.ceil(est(x) / 4))) : '')
  const tasks = specs.map((x) => ({
    id: id[x.key], title: x.title, notes: x.notes ?? '', status: x.status, priority: x.pri ?? '', urgent: x.urg ?? null,
    due: x.due ?? '',
    dependsOn: (x.deps ?? []).map((k) => id[k]), links: x.links ?? [], project: x.proj, env: x.env ?? '', tags: x.tags ?? [],
    createdAt: ts(x.c), startedAt: x.s ? ts(x.s) : '', waitingAt: x.w ? ts(x.w) : '', finishedAt: x.f ? ts(x.f, 17) : '',
    history: hist(x), stakeholder: x.by ?? '', approver: x.ap ?? '',
    start: startOf(x), estimate: est(x), type: typeOf(x), assignee: OWNER[x.proj] ?? '',
    checklist: (x.check ?? []).map(([text, d], i) => ({ id: `${id[x.key]}-c${i + 1}`, text, done: d })),
  }))

  const project = (color, description, status, release) => ({ color, description, status, release })
  const projects = {
    Discovery: project('#64748b', 'Research, interviews and MVP scope', 'done', 'v0.1 Alpha'),
    Design: project('#b4476b', 'UX, design system and prototype', 'done', 'v0.1 Alpha'),
    Compliance: project('#7a4a8c', 'Privacy, legal and App Store rules', 'active', 'v1.0 App Store'),
    Backend: project('#2563a8', 'API, sync, security and infrastructure', 'active', 'v0.5 Beta'),
    'iOS App': project('#a16207', 'SwiftUI app and HealthKit', 'active', 'v1.0 App Store'),
    Insights: project('#0f766e', 'Sleep score and weekly insights', 'active', 'v1.0 App Store'),
    'QA and Beta': project('#5c7a62', 'Test plan, TestFlight and public beta', 'active', 'v0.9 Public beta'),
    Launch: project('#c2410c', 'Store listing, submission and launch day', 'active', 'v1.0 App Store'),
    Android: project('#4d7c0f', 'After 1.0: research only', 'planned', ''),
  }
  const phase = (n, name, start, end) => ({ id: `ph${n}`, name, start, end })
  const approval = (n, label, d) => ({ id: `a${n}`, label, done: d })
  const releases = {
    'v0.1 Alpha': { deployDate: '2026-10-05', phases: [phase(1, 'Internal alpha', '2026-10-05', '2026-10-30')], approvals: [approval(1, 'Product owner', true), approval(2, 'QA sign-off', true)], rollback: '', go: 'go', closedAt: '2026-10-30' },
    'v0.5 Beta': { deployDate: '2026-11-02', phases: [phase(2, 'Code freeze', '2026-10-30', '2026-10-30'), phase(3, 'TestFlight closed beta', '2026-11-02', '2026-12-18')], approvals: [approval(3, 'Product owner', true), approval(4, 'QA sign-off', true), approval(5, 'Privacy officer', false)], rollback: 'Expire the build in TestFlight and re-enable 0.1.', go: 'go', closedAt: '' },
    'v0.9 Public beta': { deployDate: '2027-01-11', phases: [phase(4, 'Code freeze', '2027-01-04', '2027-01-04'), phase(5, 'Public beta', '2027-01-11', '2027-02-05')], approvals: [approval(6, 'Product owner', false), approval(7, 'QA sign-off', false), approval(8, 'Privacy officer', false)], rollback: '', go: '', closedAt: '' },
    'v1.0 App Store': { deployDate: '2027-03-15', phases: [phase(6, 'Code freeze', '2027-02-08', '2027-02-08'), phase(7, 'App Store review', '2027-02-15', '2027-03-05'), phase(8, 'Release buffer', '2027-03-08', '2027-03-12')], approvals: [approval(9, 'Product owner', false), approval(10, 'QA sign-off', false), approval(11, 'Privacy officer', false), approval(12, 'Clinical reviewer (medical claims)', false), approval(13, 'Legal', false)], rollback: 'Pull the version from sale in App Store Connect; keep the phased release at 1% until crash-free sessions pass 99.5%.', go: '', closedAt: '' },
  }
  const contact = (role, team, email, phone) => ({ role, team, email, phone })
  const contacts = {
    'Tomas Weber': contact('Head of Product', 'Product', 'tomas.weber@example.com', ''),
    'Maya Lindqvist': contact('Product manager', 'Product', 'maya.lindqvist@example.com', '+46 70 123 4567'),
    'Priya Nair': contact('Product designer', 'Design', 'priya.nair@example.com', ''),
    'Kenji Sato': contact('iOS lead', 'Engineering', 'kenji.sato@example.com', '+81 90 1234 5678'),
    'Lena Okafor': contact('Backend lead', 'Engineering', 'lena.okafor@example.com', ''),
    'Marcus Hale': contact('ML engineer', 'Engineering', '', ''),
    'Dr. Amara Singh': contact('Clinical advisor', 'Clinical', 'amara.singh@example.com', ''),
    'Noor Haddad': contact('Privacy officer', 'Compliance', 'noor.haddad@example.com', '+971 50 123 4567'),
    'Rachel Kim': contact('Legal counsel', 'Compliance', 'rachel.kim@example.com', ''),
    'Sofia Rossi': contact('QA lead', 'QA', 'sofia.rossi@example.com', ''),
    'Jonas Berg': contact('Marketing lead', 'Marketing', 'jonas.berg@example.com', ''),
    'Owen Price': contact('Marketing intern', 'Marketing', 'owen.price@example.com', ''), // named on no task
  }
  return { tasks, releases, projects, contacts }
}

module.exports = { build, AS_OF }

if (require.main === module) {
  const data = build()
  fs.writeFileSync(path.join(__dirname, 'health-app-tasks.json'), JSON.stringify(data, null, 2) + '\n')
  console.log(`${data.tasks.length} tasks, ${Object.keys(data.projects).length} projects, ${Object.keys(data.releases).length} releases, ${Object.keys(data.contacts).length} contacts (as of ${AS_OF})`)
}
