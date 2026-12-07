import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchWeather, fmtTemp, readCache, wmo, type Weather as W } from '@/lib/weather'

const ICONS = { Sun, CloudSun, Cloud, CloudFog, CloudRain, CloudSnow, CloudLightning }

/** Current weather for the browser's location; renders nothing when location is denied or the request fails. */
export function Weather() {
  const [w, setW] = useState<W | null>(() => readCache())
  useEffect(() => {
    if (w || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (p) => fetchWeather(p.coords.latitude, p.coords.longitude).then(setW).catch(() => {}),
      () => {}, { timeout: 8000, maximumAge: 30 * 60 * 1000 },
    )
  }, [w])
  if (!w) return null
  const { icon, text } = wmo(w.code)
  const Icon = ICONS[icon]
  return (
    <span className="float inline-flex h-9 items-center gap-2 rounded-xl border bg-card px-3 text-sm" title={text}>
      <Icon className="size-4 text-muted-foreground" aria-hidden />
      <span className="font-mono">{fmtTemp(w.temp, navigator.language === 'en-US')}</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}
