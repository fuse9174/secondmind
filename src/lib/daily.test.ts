import { describe, expect, it } from 'vitest'
import { dailySummary, dailyText } from './daily'
import { normalizeTask } from './tasks'

const at = (h: number, d = '2026-01-06') => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString()
const task = (title: string, project: string, lines: [number, string][] = [], extra = {}) =>
  ({ ...normalizeTask({ id: title, title, project }), history: lines.map(([h, text]) => ({ at: at(h), text })), ...extra })

describe('dailySummary', () => {
  it.each([
    ['Backlog → In progress', 'Start working on T'], ['In progress → Waiting', 'Wait on T'], ['Waiting → In progress', 'Resume T'],
    ['In progress → Done', 'Finish T'], ['Done → In progress', 'Reopen T'], ['Waiting → Backlog', 'Move T back to backlog'],
    ['Created', 'Add T'], ['Priority None → High', 'Set priority of T to High'], ['Due Jan 2 → Jan 9', 'Reschedule T to Jan 9'],
    ['Due Jan 2 → none', 'Remove due date of T'], ['Urgent Auto → Yes', 'Mark T as urgent'], ['Environment none → prod', 'Move T to environment prod'],
  ])('%s -> %s', (text, out) => expect(dailySummary([task('T', 'P', [[9, text]])], '2026-01-06').groups[0].lines).toEqual([out]))
  it('groups by project in time order and skips other days and unknown lines', () => {
    const d = dailySummary([task('A', 'Zed', [[10, 'Backlog → In progress']]), task('B', 'Alpha', [[8, 'Created'], [9, 'Whatever happened']]), task('C', 'Alpha', [[7, 'Created']])], '2026-01-06')
    expect(d.count).toBe(3)
    expect(d.groups.map((g) => g.project)).toEqual(['Alpha', 'Zed'])
    expect(d.groups[0].lines).toEqual(['Add C', 'Add B'])
    expect(dailyText(d, 'Yesterday')).toBe('Yesterday\nAlpha\n- Add C\n- Add B\nZed\n- Start working on A')
    expect(dailySummary([task('A', '', [[9, 'Created']])], '2026-01-07').count).toBe(0)
    expect(dailyText(dailySummary([], '2026-01-07'), 'X')).toBe('X\n- Nothing changed')
  })
  it('keeps only the latest note, decision or answer per task', () => {
    const t = { ...task('T', ''), history: [{ at: at(9), text: 'Why?', kind: 'question' as const, resolved: true, answer: 'Because', answeredAt: at(15) }, { at: at(11), text: 'Use REST', kind: 'decision' as const }] }
    expect(dailySummary([t], '2026-01-06').groups[0].lines).toEqual(['Get an answer on T: Because'])
  })
  it('writes one sentence per task, first state of the day to the last', () => {
    const l = (ts: ReturnType<typeof task>[]) => dailySummary(ts, '2026-01-06').groups.flatMap((g) => g.lines)
    expect(l([task('T', '', [[8, 'Created'], [9, 'Backlog → In progress'], [10, 'In progress → Done']])])).toEqual(['Add T and finish it'])
    expect(l([task('T', '', [[9, 'Backlog → In progress'], [10, 'In progress → Waiting'], [11, 'Waiting → Done']])])).toEqual(['Finish T'])
    expect(l([task('T', '', [[9, 'Backlog → In progress'], [10, 'In progress → Backlog']])])).toEqual([])
    expect(l([task('T', '', [[9, 'Priority None → High'], [10, 'Due Jan 2 → Jan 9']])])).toEqual(['Update T: priority, due date'])
    expect(l([task('T', '', [[9, 'Backlog → In progress'], [10, 'Due Jan 2 → Jan 9']])])).toEqual(['Start working on T (also due date)'])
  })
})
