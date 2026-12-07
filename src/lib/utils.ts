import { clsx, type ClassValue } from 'clsx'
import { flushSync } from 'react-dom'
import { twMerge } from 'tailwind-merge'

export const cn = (...i: ClassValue[]) => twMerge(clsx(i))

/** Sidebar row: icon + label, label hides on the small top bar. */
export const navRow =
  'flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Runs a state change inside a view transition, so the page crossfades and rises like a tab change. Plain call where unsupported. */
export function transition(fn: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return fn()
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
