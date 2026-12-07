import { useMemo, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { area, ErrorBox, useDebounced } from './shared'

const FLAGS = ['g', 'i', 'm', 's'] as const
const MAX = 200

export function Regex() {
  const [pattern, setPattern] = useState('(\\w+)@(\\w+\\.com)')
  const [flags, setFlags] = useState<string[]>(['g'])
  const [text, setText] = useState('ana@acme.com, bo@beta.com')
  const dp = useDebounced(pattern), dt = useDebounced(text)
  const r = useMemo(() => {
    if (!dp) return { parts: [{ t: dt, hit: false }], matches: [] as RegExpMatchArray[], error: '' }
    try {
      const re = new RegExp(dp, flags.includes('g') ? flags.join('') : flags.join('') + 'g')
      const all = [...dt.matchAll(re)].filter((m) => m[0] !== '').slice(0, MAX)
      const matches = flags.includes('g') ? all : all.slice(0, 1)
      const parts: { t: string; hit: boolean }[] = []
      let at = 0
      for (const m of matches) { parts.push({ t: dt.slice(at, m.index), hit: false }, { t: m[0], hit: true }); at = m.index! + m[0].length }
      parts.push({ t: dt.slice(at), hit: false })
      return { parts, matches, error: '' }
    } catch (e) { return { parts: [{ t: dt, hit: false }], matches: [], error: e instanceof Error ? e.message : String(e) } }
  }, [dp, dt, flags])
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Label htmlFor="re-p" className="shrink-0">Pattern</Label>
        <Input id="re-p" className="h-9 max-w-md font-mono text-xs" value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} />
        {FLAGS.map((f) => (
          <Label key={f} className="gap-2 font-mono"><Checkbox checked={flags.includes(f)} onCheckedChange={(c) => setFlags(c ? [...flags, f] : flags.filter((x) => x !== f))} />{f}</Label>
        ))}
        {!r.error && <span className="font-mono text-sm text-muted-foreground">{r.matches.length}{r.matches.length === MAX ? '+' : ''} {r.matches.length === 1 ? 'match' : 'matches'}</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="re-t">Test text</Label>
          <Textarea id="re-t" className={area} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>Matches</Label>
          <pre aria-label="Highlighted matches" className="h-[40vh] overflow-auto rounded-xl border border-input bg-card-raised p-3 font-mono text-xs leading-5 whitespace-pre-wrap shadow-xs">
            {r.parts.map((p, i) => (p.hit ? <mark key={i} className="rounded bg-[var(--q3-dot)]/30 text-foreground">{p.t}</mark> : <span key={i}>{p.t}</span>))}
          </pre>
        </div>
      </div>
      {r.matches.length > 0 && r.matches.some((m) => m.length > 1) && (
        <table className="w-full border-collapse text-xs" aria-label="Groups">
          <thead><tr className="text-left text-muted-foreground"><th className="border-b px-2 py-1 font-normal">#</th><th className="border-b px-2 py-1 font-normal">Match</th><th className="border-b px-2 py-1 font-normal">Groups</th></tr></thead>
          <tbody>
            {r.matches.slice(0, 20).map((m, i) => (
              <tr key={i}><td className="border-b px-2 py-1 font-mono">{m.index}</td><td className="border-b px-2 py-1 font-mono">{m[0]}</td><td className="border-b px-2 py-1 font-mono">{m.slice(1).map((g, k) => `$${k + 1}=${g ?? ''}`).join('  ')}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <ErrorBox text={r.error} />
    </div>
  )
}
