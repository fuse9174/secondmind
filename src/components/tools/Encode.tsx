import { useMemo, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { decodeJwt, fromBase64, JWT_RE, toBase64 } from '@/lib/devtools'
import { area, Code, ErrorBox, outClass, useDebounced } from './shared'

const MODES = { 'b64-enc': 'Base64 encode', 'b64-dec': 'Base64 decode', 'url-enc': 'URL encode', 'url-dec': 'URL decode', jwt: 'JWT decode' } as const
type Mode = keyof typeof MODES

function guess(t: string): Mode {
  const s = t.trim()
  if (JWT_RE.test(s)) return 'jwt'
  if (/%[0-9a-f]{2}/i.test(s)) return 'url-dec'
  if (s.length >= 8 && s.length % 4 === 0 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(s)) { try { fromBase64(s); return 'b64-dec' } catch { /* not base64 text */ } }
  return 'b64-enc'
}

export function Encode() {
  const [input, setInput] = useState('')
  const [pick, setPick] = useState<'auto' | Mode>('auto')
  const text = useDebounced(input)
  const mode: Mode = pick === 'auto' ? guess(text) : pick
  const r = useMemo(() => {
    if (!text.trim()) return { text: '', lang: null as 'json' | null, note: '', error: '' }
    try {
      if (mode === 'b64-enc') return { text: toBase64(text), lang: null, note: '', error: '' }
      if (mode === 'b64-dec') return { text: fromBase64(text), lang: null, note: '', error: '' }
      if (mode === 'url-enc') return { text: encodeURIComponent(text), lang: null, note: '', error: '' }
      if (mode === 'url-dec') return { text: decodeURIComponent(text.replace(/\+/g, ' ')), lang: null, note: '', error: '' }
      const j = decodeJwt(text)
      const dates = Object.entries(j.dates).map(([k, v]) => `${k}: ${v}`).join('\n')
      const body = JSON.stringify({ header: j.header, payload: j.payload }, null, 2)
      return { text: body, lang: 'json' as const, note: `${j.expired === null ? 'No exp claim' : j.expired ? 'Expired' : 'Not expired'}${dates ? '\n' + dates : ''}\nSignature is not verified`, error: '' }
    } catch (e) { return { text: '', lang: null, note: '', error: e instanceof Error ? e.message : String(e) } }
  }, [text, mode])
  return (
    <div className="grid gap-3">
      <Select value={pick} onValueChange={(v) => setPick(v as 'auto' | Mode)}>
        <SelectTrigger className="h-9 w-52" aria-label="Operation"><SelectValue>{pick === 'auto' ? `Auto · ${MODES[mode]}` : MODES[pick]}</SelectValue></SelectTrigger>
        <SelectContent><SelectItem value="auto">Auto</SelectItem>{(Object.keys(MODES) as Mode[]).map((m) => <SelectItem key={m} value={m}>{MODES[m]}</SelectItem>)}</SelectContent>
      </Select>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="en-in">Input</Label>
          <Textarea id="en-in" className={area} spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Text, Base64, URL-encoded text or a JWT" />
        </div>
        <div className="grid gap-1.5">
          <Label>Output</Label>
          <pre aria-label="Encoded output" className={outClass}><Code text={r.text} lang={r.lang} /></pre>
        </div>
      </div>
      {r.note && <p className="whitespace-pre-line rounded-xl border bg-card px-3 py-2 font-mono text-xs text-muted-foreground">{r.note}</p>}
      <ErrorBox text={r.error} />
    </div>
  )
}
