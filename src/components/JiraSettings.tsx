import { Eye, EyeOff, Plug } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Section } from '@/components/ui/section'
import { testJira } from '@/lib/jiraApi'
import { useT } from '@/lib/i18n'
import { useStore } from '@/store'
import { JiraMapping } from './JiraMapping'

/** Jira Cloud connection (site, email, API token), kept in this browser only and never part of a backup. */
export function JiraSettings({ onImport }: { onImport: () => void }) {
  const t = useT()
  const jira = useStore((s) => s.settings.jira) ?? { site: '', email: '', token: '' }
  const setSettings = useStore((s) => s.setSettings)
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof jira>) => { setMsg(null); setSettings({ jira: { ...jira, ...p } }) }
  const ready = !!(jira.site.trim() && jira.email.trim() && jira.token.trim())
  const test = async () => {
    setBusy(true)
    try { setMsg({ ok: true, text: t('Connected as {name}', { name: (await testJira(jira)).name }) }) } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setBusy(false)
  }
  return (
    <Section title={t('Jira')}>
      <p className="text-xs text-muted-foreground">{t('Jira Cloud only. Create an API token in your Atlassian account (Security, API tokens). It stays in this browser and is not part of backups.')}</p>
      <Input className="h-9" value={jira.site} placeholder="yourco.atlassian.net" aria-label={t('Jira site')} autoComplete="off" onChange={(e) => set({ site: e.target.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '') })} />
      <Input className="h-9" type="email" value={jira.email} placeholder={t('Account email')} aria-label={t('Account email')} autoComplete="off" onChange={(e) => set({ email: e.target.value.trim() })} />
      <div className="relative">
        <Input className="h-9 pr-9" type={show ? 'text' : 'password'} value={jira.token} placeholder={t('API token')} aria-label={t('API token')} autoComplete="off" onChange={(e) => set({ token: e.target.value.trim() })} />
        <button type="button" onClick={() => setShow(!show)} aria-label={t(show ? 'Hide token' : 'Show token')} className="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="h-8 min-w-fit flex-1 rounded-lg" disabled={!ready || busy} onClick={test}><Plug />{t('Test connection')}</Button>
        <Button type="button" size="sm" className="h-8 min-w-fit flex-1 rounded-lg bg-foreground text-background hover:bg-foreground/90" disabled={!ready} onClick={onImport}>{t('Import from Jira')}</Button>
      </div>
      <JiraMapping />
      {msg && <p role="status" className={msg.ok ? 'text-xs text-emerald-600 dark:text-emerald-400' : 'text-xs text-destructive'}>{msg.text}</p>}
    </Section>
  )
}
