import { describe, expect, it } from 'vitest'
import { translate } from './i18n'
import { TH } from './th'

const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.*', '!/src/lib/th.ts'], { query: '?raw', import: 'default', eager: true })

describe('i18n', () => {
  it('fills placeholders and falls back to English', () => {
    expect(translate('en', 'Last {n} weeks', { n: 8 })).toBe('Last 8 weeks')
    expect(translate('th', 'Last {n} weeks', { n: 8 })).toBe('8 สัปดาห์ล่าสุด')
    expect(translate('th', 'Not in the dictionary {n}', { n: 1 })).toBe('Not in the dictionary 1')
  })
  it('every literal t("…") key in the source has a Thai entry', () => {
    const missing = new Set<string>()
    for (const src of Object.values(sources)) {
      for (const m of src.matchAll(/\bt{1,2}\(\s*'((?:[^'\\]|\\.)*)'/g)) {
        const k = m[1].replace(/\\'/g, "'")
        if (!(k in TH)) missing.add(k)
      }
    }
    expect([...missing]).toEqual([])
  })
  it('keeps the same placeholders in Thai', () => {
    for (const [k, v] of Object.entries(TH)) expect(v.match(/\{\w+\}/g)?.sort() ?? []).toEqual(k.match(/\{\w+\}/g)?.sort() ?? [])
  })
})
