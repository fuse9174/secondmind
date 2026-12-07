import { Check, ClipboardPaste, Copy, Eraser, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { type HlLang } from '@/lib/tools'
import { cn } from '@/lib/utils'
import { Code } from './shared'

export function PaneBtn({ icon: Icon, label, onClick, disabled }: { icon: typeof Copy; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label}
      className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40">
      <Icon className="size-3.5" />{label}
    </button>
  )
}

/** A bordered pane with a slim header (title left, actions right). No fill, so it sits on the page. */
export function Pane({ title, actions, tint, className, children }: { title: React.ReactNode; actions?: React.ReactNode; tint?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-section', tint && 'bg-secondary/40', className)}>
      <header className="flex h-9 shrink-0 items-center gap-1 border-b px-3 text-xs text-muted-foreground">
        <h3 className="mr-auto font-medium text-foreground">{title}</h3>{actions}
      </header>
      {children}
    </section>
  )
}

const body = 'min-h-[40vh] flex-1 p-3 font-mono text-[13px] leading-6'

export function InPane({ title = 'Input', label, value, onChange, placeholder, example, className }: { title?: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; example?: string; className?: string }) {
  return (
    <Pane title={title} className={className} actions={<>
      {example !== undefined && <PaneBtn icon={Sparkles} label="Example" onClick={() => onChange(example)} />}
      <PaneBtn icon={ClipboardPaste} label="Paste" onClick={() => navigator.clipboard?.readText().then(onChange).catch(() => {})} />
      <PaneBtn icon={Eraser} label="Clear" disabled={!value} onClick={() => onChange('')} />
    </>}>
      <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} spellCheck={false}
        className={cn(body, 'w-full resize-none bg-transparent whitespace-pre outline-none placeholder:text-muted-foreground')} />
    </Pane>
  )
}

export function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return <PaneBtn icon={ok ? Check : Copy} label={ok ? 'Copied' : 'Copy'} disabled={!text} onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200) }} />
}

export function OutPane({ title = 'Output', label, text, lang = null, empty = 'Output appears here', actions, className }: { title?: string; label: string; text: string; lang?: HlLang | null; empty?: string; actions?: React.ReactNode; className?: string }) {
  return (
    <Pane title={title} tint className={className} actions={<>{actions}<CopyBtn text={text} /></>}>
      <pre aria-label={label} className={cn(body, 'overflow-auto whitespace-pre')}>
        {text ? <Code text={text} lang={lang} /> : <span className="font-sans text-sm text-muted-foreground">{empty}</span>}
      </pre>
    </Pane>
  )
}

/** Two panes side by side on wide screens. */
export const Split = ({ children }: { children: React.ReactNode }) => <div className="grid gap-4 lg:grid-cols-2">{children}</div>

/** A row of small controls above the panes. */
export const Controls = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{children}</div>
