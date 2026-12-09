const MIN = 24, INSET = 3, SIZE = 4, PAD = 12

/** Thumb length and offset inside a track, or null when nothing scrolls. */
export function thumb(scroll: number, client: number, total: number, track: number): { size: number; offset: number } | null {
  if (total <= client + 1 || track <= 0) return null
  const size = Math.min(track, Math.max(MIN, (client / total) * track))
  return { size, offset: (scroll / (total - client)) * (track - size) }
}

/** Floating scroll indicators: native bars are hidden in CSS, so showing one never shifts layout. Indicator only, not draggable. */
export function trackScrollbars() {
  const bar = () => { const d = document.createElement('div'); d.className = 'scroll-thumb'; d.setAttribute('aria-hidden', 'true'); document.body.append(d); return d }
  let v: HTMLElement, h: HTMLElement, timer = 0
  addEventListener('scroll', (e) => {
    v ??= bar(); h ??= bar()
    const doc = e.target === document
    const el = (doc ? document.scrollingElement : e.target) as HTMLElement | null
    if (!el || !('scrollTop' in el)) return
    const r = doc ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : el.getBoundingClientRect()
    const cw = doc ? innerWidth : el.clientWidth, ch = doc ? innerHeight : el.clientHeight
    const y = thumb(el.scrollTop, ch, el.scrollHeight, ch - 2 * PAD), x = thumb(el.scrollLeft, cw, el.scrollWidth, cw - 2 * PAD)
    const place = (b: HTMLElement, t: ReturnType<typeof thumb>, vertical: boolean) => {
      if (!t) return b.removeAttribute('data-on')
      Object.assign(b.style, vertical
        ? { left: `${r.right - SIZE - INSET}px`, top: `${r.top + PAD + t.offset}px`, width: `${SIZE}px`, height: `${t.size}px` }
        : { left: `${r.left + PAD + t.offset}px`, top: `${r.bottom - SIZE - INSET}px`, width: `${t.size}px`, height: `${SIZE}px` })
      b.setAttribute('data-on', '')
    }
    place(v, y, true); place(h, x, false)
    clearTimeout(timer)
    timer = window.setTimeout(() => { v.removeAttribute('data-on'); h.removeAttribute('data-on') }, 800)
  }, { capture: true, passive: true })
}
