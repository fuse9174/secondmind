import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/store'
import { backupJson } from './backup'
import { canWrite, getHandle, regrant, writeBackup } from './autobackup'
import { reminders } from './notify'

/** Desktop reminders while the tab is open: checks every minute, shows each reminder once. */
export function useReminders(today: string) {
  useEffect(() => {
    const check = () => {
      const { settings, tasks, markNotified } = useStore.getState()
      if (!settings.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      const fresh = reminders(tasks, today, settings.staleDays, settings.notified)
      fresh.forEach((r) => { const n = new Notification(r.title, { body: r.body, tag: r.key }); n.onclick = () => window.focus() })
      if (fresh.length) markNotified(fresh.map((r) => r.key))
    }
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [today])
}

/** Rewrites the chosen backup file when data changed (at most every 5 minutes). Returns true when the browser needs the user to grant access again. */
export function useAutoBackup() {
  const on = useStore((s) => s.settings.autoBackup)
  const [needs, setNeeds] = useState(false)
  const last = useRef('')
  const again = useRef<(ask: boolean) => void>(() => {})
  useEffect(() => {
    if (!on) return
    const run = async (ask = false) => {
      const h = await getHandle().catch(() => undefined)
      if (!h) return
      if (!(await canWrite(h))) { if (!ask || !(await regrant(h))) return setNeeds(true) }
      setNeeds(false)
      const s = useStore.getState()
      const text = backupJson(s)
      if (text === last.current) return
      await writeBackup(h, text).then(() => { last.current = text; s.markBackup() }).catch(() => setNeeds(true))
    }
    run()
    const id = setInterval(run, 5 * 60_000)
    again.current = run
    return () => clearInterval(id)
  }, [on])
  return { needs, reconnect: () => again.current(true) }
}
