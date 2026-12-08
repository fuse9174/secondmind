import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY, useStore } from '@/store'
import { migrateState } from './migrate'
import { DEFAULT_DISPLAY, isActiveView, normalizeDisplay } from './views'

beforeEach(() => useStore.getState().reset())

describe('saved views and display (v50)', () => {
  it('saves the current page, applies it later and reports it active only while nothing changed', () => {
    const s = useStore.getState()
    s.setTasksUi({ tab: 'Table', mode: 'priority' }); s.setFilter({ project: 'Billing' }); s.setDisplay({ tags: false })
    s.saveView('Billing by priority')
    const v = useStore.getState().views[0]
    expect(v).toMatchObject({ name: 'Billing by priority', tab: 'Table', mode: 'priority', filter: { project: 'Billing', q: '' }, display: { tags: false } })
    const cur = () => { const x = useStore.getState(); return { tasksUi: x.tasksUi, filter: x.filter, display: x.display, table: x.table } }
    expect(isActiveView(v, cur())).toBe(true)
    useStore.getState().setFilter({ q: 'typed in the search box' })
    expect(isActiveView(v, cur())).toBe(true) // search text is not part of a view
    useStore.getState().setFilter({ ...EMPTY }); useStore.getState().setTasksUi({ tab: 'Board' }); useStore.getState().setDisplay({ tags: true })
    expect(isActiveView(v, cur())).toBe(false)
    useStore.getState().applyView(v.id)
    expect(isActiveView(v, cur())).toBe(true)
    expect(useStore.getState().tasksUi.view).toBe(v.id)
  })
  it('updates, renames and removes a view', () => {
    const s = useStore.getState(); s.saveView('A')
    const id = useStore.getState().views[0].id
    useStore.getState().setTasksUi({ tab: 'Done' }); useStore.getState().updateView(id)
    useStore.getState().renameView(id, ' B ')
    expect(useStore.getState().views[0]).toMatchObject({ name: 'B', tab: 'Done' })
    useStore.getState().removeView(id)
    expect(useStore.getState().views).toEqual([])
  })
  it('old data gets default display, no views and a Matrix tab; bad stored values are repaired', () => {
    const m = migrateState({ tasks: [], display: { tags: false, bogus: 1, due: 'x' }, views: [{ id: 'v', name: 'Odd', tab: 'Nope', display: { status: false } }, { name: 'no id' }], tasksUi: { tab: 'Nope' } })
    expect(m.display).toEqual({ ...DEFAULT_DISPLAY, tags: false })
    expect(m.views).toHaveLength(1)
    expect(m.views[0]).toMatchObject({ id: 'v', tab: 'Matrix', display: { ...DEFAULT_DISPLAY, status: false } })
    expect(m.tasksUi.tab).toBe('Matrix')
    expect(migrateState({ tasks: [] })).toMatchObject({ views: [], display: DEFAULT_DISPLAY })
    expect(normalizeDisplay(undefined)).toEqual(DEFAULT_DISPLAY)
    expect(normalizeDisplay({ status: false } as never)).toMatchObject({ status: false, est: true })
  })
})
