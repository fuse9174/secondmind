import { useCallback } from 'react'

export const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

/**
 * autoFocus for fields in sheets and dialogs. On a touch screen the keyboard would rise while the sheet is still sliding in and the two
 * motions fight (jump, shift, zoom), so there the focus waits until the slide has finished. Elsewhere it is the normal autoFocus.
 */
export function useAutoFocus<T extends HTMLElement>(autoFocus?: boolean) {
  const late = !!autoFocus && coarse()
  // a callback ref runs when the field mounts, which for a dialog is when it opens
  const ref = useCallback((el: T | null) => { if (el && late) setTimeout(() => el.isConnected && el.focus({ preventScroll: true }), 280) }, [late])
  return { ref, autoFocus: late ? undefined : autoFocus }
}

export const mergeRefs = <T,>(...refs: (React.Ref<T> | undefined)[]) => (el: T | null) => {
  for (const r of refs) if (typeof r === 'function') r(el); else if (r) (r as React.RefObject<T | null>).current = el
}
