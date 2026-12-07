import { useEffect } from 'react'
import { useStore } from '@/store'

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator

/** Keeps the screen on while this tab is visible. The browser drops the lock when the tab is hidden, so ask again when it returns. */
export function useWakeLock() {
  const on = useStore((s) => !!s.settings.awake)
  useEffect(() => {
    if (!on || !wakeLockSupported()) return
    let lock: WakeLockSentinel | null = null
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { lock = l }).catch(() => {}) }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}) }
  }, [on])
}
