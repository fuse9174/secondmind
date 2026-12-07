import { useCallback, useEffect } from 'react'
import { useStore } from '@/store'
import { TH } from './th'

export type Lang = 'en' | 'th'

/** The English text is the key. Thai falls back to English when a key is missing. `{n}` style placeholders are filled from vars. */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const text = (lang === 'th' && TH[key]) || key
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text
}

export function useT() {
  const lang = useStore((s) => s.settings.lang)
  return useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang])
}

/** Keeps <html lang> in step with the setting (screen readers and Thai line breaking). */
export function useHtmlLang() {
  const lang = useStore((s) => s.settings.lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
}
