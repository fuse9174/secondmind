import { clsx, type ClassValue } from 'clsx'
import { format, parseISO } from 'date-fns'
import { flushSync } from 'react-dom'
import { twMerge } from 'tailwind-merge'

export const cn = (...i: ClassValue[]) => twMerge(clsx(i))

/** Sidebar row: icon + label, label hides on the small top bar. */
export const navRow =
  'flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-[color,background-color,box-shadow] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none lg:h-10 lg:w-full lg:shrink-0 lg:overflow-hidden lg:rounded-full lg:whitespace-nowrap group-data-[min=true]/side:lg:size-10 group-data-[min=true]/side:lg:justify-center group-data-[min=true]/side:lg:self-center group-data-[min=true]/side:lg:rounded-xl group-data-[min=true]/side:lg:px-0'
/** Sidebar label: hidden on the small top bar, faded and clipped when the rail is minimal. */
export const navLabel = 'max-lg:hidden transition-opacity duration-150 group-data-[min=true]/side:lg:hidden'

/** The one spring every Motion animation uses: quick, no wobble. */
export const SPRING = { type: 'spring', stiffness: 520, damping: 38 } as const

/**
 * Runs a state change. Only a page change (`page = true`) gets a view transition (a short crossfade);
 * in-page toggles swap at once, because morphing a changing height made the page shake.
 */
export function transition(fn: () => void, page = false) {
  if (!page || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return fn()
  const t = document.startViewTransition(() => flushSync(fn))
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
/** Date and time for a stored ISO timestamp. */
export const fdt = (iso: string) => (iso ? format(new Date(iso), 'EEE, d MMM yyyy, HH:mm') : '')
