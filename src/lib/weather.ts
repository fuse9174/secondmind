export type Weather = { temp: number; code: number; at: number }

const KEY = 'tk-weather'
const TTL = 30 * 60 * 1000

/** WMO weather code → lucide icon name and description. */
export function wmo(code: number): { icon: 'Sun' | 'CloudSun' | 'Cloud' | 'CloudFog' | 'CloudRain' | 'CloudSnow' | 'CloudLightning'; text: string } {
  if (code === 0) return { icon: 'Sun', text: 'Clear' }
  if (code <= 2) return { icon: 'CloudSun', text: 'Partly cloudy' }
  if (code === 3) return { icon: 'Cloud', text: 'Overcast' }
  if (code <= 48) return { icon: 'CloudFog', text: 'Fog' }
  if (code <= 67 || (code >= 80 && code <= 82)) return { icon: 'CloudRain', text: 'Rain' }
  if (code <= 77 || code === 85 || code === 86) return { icon: 'CloudSnow', text: 'Snow' }
  return { icon: 'CloudLightning', text: 'Thunderstorm' }
}

export const fmtTemp = (c: number, fahrenheit: boolean) => (fahrenheit ? `${Math.round((c * 9) / 5 + 32)}°F` : `${Math.round(c)}°C`)

export const readCache = (now = Date.now()): Weather | null => {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Weather | null
    return w && now - w.at < TTL ? w : null
  } catch { return null }
}

/** Only coordinates rounded to 2 decimals (about 1 km) leave the browser. */
export async function fetchWeather(lat: number, lon: number): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code&timezone=auto`
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Weather ${r.status}`)
  const j = (await r.json()) as { current: { temperature_2m: number; weather_code: number } }
  const w = { temp: j.current.temperature_2m, code: j.current.weather_code, at: Date.now() }
  localStorage.setItem(KEY, JSON.stringify(w))
  return w
}

export const clearWeather = () => localStorage.removeItem(KEY)
