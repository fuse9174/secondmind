import { describe, expect, it } from 'vitest'
import { migrateState } from './migrate'
import { cleanPet, DEFAULT_PET, nextStage, nudgeDelay, PET, petLines, speciesOf, stageOf, xpGain } from './pet'
import { pixels, sprite, SIZE, SPECIES, type Stage } from './petSprites'
import { normalizeTask } from './tasks'
import { useStore } from '../store'

const task = (o: object) => normalizeTask({ id: String(Math.random()), title: 'T', ...o })
const cal = { staleDays: 7, workDays: [1, 2, 3, 4, 5], holidays: [] as string[] }
const WED = '2026-12-09', SAT = '2026-12-12'

describe('pet growth', () => {
  it('stages follow the number of finished tasks', () => {
    expect([0, 2, 3, 14, 15, 39, 40, 500].map(stageOf)).toEqual(['egg', 'egg', 'baby', 'baby', 'child', 'child', 'adult', 'adult'])
    expect(nextStage(0)?.at).toBe(3)
    expect(nextStage(40)).toBeNull()
  })
  it('the species comes from the seed and is stable', () => {
    expect(new Set([0, 1, 2, 3, 4, 5].map(speciesOf)).size).toBe(6)
    expect(speciesOf(123456)).toBe(speciesOf(123456))
  })
  it('credits a small rise in done tasks, ignores a bulk jump and never a drop', () => {
    expect([xpGain(2, 3), xpGain(0, PET.maxGain), xpGain(0, 40), xpGain(5, 2), xpGain(4, 4)]).toEqual([1, PET.maxGain, 0, 0, 0])
  })
  it('cleans stored data', () => {
    expect(cleanPet({ xp: -4, seed: 2.7, x: NaN, on: undefined, seen: 5 as never })).toEqual({ ...DEFAULT_PET, seed: 2 })
    expect(cleanPet(null)).toEqual(DEFAULT_PET)
    expect(cleanPet(DEFAULT_PET)).not.toBe(DEFAULT_PET)
  })
  it('data saved before the pet existed loads with the defaults', () => {
    expect(migrateState({ tasks: [], settings: { urgentDays: 3 } as never }).settings.pet).toEqual(DEFAULT_PET)
  })
  it('the next message comes in 15 to 25 minutes', () => {
    expect(nudgeDelay(0)).toBe(15 * 60_000)
    expect(nudgeDelay(1)).toBe(25 * 60_000)
  })
})

describe('what the pet says', () => {
  it('mentions only what is true', () => {
    const lines = petLines([
      task({ title: 'A', due: WED }), task({ title: 'B', due: '2026-12-01' }), task({ title: 'C', priority: 'high' }),
      task({ title: 'D', status: 'waiting', waitingAt: '2026-11-20T10:00:00' }), task({ title: 'E', status: 'done', due: '2026-11-01' }),
    ], WED, cal)
    const text = lines.map((l) => l.text)
    expect(text).toContain('Due today: {title}')
    expect(text).toContain('One task is overdue: {title}')
    expect(text).toContain('Top priority: {title}')
    expect(text).toContain('{title} has been waiting {n} days. Time to nudge someone?')
    expect(lines.find((l) => l.text.startsWith('One task'))?.vars?.title).toBe('B')
    expect(lines.every((l) => l.vars?.title !== 'E')).toBe(true)
  })
  it('says nothing when there is nothing to say', () => {
    expect(petLines([task({ status: 'done' })], WED, cal)).toEqual([])
  })
  it('stays quiet on a day off unless something is due or late', () => {
    const open = [task({ priority: 'high' })]
    expect(petLines(open, SAT, cal)).toEqual([])
    expect(petLines(open, WED, { ...cal, holidays: [WED] })).toEqual([])
    expect(petLines([task({ due: SAT })], SAT, cal)).toHaveLength(1)
  })
})

describe('sprites', () => {
  const stages: Stage[] = ['egg', 'baby', 'child', 'adult']
  it('every species and stage is a 16 by 16 grid with ink inside it', () => {
    for (const sp of SPECIES) for (const st of stages) {
      const g = sprite(sp, st)
      expect(g).toHaveLength(SIZE)
      expect(g.every((r) => r.length === SIZE)).toBe(true)
      expect(pixels(g).length).toBeGreaterThan(10)
    }
  })
  it('the bob and the blink never push a pixel off the grid', () => {
    for (const sp of SPECIES) for (const st of stages) expect(Math.max(...pixels(sprite(sp, st), { frame: 1 }).map((p) => p.y))).toBeLessThan(SIZE)
  })
  it('closed eyes remove the eye pixels', () => {
    const g = sprite('cat', 'adult')
    expect(pixels(g, { closed: true }).length).toBeLessThan(pixels(g).length)
  })
})

describe('the store counts finished tasks', () => {
  const reset = (tasks: unknown[]) => useStore.setState({ tasks: tasks as never, settings: { ...useStore.getState().settings, pet: { ...DEFAULT_PET } } })
  it('adds one for each completion and ignores moving back', () => {
    reset([task({ id: 'a' }), task({ id: 'b' })])
    useStore.getState().setStatus('a', 'done')
    expect(useStore.getState().settings.pet.xp).toBe(1)
    useStore.getState().setStatus('a', 'inprogress')
    expect(useStore.getState().settings.pet.xp).toBe(1)
    useStore.getState().setStatus('b', 'done')
    expect(useStore.getState().settings.pet.xp).toBe(2)
  })
  it('ignores a big import and a load that replaces the pet', () => {
    reset([])
    useStore.setState({ tasks: Array.from({ length: 20 }, (_, i) => task({ id: 'x' + i, status: 'done' })) })
    expect(useStore.getState().settings.pet.xp).toBe(0)
    useStore.setState({ tasks: [task({ status: 'done' })], settings: { ...useStore.getState().settings, pet: cleanPet({ xp: 7 }) } })
    expect(useStore.getState().settings.pet.xp).toBe(7)
  })
  it('counts nothing while the pet is off', () => {
    reset([task({ id: 'a' })])
    useStore.getState().setPet({ on: false })
    useStore.getState().setStatus('a', 'done')
    expect(useStore.getState().settings.pet.xp).toBe(0)
  })
})
