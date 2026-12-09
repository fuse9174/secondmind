import { format } from 'date-fns'
import { Coffee, GripHorizontal, Maximize2, Minus, Wind, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Hint } from '@/components/ui/tooltip'
import { Breathe } from './Breathe'
import { useT } from '@/lib/i18n'
import { useStore } from '@/store'

const pad = (n: number) => String(n).padStart(2, '0')
const W = 200, H = 96
const clamp = (x: number, y: number, w: number, h: number) => ({ x: Math.max(0, Math.min(x, innerWidth - w)), y: Math.max(0, Math.min(y, innerHeight - h)) })

/** Full-screen break timer. Counts from the click with Date.now(), so a throttled tab stays right. */
function Break({ onEnd }: { onEnd: (seconds: number) => void }) {
  const t = useT()
  const start = useRef(Date.now())
  const [, tick] = useState(0)
  const secs = () => Math.floor((Date.now() - start.current) / 1000)
  const end = useRef(() => {})
  end.current = () => onEnd(secs())
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 500)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && end.current()
    addEventListener('keydown', k)
    return () => { clearInterval(i); removeEventListener('keydown', k) }
  }, [])
  const s = secs()
  return (
    <div role="dialog" aria-modal="true" aria-label={t('Break time')} className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-background">
      <Button variant="ghost" size="icon" className="absolute top-4 right-4 size-10" aria-label={t('End break')} onClick={() => end.current()}><X className="size-6" /></Button>
      <Coffee className="size-10 text-muted-foreground" aria-hidden />
      <h2 className="text-3xl font-medium">{t('Break time')}</h2>
      <p className="font-mono text-7xl tabular-nums sm:text-9xl" role="timer" aria-live="off">{pad(Math.floor(s / 60))}:{pad(s % 60)}</p>
      <p className="text-sm text-muted-foreground">{t('Press Esc or the cross to end the break')}</p>
    </div>
  )
}

/** A draggable clock that floats above every page. It can shrink to a pill; Break opens a full-screen timer. */
export function FloatingClock() {
  const t = useT()
  const { clock } = useStore((s) => s.settings)
  const setClock = useStore((s) => s.setClock)
  const logBreak = useStore((s) => s.logBreak)
  const logBreathe = useStore((s) => s.logBreathe)
  const [now, setNow] = useState(new Date())
  const [onBreak, setBreak] = useState(false)
  const [breathing, setBreathing] = useState(false)
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const [pos, setPos] = useState({ x: clock.x, y: clock.y })
  const hidden = clock.hidden
  const w = clock.min ? 150 : W, h = clock.min ? 40 : H
  // the pet can start a break or a breathing exercise
  useEffect(() => {
    const h = (e: Event) => ((e as CustomEvent<string>).detail === 'breathe' ? setBreathing(true) : setBreak(true))
    addEventListener('secondmind:rest', h)
    return () => removeEventListener('secondmind:rest', h)
  }, [])
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i) }, [])
  useEffect(() => setPos({ x: clock.x, y: clock.y }), [clock.x, clock.y])
  // default is bottom-left: toasts use the bottom-right
  const shown = pos.x < 0 ? { x: (innerWidth >= 1024 ? 272 : 16), y: innerHeight - h - 16 } : clamp(pos.x, pos.y, w, h)
  useEffect(() => { const r = () => setNow(new Date()); addEventListener('resize', r); return () => removeEventListener('resize', r) }, [])

  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    drag.current = { dx: e.clientX - shown.x, dy: e.clientY - shown.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => drag.current && setPos(clamp(e.clientX - drag.current.dx, e.clientY - drag.current.dy, w, h))
  const up = () => { if (drag.current) { drag.current = null; setClock(pos.x < 0 ? shown : pos) } }
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]
    if (d) { e.preventDefault(); setClock(clamp(shown.x + d[0], shown.y + d[1], w, h)) }
  }
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  const btn = 'size-7 shrink-0'
  return (
    <>
      {!hidden && <div role="group" aria-label={t('Clock')} style={{ left: shown.x, top: shown.y, width: w }} className="float fixed z-50 max-lg:hidden touch-none panel-raised backdrop-blur-sm rounded-2xl border border-section shadow-lg print:hidden">
        {clock.min ? (
          <div className="flex h-10 items-center gap-1 pl-3" onPointerDown={down} onPointerMove={move} onPointerUp={up} tabIndex={0} onKeyDown={key} aria-label={t('Drag to move')}>
            <span className="flex-1 cursor-grab font-mono text-sm tabular-nums">{time.slice(0, 5)}</span>
            <Button variant="ghost" size="icon" className={btn} aria-label={t('Break')} onClick={() => setBreak(true)}><Coffee className="size-4" /></Button>
            <Button variant="ghost" size="icon" className={btn} aria-label={t('Breathe')} onClick={() => setBreathing(true)}><Wind className="size-4" /></Button>
            <Button variant="ghost" size="icon" className={btn} aria-label={t('Expand clock')} onClick={() => setClock({ min: false })}><Maximize2 className="size-4" /></Button>
          </div>
        ) : (
          <>
            <div className="flex h-7 cursor-grab items-center justify-between pr-1 pl-2 text-muted-foreground" onPointerDown={down} onPointerMove={move} onPointerUp={up} tabIndex={0} onKeyDown={key} aria-label={t('Drag to move')}>
              <GripHorizontal className="size-4" aria-hidden />
              <Button variant="ghost" size="icon" className="size-6" aria-label={t('Minimize clock')} onClick={() => setClock({ min: true })}><Minus className="size-4" /></Button>
            </div>
            <div className="px-3 pb-3">
              <p className="font-mono text-2xl tabular-nums">{time}</p>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-xs whitespace-nowrap text-muted-foreground">{format(now, 'EEE, d MMM yyyy')}</span>
                <ButtonGroup aria-label={t('Rest')}>
                  <Hint text={t('Break')}><Button variant="outline" size="icon" className="size-7" aria-label={t('Break')} onClick={() => setBreak(true)}><Coffee className="size-4" /></Button></Hint>
                  <Hint text={t('Breathing exercise')}><Button variant="outline" size="icon" className="size-7" aria-label={t('Breathe')} onClick={() => setBreathing(true)}><Wind className="size-4" /></Button></Hint>
                </ButtonGroup>
              </div>
            </div>
          </>
        )}
      </div>}
      {breathing && <Breathe onEnd={(s) => { setBreathing(false); logBreathe(s) }} />}
      {onBreak && <Break onEnd={(s) => { setBreak(false); logBreak(s) }} />}
    </>
  )
}
