import { useEffect, useRef } from 'react'

/** A soft glow behind the page that eases toward the pointer. Still when the user prefers less motion. */
export function Glow() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = el.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let x = innerWidth * 0.7, y = innerHeight * 0.25, tx = x, ty = y, raf = 0
    const paint = () => { node.style.setProperty('--mx', `${x}px`); node.style.setProperty('--my', `${y}px`) }
    const tick = () => {
      x += (tx - x) * 0.025; y += (ty - y) * 0.025; paint()
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0
    }
    const move = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; if (still) { x = tx; y = ty; paint() } else if (!raf) raf = requestAnimationFrame(tick) }
    paint()
    addEventListener('pointermove', move)
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])
  return <div ref={el} aria-hidden className="glow pointer-events-none fixed inset-0 -z-10 print:hidden" />
}
