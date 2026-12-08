import { beforeEach, describe, expect, it } from 'vitest'
import { migrateState } from './migrate'
import { COLS, DEFAULT_TABLE, normalizeTable } from './views'
import { useStore } from '@/store'

describe('v52', () => {
  beforeEach(() => useStore.getState().reset())
  it('normalizeTable drops unknown columns, appends missing ones, ignores bad widths', () => {
    const t = normalizeTable({ order: ['tags', 'nope' as never, 'status', 'tags'], widths: { status: 200, due: 10, nope: 300 } as never })
    expect(t.order).toEqual(['tags', 'status', ...COLS.filter((c) => c !== 'tags' && c !== 'status')])
    expect(t.widths).toEqual({ status: 200 })
    expect(normalizeTable(undefined)).toEqual(DEFAULT_TABLE)
  })
  it('migrate defaults table, pinned releases and view tables', () => {
    const m = migrateState({ views: [{ id: 'v', name: 'n' }], pinnedReleases: ['1.0', 5] })
    expect(m.table).toEqual(DEFAULT_TABLE)
    expect(m.pinnedReleases).toEqual(['1.0'])
    expect(m.views[0].table).toEqual(DEFAULT_TABLE)
  })
  it('a saved view keeps and restores the column layout', () => {
    const s = useStore.getState()
    s.setTable({ order: ['tags', ...COLS.filter((c) => c !== 'tags')], widths: { status: 180 } })
    s.saveView('Mine')
    s.setTable(DEFAULT_TABLE)
    useStore.getState().applyView(useStore.getState().views[0].id)
    expect(useStore.getState().table.order[0]).toBe('tags')
    expect(useStore.getState().table.widths).toEqual({ status: 180 })
  })
  it('pins and unpins a release; the release choice is kept in the store', () => {
    useStore.getState().togglePinRelease('1.0')
    expect(useStore.getState().pinnedReleases).toEqual(['1.0'])
    useStore.getState().togglePinRelease('1.0')
    expect(useStore.getState().pinnedReleases).toEqual([])
    useStore.getState().setReleaseUi({ pick: '2.0' })
    expect(useStore.getState().releaseUi).toEqual({ mode: 'release', pick: '2.0' })
  })
})
