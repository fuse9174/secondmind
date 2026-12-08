import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** Light / dark switch for the header. The choice is stored under `theme`. */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => { // the command menu can switch the theme too
    const sync = () => setDark(document.documentElement.classList.contains('dark'))
    addEventListener('themechange', sync)
    return () => removeEventListener('themechange', sync)
  }, [])
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <button role="switch" aria-checked={dark} aria-label="Dark mode" onClick={toggle}
      className="float relative inline-flex h-9 w-[4.25rem] shrink-0 items-center justify-between rounded-xl border bg-card px-2.5 text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none">
      <Sun className="size-4" /><Moon className="size-4" />
      <span aria-hidden className={cn('absolute top-1 left-1 grid size-7 place-items-center rounded-lg bg-foreground text-background transition-transform duration-200 ease-out', dark && 'translate-x-[2rem]')}>
        {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </span>
    </button>
  )
}
