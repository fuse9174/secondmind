import { format } from 'date-fns'
import { BellOff, Coffee, EyeOff, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '@/lib/i18n'
import { doneCount, nextStage, nudgeDelay, PET, petLines, PRAISE, speciesOf, stageOf } from '@/lib/pet'
import type { Species } from '@/lib/petSprites'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'
import { PetSprite } from './PetSprite'

const BOX = 96 // 24 cells of 4px: the sprite plus room for the sparkles and the z
const NAMES: Record<Species, string> = { slime: 'Slime', cat: 'Cat', bird: 'Bird', bunny: 'Bunny', frog: 'Frog', ghost: 'Ghost' }
const STAGE_NAMES = { egg: 'Egg', baby: 'Baby', child: 'Child', adult: 'Adult' }
type Msg = { text: string; taskId?: string; rest?: boolean }
type Pos = { x: number; y: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (p: Pos): Pos => ({ x: Math.max(0, Math.min(p.x, innerWidth - BOX)), y: Math.max(0, Math.min(p.y, innerHeight - BOX)) })
const typing = () => { const e = document.activeElement as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.isContentEditable) }
/** A dialog that is really showing (the phone menu sheet stays in the page, hidden). */
const modalOpen = () => [...document.querySelectorAll('[role="dialog"]')].some((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')

/** A pixel pet that floats over the app, grows with finished tasks and speaks up about rest and tasks. Off means nothing runs. */
export function Pet({ onOpen }: { onOpen: (t: Task) => void }) {
  const on = useStore((s) => s.settings.pet.on)
  return on ? <PetInner onOpen={onOpen} /> : null
}

function PetInner({ onOpen }: { onOpen: (t: Task) => void }) {
  const t = useT()
  const pet = useStore((s) => s.settings.pet)
  const setPet = useStore((s) => s.setPet)
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const home = useRef<Pos>(pet.x >= 0 ? { x: pet.x, y: pet.y } : { x: Math.round(innerWidth * 0.55), y: innerHeight - BOX - 16 })
  const [pos, setPos] = useState<Pos>(() => clamp(home.current))
  const [dur, setDur] = useState(0)
  const [flip, setFlip] = useState(false)
  const [tick, setTick] = useState(0)
  const [sleeping, setSleeping] = useState(false)
  const [cheer, setCheer] = useState(false)
  const [msg, setMsg] = useState<Msg | null>(null)
  const [menu, setMenu] = useState(false)
  const lastInput = useRef(Date.now())
  const active = useRef(0) // active minutes since the last rest
  const quiet = useRef(0) // no task messages until this time
  const busy = useRef(false) // dragging or walking
  const timers = useRef<number[]>([])
  const drag = useRef<{ dx: number; dy: number; x: number; y: number; moved: boolean } | null>(null)
  const prevXp = useRef(pet.xp)
  const msgTimer = useRef(0)
  const stage = stageOf(pet.xp), species = speciesOf(pet.seed || 1)

  const say = (m: Msg, ms = 14_000) => {
    clearTimeout(msgTimer.current)
    setMsg(m)
    msgTimer.current = window.setTimeout(() => setMsg(null), ms)
  }
  const later = (min: number) => { quiet.current = Date.now() + min * 60_000; clearTimeout(msgTimer.current); setMsg(null) }
  const hop = (ms = 2400) => { if (!still.current) { setCheer(true); timers.current.push(window.setTimeout(() => setCheer(false), ms)) } }
  const rest = (kind: 'break' | 'breathe') => { setMenu(false); setMsg(null); dispatchEvent(new CustomEvent('secondmind:rest', { detail: kind })) }

  // First launch picks the species once; it is stored so every tab and visit agrees.
  useEffect(() => { if (!pet.seed) setPet({ seed: 1 + Math.floor(Math.random() * 1e9) }) }, [pet.seed, setPet])

  // Growth: a rise in finished tasks makes it cheer, and a new form gets its own message.
  useEffect(() => {
    const before = prevXp.current
    prevXp.current = pet.xp
    if (pet.xp <= before) return
    hop()
    const was = stageOf(before), now = stageOf(pet.xp)
    if (was !== now) say({ text: t(was === 'egg' ? 'I hatched! Thank you for finishing tasks.' : 'I grew up!') }, 9000)
    else say({ text: t(PRAISE[Math.floor(Math.random() * PRAISE.length)]) }, 4000)
  }, [pet.xp]) // eslint-disable-line react-hooks/exhaustive-deps

  // Time: the 2-frame animation, sleep after a long idle, and counting active minutes for the rest message.
  useEffect(() => {
    let n = 0
    const input = () => { lastInput.current = Date.now(); setSleeping(false) }
    const events = ['pointermove', 'keydown', 'pointerdown'] as const
    events.forEach((e) => addEventListener(e, input, { passive: true }))
    const id = setInterval(() => {
      if (document.hidden) return
      n++
      if (!still.current) setTick(n)
      else if (n % 8 === 0) setTick((x) => x + 1)
      const idle = Date.now() - lastInput.current
      setSleeping(idle > PET.sleepMin * 60_000)
      if (n % 120 === 0 && idle < PET.idleMin * 60_000) {
        active.current++
        if (active.current >= PET.restMin && Date.now() > quiet.current && !modalOpen()) {
          say({ text: t('You have been at it for {n} minutes. Rest your eyes?', { n: Math.round(active.current) }), rest: true }, 40_000)
          active.current = PET.restMin - PET.restAgain
        }
      }
    }, 500)
    // a finished break or breathing exercise starts the count again
    const unsub = useStore.subscribe((s, p) => {
      const e = s.changelog.length > p.changelog.length ? s.changelog.at(-1) : null
      if (e && (e.kind === 'break' || e.kind === 'breathe')) { active.current = 0; setMsg((m) => (m?.rest ? null : m)) }
    })
    return () => { clearInterval(id); unsub(); events.forEach((e) => removeEventListener(e, input)) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Task messages: one every 15 to 25 minutes, only when it is a good moment; a hello the first time it is seen each day.
  useEffect(() => {
    let id = 0
    const today = () => format(new Date(), 'yyyy-MM-dd')
    const fire = () => {
      const { tasks, settings } = useStore.getState()
      const wait = document.hidden || modalOpen() || typing() || Date.now() < quiet.current || Date.now() - lastInput.current < 3000
      if (!wait) {
        const lines = petLines(tasks, today(), settings)
        const l = lines[Math.floor(Math.random() * lines.length)]
        if (l) say({ text: t(l.text, l.vars), taskId: l.taskId })
      }
      id = window.setTimeout(fire, wait ? 60_000 : nudgeDelay(Math.random()))
    }
    id = window.setTimeout(fire, nudgeDelay(Math.random()) / 3)
    const hello = window.setTimeout(() => {
      if (useStore.getState().settings.pet.seen === today()) return
      setPet({ seen: today() })
      say({ text: t('Hello! You have {n} open tasks.', { n: useStore.getState().tasks.length - doneCount(useStore.getState().tasks) }) }, 8000)
    }, 2500)
    return () => { clearTimeout(id); clearTimeout(hello) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Roaming: slow glides to a random spot, never while talking, dragged, asleep or while you type.
  useEffect(() => {
    if (still.current) return
    let id = 0
    const go = () => {
      const calm = document.hidden || sleepingRef.current || busy.current || typing() || Date.now() - lastInput.current < 2500 || msgRef.current || menuRef.current
      if (!calm) {
        const h = home.current, far = pet.x < 0
        const to = clamp(far ? { x: rand(16, innerWidth - BOX - 16), y: rand(innerHeight * 0.5, innerHeight - BOX - 8) } : { x: h.x + rand(-220, 220), y: h.y + rand(-120, 120) })
        const from = posRef.current, d = Math.hypot(to.x - from.x, to.y - from.y), secs = Math.max(1.5, d / 34)
        setFlip(to.x > from.x); setDur(secs); setPos(to); busy.current = true
        timers.current.push(window.setTimeout(() => { busy.current = false; setDur(0) }, secs * 1000))
      }
      id = window.setTimeout(go, rand(4000, 9000))
    }
    id = window.setTimeout(go, rand(3000, 6000))
    return () => clearTimeout(id)
  }, [pet.x]) // eslint-disable-line react-hooks/exhaustive-deps
  const posRef = useRef(pos), sleepingRef = useRef(sleeping), msgRef = useRef(msg), menuRef = useRef(menu)
  posRef.current = pos; sleepingRef.current = sleeping; msgRef.current = msg; menuRef.current = menu

  useEffect(() => { const r = () => setPos((p) => clamp(p)); addEventListener('resize', r); return () => removeEventListener('resize', r) }, [])
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearTimeout(msgTimer.current) }, [])
  useEffect(() => {
    if (!menu) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    const c = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('[data-pet]')) setMenu(false) }
    addEventListener('keydown', k); addEventListener('pointerdown', c)
    return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', c) }
  }, [menu])

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, x: e.clientX, y: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.moved = true; busy.current = true; setDur(0); setMenu(false)
    setPos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }))
  }
  const up = () => {
    const d = drag.current
    if (d?.moved) { home.current = pos; setPet({ x: Math.round(pos.x), y: Math.round(pos.y) }); busy.current = false }
  }
  const click = () => {
    if (drag.current?.moved) { drag.current = null; return }
    drag.current = null
    setMsg(null); hop(1200); setMenu((m) => !m)
  }

  const next = nextStage(pet.xp)
  const lbl = `${t('Pet')}: ${t(STAGE_NAMES[stage])}${stage === 'egg' ? '' : ' ' + t(NAMES[species])}`
  const right = pos.x > innerWidth - 260, below = pos.y < 170
  const card = 'absolute z-10 w-60 rounded-md border-2 border-foreground bg-card p-2.5 font-mono text-xs leading-snug text-foreground shadow-md'
  const side = right ? 'right-1' : 'left-1'
  const vert = below ? 'top-[calc(100%-14px)]' : 'bottom-[calc(100%-14px)]'
  return (
    <div className="pointer-events-none fixed inset-0 z-40 max-lg:hidden print:hidden">
      <div data-pet style={{ transform: `translate(${pos.x}px, ${pos.y}px)`, transition: dur ? `transform ${dur}s linear` : 'none', width: BOX, height: BOX }} className="absolute top-0 left-0">
        {msg && !menu && (
          <div role="status" className={cn(card, side, vert, 'pointer-events-auto')}>
            <button type="button" aria-label={t('Dismiss')} onClick={() => later(PET.laterMin)} className="absolute top-1 right-1 grid size-5 place-items-center rounded text-muted-foreground hover:text-foreground"><X className="size-3" /></button>
            {msg.taskId ? <button type="button" className="block pr-5 text-left underline-offset-2 hover:underline" onClick={() => { const task = useStore.getState().tasks.find((x) => x.id === msg.taskId); if (task) onOpen(task); setMsg(null) }}>{msg.text}</button> : <p className="pr-5">{msg.text}</p>}
            {msg.rest && (
              <div className="mt-2 flex gap-2">
                <button type="button" className="rounded border border-foreground px-1.5 py-0.5 hover:bg-foreground hover:text-background" onClick={() => rest('break')}>{t('Break')}</button>
                <button type="button" className="rounded border border-foreground px-1.5 py-0.5 hover:bg-foreground hover:text-background" onClick={() => rest('breathe')}>{t('Breathe')}</button>
                <button type="button" className="px-1.5 py-0.5 text-muted-foreground hover:text-foreground" onClick={() => later(PET.laterMin)}>{t('Later')}</button>
              </div>
            )}
          </div>
        )}
        {menu && (
          <div role="menu" aria-label={lbl} className={cn(card, side, vert, 'pointer-events-auto')}>
            <p className="font-medium">{t(STAGE_NAMES[stage])}{stage !== 'egg' && ` · ${t(NAMES[species])}`}</p>
            <p className="text-muted-foreground">{t('{n} tasks finished with me', { n: pet.xp })}</p>
            <p className="mb-2 text-muted-foreground">{next ? t('Next form after {n} more', { n: next.at - pet.xp }) : t('Fully grown')}</p>
            <div className="grid gap-1">
              <button role="menuitem" type="button" className="flex items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted" onClick={() => rest('break')}><Coffee className="size-3.5" />{t('Rest now')}</button>
              <button role="menuitem" type="button" className="flex items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted" onClick={() => { later(PET.quietMin); setMenu(false) }}><BellOff className="size-3.5" />{t('Quiet for an hour')}</button>
              <button role="menuitem" type="button" className="flex items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted" onClick={() => setPet({ on: false })}><EyeOff className="size-3.5" />{t('Hide the pet')}</button>
            </div>
          </div>
        )}
        <button type="button" aria-label={lbl} aria-expanded={menu} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click} className="pointer-events-auto block size-full cursor-grab touch-none rounded-lg text-foreground outline-offset-[-8px] active:cursor-grabbing">
          <PetSprite species={species} stage={stage} frame={sleeping ? 1 : (tick % 2) as 0 | 1} closed={tick % 8 === 0} sleep={sleeping} cheer={cheer} cracked={stage === 'egg' && pet.xp > 0} flip={flip} className={cn(cheer && 'pet-hop')} />
        </button>
      </div>
    </div>
  )
}
