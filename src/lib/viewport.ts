/**
 * Phone keyboard handling. iOS keeps the layout viewport full height and only shrinks the visual one, so fixed sheets end up
 * under the keyboard: `--kb` (height covered) and `--vvh` (visible height) let sheets sit above it and scroll inside what is left.
 * `html[data-kb]` is set while a field is focused on a touch device so the tab bar and floating button get out of the way.
 */
const editable = (el: Element | null) => !!el?.matches('input:not([type=checkbox],[type=radio],[type=range],[type=file]), textarea, select, [contenteditable=true]')

export function trackViewport() {
  const root = document.documentElement
  const vv = window.visualViewport
  const coarse = matchMedia('(pointer: coarse)')
  const sync = () => {
    const h = vv?.height ?? innerHeight
    root.style.setProperty('--vvh', `${Math.round(h)}px`)
    root.style.setProperty('--kb', `${Math.max(0, Math.round(innerHeight - h - (vv?.offsetTop ?? 0)))}px`)
    if (coarse.matches && editable(document.activeElement)) root.dataset.kb = ''; else delete root.dataset.kb
  }
  vv?.addEventListener('resize', sync); vv?.addEventListener('scroll', sync)
  addEventListener('resize', sync)
  addEventListener('focusin', (e) => {
    sync()
    // the browser already scrolls a focused field into view; a second smooth scroll made the page drift, so only a field hidden behind the keyboard gets a plain nudge
    if (coarse.matches && editable(e.target as Element) && !(e.target as Element).closest('[data-slot=dialog-content],[data-slot=popover-content]')) setTimeout(() => (e.target as HTMLElement).scrollIntoView({ block: 'nearest' }), 320)
  })
  addEventListener('focusout', () => setTimeout(sync, 50))
  sync()
  // the browser bar / status bar follows the app theme
  const bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
  new MutationObserver(() => { if (bar) bar.content = root.classList.contains('dark') ? '#141416' : '#ebebea' }).observe(root, { attributes: true, attributeFilter: ['class'] })
}
