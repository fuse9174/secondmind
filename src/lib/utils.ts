import { clsx, type ClassValue } from 'clsx'
import { format, parseISO } from 'date-fns'
import { flushSync } from 'react-dom'
import { twMerge } from 'tailwind-merge'

export const cn = (...i: ClassValue[]) => twMerge(clsx(i))

/** Sidebar row: icon + label, label hides on the small top bar. */
export const navRow =
  'flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-[color,background-color,box-shadow] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none lg:h-10 lg:w-full lg:shrink-0 lg:overflow-hidden lg:rounded-full lg:whitespace-nowrap'
/** Sidebar label: hidden on the small top bar, faded and clipped when the rail is minimal. */
export const navLabel = 'transition-opacity duration-150 group-data-[min=true]/side:lg:opacity-0'

/** The one spring every Motion animation uses: quick, no wobble. */
export const SPRING = { type: 'spring', stiffness: 520, damping: 38 } as const

/**
 * Runs a state change. Only a page change (`page = true`) gets a view transition (a short crossfade);
 * in-page toggles swap at once, because morphing a changing height made the page shake.
 */
export function transition(fn: () => void, page = false) {
  if (!page || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return fn()
  // the page itself moves during a switch, so the cards inside it must not also fade or rise (that read as a blink)
  document.documentElement.dataset.vt = ''
  const t = document.startViewTransition(() => flushSync(fn))
  t.finished.finally(() => delete document.documentElement.dataset.vt)
  // a newer change skips the previous transition; ignore the resulting rejections
  t.ready.catch(() => {}); t.finished.catch(() => {}); t.updateCallbackDone.catch(() => {})
}

/** Saves text as a file through a temporary link. */
export function download(name: string, text: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Display format for a stored yyyy-MM-dd date (storage stays ISO so sorting and old backups keep working). */
export const fd = (iso: string) => (iso ? format(iso.length > 10 ? new Date(iso) : parseISO(iso), 'EEE, d MMM yyyy') : '')
/** Short range for narrow fields: `25 Jan – 29 Jan 2027`, `25 Dec 2026 – 8 Jan 2027`, one day `25 Jan 2027`. */
export function fdRange(start: string, end: string) {
  if (!start) return ''
  const a = parseISO(start), b = parseISO(end || start)
  if (start === (end || start)) return format(a, 'd MMM yyyy')
  return a.getFullYear() === b.getFullYear() ? `${format(a, 'd MMM')} – ${format(b, 'd MMM yyyy')}` : `${format(a, 'd MMM yyyy')} – ${format(b, 'd MMM yyyy')}`
}
/** Date and time for a stored ISO timestamp. */
export const fdt = (iso: string) => (iso ? format(new Date(iso), 'EEE, d MMM yyyy, HH:mm') : '')
