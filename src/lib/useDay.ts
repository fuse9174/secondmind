import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { msToMidnight } from './live'

const ymd = () => format(new Date(), 'yyyy-MM-dd')

/** Today as yyyy-MM-dd; changes at midnight and when a sleeping tab wakes up, so a tab left open all week stays correct. */
export function useDay() {
  const [day, setDay] = useState(ymd)
  useEffect(() => {
    const check = () => setDay(ymd())
    let id = setTimeout(function tick() { check(); id = setTimeout(tick, msToMidnight(new Date())) }, msToMidnight(new Date()))
    document.addEventListener('visibilitychange', check)
    addEventListener('focus', check)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', check); removeEventListener('focus', check) }
  }, [])
  return day
}
