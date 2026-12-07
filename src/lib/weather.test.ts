import { describe, expect, it } from 'vitest'
import { fmtTemp, wmo } from './weather'

describe('weather', () => {
  it('maps WMO codes to icons', () => {
    expect(wmo(0).icon).toBe('Sun')
    expect(wmo(2).icon).toBe('CloudSun')
    expect(wmo(3).icon).toBe('Cloud')
    expect(wmo(45).icon).toBe('CloudFog')
    expect(wmo(63).icon).toBe('CloudRain')
    expect(wmo(81).icon).toBe('CloudRain')
    expect(wmo(73).icon).toBe('CloudSnow')
    expect(wmo(95).icon).toBe('CloudLightning')
  })
  it('formats temperature in C or F', () => {
    expect(fmtTemp(23.6, false)).toBe('24°C')
    expect(fmtTemp(0, true)).toBe('32°F')
    expect(fmtTemp(-3.4, false)).toBe('-3°C')
  })
})
