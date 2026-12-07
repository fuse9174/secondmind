export type WidgetId = 'open' | 'overdue' | 'inprogress' | 'doneWeek' | 'chart' | 'action' | 'needs' | 'quadrants' | 'week' | 'breakdown'
export type Series = 'created' | 'done' | 'open' | 'overdue'
export type DashItem = { id: WidgetId; size: number }
export type Dash = { items: DashItem[]; chart: { series: Series[]; weeks: number } }

/** Allowed widths in a 12-column grid; the first is the default. */
export const WIDGETS: Record<WidgetId, { name: string; sizes: number[] }> = {
  open: { name: 'Open', sizes: [3, 6] },
  overdue: { name: 'Overdue', sizes: [3, 6] },
  inprogress: { name: 'In progress', sizes: [3, 6] },
  doneWeek: { name: 'Done this week', sizes: [3, 6] },
  chart: { name: 'Created vs done', sizes: [8, 12] },
  action: { name: 'Needs action', sizes: [4, 6] },
  needs: { name: 'Needs you', sizes: [4, 6] },
  quadrants: { name: 'Where the work sits', sizes: [4, 6, 12] },
  week: { name: 'Due next 7 days', sizes: [4, 6, 12] },
  breakdown: { name: 'Breakdown', sizes: [12, 8, 6] },
}

export const DEFAULT_DASH: Dash = {
  items: (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({ id, size: WIDGETS[id].sizes[0] })),
  chart: { series: ['created', 'done'], weeks: 8 },
}
export const SERIES: Series[] = ['created', 'done', 'open', 'overdue']
export const WEEKS = [4, 8, 12, 26]

/** Drops unknown widgets and impossible sizes (old or hand-edited storage); an empty result is respected. */
export function normalizeDash(raw: unknown): Dash {
  const r = (raw ?? {}) as Partial<Dash>
  if (!Array.isArray(r.items)) return DEFAULT_DASH
  const seen = new Set<string>()
  const items = r.items.flatMap((i) => {
    if (!i || !(i.id in WIDGETS) || seen.has(i.id)) return []
    seen.add(i.id)
    const sizes = WIDGETS[i.id].sizes
    return [{ id: i.id, size: sizes.includes(i.size) ? i.size : sizes[0] }]
  })
  const series = (r.chart?.series ?? DEFAULT_DASH.chart.series).filter((s) => SERIES.includes(s))
  return { items, chart: { series: series.length ? series : DEFAULT_DASH.chart.series, weeks: WEEKS.includes(r.chart?.weeks ?? 0) ? r.chart!.weeks : 8 } }
}

/** Literal class names so Tailwind keeps them. Narrow screens stack. */
export const SPAN: Record<number, string> = {
  3: 'col-span-6 lg:col-span-3',
  4: 'col-span-12 md:col-span-6 lg:col-span-4',
  6: 'col-span-12 md:col-span-6',
  8: 'col-span-12 lg:col-span-8',
  12: 'col-span-12',
}
