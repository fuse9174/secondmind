import { differenceInDays } from 'date-fns'
import type { Task } from './types'

/** Milliseconds until the next local midnight (+1 s so the new day has really started). */
export const msToMidnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 1000

/** Open tasks that are overdue or due today: what the tab title counts. */
export const urgentCount = (tasks: Task[], today: string) => tasks.filter((t) => t.status !== 'done' && t.due && t.due <= today).length

/** True when there is no backup or the last one is older than `days`. */
export const backupStale = (lastBackup: string, now: Date, days = 7) => !lastBackup || differenceInDays(now, new Date(lastBackup)) >= days
