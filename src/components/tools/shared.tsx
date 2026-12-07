import { useEffect, useState } from 'react'
import { highlight, type HlLang } from '@/lib/tools'
import { cn } from '@/lib/utils'

export const area = 'h-[40vh] resize-none rounded-xl bg-card-raised font-mono text-xs leading-5 whitespace-pre'

export function useDebounced<T>(v: T, ms = 250): T {
  const [d, setD] = useState(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}

export function Code({ text, lang }: { text: string; lang: HlLang | null }) {
  return <>{highlight(text, lang).map((t, i) => <span key={i} className={cn(t.cls && `syn-${t.cls}`)}>{t.text}</span>)}</>
}

export function ErrorBox({ text }: { text: string }) {
  return text ? <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{text}</p> : null
}

export const outClass = cn(area, 'overflow-auto rounded-xl border border-input p-3 shadow-xs')
