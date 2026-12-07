import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { navRow } from '@/lib/utils'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <button onClick={toggle} className={navRow} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      <span className="max-lg:hidden">{dark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
