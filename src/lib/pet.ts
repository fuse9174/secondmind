import { format, parseISO } from 'date-fns'
import { SPECIES, type Species, type Stage } from './petSprites'
import { waitingDays } from './tasks'
import type { Task } from './types'

/** One place for every number that tunes the pet. */
export const PET = {
  stages: [{ id: 'baby', at: 3 }, { id: 'child', at: 15 }, { id: 'adult', at: 40 }] as { id: Stage; at: number }[],
  maxGain: 3, // most tasks counted at once; a bigger jump (an import) counts for nothing
  restMin: 50, // active minutes before it asks you to rest
  restAgain: 30, // minutes of activity before it asks again if you ignore it
  idleMin: 5, // no input for this long: not counted as active
  sleepMin: 10, // no input for this long: the pet sleeps
  nudgeMin: 15, nudgeMax: 25, // minutes between task messages
  laterMin: 30, // quiet time after Later
  quietMin: 60, // quiet time from the menu
}

export type PetState = { on: boolean; seed: number; xp: number; x: number; y: number; seen: string }
export const DEFAULT_PET: PetState = { on: true, seed: 0, xp: 0, x: -1, y: -1, seen: '' }

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
/** Stored pet data made safe: wrong types fall back, xp never negative. Always a new object, so a load is told apart from an edit. */
export const cleanPet = (p?: Partial<PetState> | null): PetState => ({
  on: p?.on !== false,
  seed: Math.max(0, Math.floor(num(p?.seed, 0))),
  xp: Math.max(0, Math.floor(num(p?.xp, 0))),
  x: num(p?.x, -1), y: num(p?.y, -1),
  seen: typeof p?.seen === 'string' ? p.seen : '',
})

export const stageOf = (xp: number): Stage => [...PET.stages].reverse().find((s) => xp >= s.at)?.id ?? 'egg'
export const speciesOf = (seed: number): Species => SPECIES[Math.abs(seed) % SPECIES.length]
/** Tasks still to finish for the next form, or null when fully grown. */
export const nextStage = (xp: number) => PET.stages.find((s) => xp < s.at) ?? null
export const doneCount = (tasks: Task[]) => tasks.reduce((n, t) => n + (t.status === 'done' ? 1 : 0), 0)
/** How many finished tasks to credit for a change in the done count. A jump bigger than `maxGain` is a file import or a sync, not you finishing tasks, so it counts for nothing. */
export const xpGain = (before: number, after: number) => (after - before > PET.maxGain ? 0 : Math.max(after - before, 0))
/** Milliseconds until the next task message (random, 15 to 25 minutes). `r` is a 0..1 random number. */
export const nudgeDelay = (r: number) => Math.round((PET.nudgeMin + r * (PET.nudgeMax - PET.nudgeMin)) * 60_000)

/** A random spot anywhere in the window for the whole-screen walk (`r1`, `r2` are 0..1 randoms). The sprite has 16 px of empty room in its box, so with a margin of -8 it can nearly touch the edges. A window smaller than the box pins to the corner. */
export const roamTarget = (w: number, h: number, box: number, r1: number, r2: number, m = -8) => ({
  x: m + r1 * Math.max(0, w - box - 2 * m),
  y: m + r2 * Math.max(0, h - box - 2 * m),
})

export type Line = { text: string; vars?: Record<string, string | number>; taskId?: string }

const workday = (day: string, work: number[], holidays: string[]) => work.includes(parseISO(day).getDay()) && !holidays.includes(day)

/** Everything true right now that the pet could mention. Nothing on a day off unless a task is due or late. */
export function petLines(tasks: Task[], today: string, s: { staleDays: number; workDays: number[]; holidays: string[] }): Line[] {
  const open = tasks.filter((t) => t.status !== 'done')
  const dueToday = open.filter((t) => t.due === today)
  const overdue = open.filter((t) => t.due && t.due < today)
  const out: Line[] = []
  for (const t of dueToday) out.push({ text: 'Due today: {title}', vars: { title: t.title }, taskId: t.id })
  if (overdue.length === 1) out.push({ text: 'One task is overdue: {title}', vars: { title: overdue[0].title }, taskId: overdue[0].id })
  else if (overdue.length > 1) out.push({ text: '{n} tasks are overdue. Pick one and get it moving?', vars: { n: overdue.length } })
  if (!workday(today, s.workDays, s.holidays) && !dueToday.length && !overdue.length) return []
  for (const t of open) { const d = waitingDays(t, today); if (d !== null && d > s.staleDays) out.push({ text: '{title} has been waiting {n} days. Time to nudge someone?', vars: { title: t.title, n: d }, taskId: t.id }) }
  const high = open.find((t) => t.priority === 'high')
  if (high) out.push({ text: 'Top priority: {title}', vars: { title: high.title }, taskId: high.id })
  const doneToday = tasks.filter((t) => t.status === 'done' && t.finishedAt !== '' && format(new Date(t.finishedAt), 'yyyy-MM-dd') === today).length
  if (doneToday) out.push({ text: doneToday === 1 ? 'You finished a task today. Nice!' : 'You finished {n} tasks today. Nice!', vars: { n: doneToday } })
  return out
}

export const PRAISE = ['Well done!', 'One more down!', 'You did it!']
