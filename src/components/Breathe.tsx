import { Wind, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n'

export const BREATHE_SECONDS = 60
const IN = 4, CYCLE = 10 // 4 s in, 6 s out: six slow breaths in the minute
export const breathePhase = (elapsed: number): 'in' | 'out' => (elapsed % CYCLE < IN ? 'in' : 'out')
const pad = (n: number) => String(n).padStart(2, '0')

/** Full-screen one-minute breathing exercise. Time comes from Date.now(), so a throttled tab stays right. Esc or the cross ends it early; onEnd gets the seconds breathed. */
export function Breathe({ onEnd }: { onEnd: (seconds: number) => void }) {
  const t = useT()
  const start = useRef(Date.now())
  const [, tick] = useState(0)
  const elapsed = Math.min(BREATHE_SECONDS, (Date.now() - start.current) / 1000)
  const done = elapsed >= BREATHE_SECONDS
  const end = useRef(() => {})
  end.current = () => onEnd(Math.floor(elapsed))
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 250)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && end.current()
    addEventListener('keydown', k)
    return () => { clearInterval(i); removeEventListener('keydown', k) }
  }, [])
  useEffect(() => { // show "Done" for 2 s, then close
    if (!done) return
    const i = setTimeout(() => end.current(), 2000)
    return () => clearTimeout(i)
  }, [done])
  const left = Math.ceil(BREATHE_SECONDS - elapsed)
  const phase = breathePhase(elapsed)
  return (
    <div role="dialog" aria-modal="true" aria-label={t('Breathing exercise')} className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-background">
      <Button variant="ghost" size="icon" className="absolute top-4 right-4 size-10" aria-label={t('Stop breathing exercise')} onClick={() => end.current()}><X className="size-6" /></Button>
      <div className="relative grid size-72 place-items-center sm:size-96" aria-hidden>
        <div className={done ? 'size-full rounded-full border border-[var(--glow-tint)]/40 bg-[var(--glow-tint)]/15' : 'breathe-orb size-full rounded-full border border-[var(--glow-tint)]/40 bg-[var(--glow-tint)]/15 shadow-[0_0_80px_-10px_var(--glow-tint)]'} />
        <Wind className="absolute size-10 text-[var(--glow-tint)]" />
      </div>
      <h2 className="text-3xl font-medium" aria-live="off">{done ? t('Done') : phase === 'in' ? t('Breathe in') : t('Breathe out')}</h2>
      <p className="font-mono text-5xl tabular-nums text-muted-foreground" role="timer" aria-live="off">{pad(Math.floor(left / 60))}:{pad(left % 60)}</p>
      <p className="text-sm text-muted-foreground">{t('Press Esc or the cross to stop')}</p>
    </div>
  )
}
