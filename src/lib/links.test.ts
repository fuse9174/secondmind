import { describe, expect, it } from 'vitest'
import { backlinks, linkCandidates, linkQuery, parseLinks, resolve } from './links'
import { normalizeTask } from './tasks'

const t = (id: string, title: string, notes = '', status = 'backlog') => normalizeTask({ id, title, notes, status })

describe('links', () => {
  it('parses links with positions and ignores broken ones', () => {
    expect(parseLinks('see [[A b]] and [[ C ]] [[x')).toEqual([{ title: 'A b', start: 4, end: 11 }, { title: 'C', start: 16, end: 23 }])
  })
  it('resolves by title, open task first, missing is undefined', () => {
    const ts = [t('1', 'Fix', '', 'done'), t('2', 'fix'), t('3', 'Other')]
    expect(resolve('FIX', ts)?.id).toBe('2')
    expect(resolve('Fix', [ts[0]])?.id).toBe('1')
    expect(resolve('Gone', ts)).toBeUndefined()
  })
  it('finds backlinks with a snippet, not self links or renamed targets', () => {
    const ts = [t('1', 'Target'), t('2', 'Src', 'Blocked until [[Target]] ships'), t('3', 'Self', 'loop [[Self]]'), t('4', 'Old', 'see [[Renamed]]')]
    const b = backlinks(ts[0], ts)
    expect(b.map((x) => x.task.id)).toEqual(['2'])
    expect(b[0].snippet).toBe('Blocked until [[Target]] ships')
    expect(backlinks(ts[2], ts)).toEqual([])
  })
  it('detects the open [[ query at the caret', () => {
    expect(linkQuery('a [[fi', 6)).toEqual({ query: 'fi', from: 2 })
    expect(linkQuery('a [[fi]] b', 10)).toBeNull()
    expect(linkQuery('a [[fi', 3)).toBeNull()
  })
})

describe('linkCandidates', () => {
  const mk = (id: string, title: string, project: string, createdAt: string, status = 'backlog') => normalizeTask({ id, title, project, createdAt, status })
  const ts = [mk('1', 'Old A', 'A', '2026-01-01'), mk('2', 'New B', 'B', '2026-03-01'), mk('3', 'Mid A', 'A', '2026-02-01'), mk('4', 'Done A', 'A', '2026-04-01', 'done'), mk('5', 'Self', 'A', '2026-05-01')]
  it('empty query: open tasks of the same project first, newest first, done left out', () => {
    expect(linkCandidates(ts, '5', '', 'A').map((x) => x.id)).toEqual(['3', '1', '2'])
  })
  it('no project yet: newest open task first', () => {
    expect(linkCandidates(ts, '5', '', '').map((x) => x.id)).toEqual(['2', '3', '1'])
  })
  it('typed query keeps done tasks but last', () => {
    expect(linkCandidates(ts, '5', 'a', 'A').map((x) => x.id)).toEqual(['3', '1', '4'])
  })
})
