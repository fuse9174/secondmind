import { useLayoutEffect, useRef, useState } from 'react'

/** Position of the element matching `sel` inside the ref'd container, so one pill can slide to the selected option. */
export function useSlider<T extends HTMLElement>(sel: string) {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const a = el.querySelector<HTMLElement>(sel)
      if (a) setBox((b) => (b && b.x === a.offsetLeft && b.y === a.offsetTop && b.w === a.offsetWidth && b.h === a.offsetHeight ? b : { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight }))
    }
    measure()
    const mo = new MutationObserver(measure)
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-state', 'aria-checked'] })
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const id = requestAnimationFrame(() => setReady(true)) // no slide on the first paint
    return () => { mo.disconnect(); ro.disconnect(); cancelAnimationFrame(id) }
  }, [sel])
  const style = box ? ({ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h } as React.CSSProperties) : { opacity: 0 }
  return { ref, style, ready }
}
