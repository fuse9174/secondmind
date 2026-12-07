import { format, parseISO } from 'date-fns'
import type { ChangeEntry } from './types'

export type Day = { day: string; entries: ChangeEntry[] }
/** Newest day first, newest entry first inside a day. */
export function groupByDay(entries: ChangeEntry[]): Day[] {
  const by = new Map<string, ChangeEntry[]>()
  for (const e of [...entries].sort((a, b) => b.at.localeCompare(a.at))) {
    const d = format(new Date(e.at), 'yyyy-MM-dd')
    by.set(d, [...(by.get(d) ?? []), e])
  }
  return [...by].map(([day, list]) => ({ day, entries: list }))
}

export const changelogMarkdown = (entries: ChangeEntry[]) =>
  ['# Changelog', '', ...groupByDay(entries).flatMap(({ day, entries: list }) => [`## ${format(parseISO(day), 'yyyy/MM/dd (EEE)')}`, '', ...list.map((e) => `- ${format(new Date(e.at), 'HH:mm')} ${e.text}`), ''])].join('\n')
