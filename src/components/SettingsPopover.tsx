import { Download, LayoutTemplate, Settings, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Stepper } from '@/components/Stepper'
import { Section } from '@/components/ui/section'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { clearWeather } from '@/lib/weather'
import { useT } from '@/lib/i18n'
import { cn, navRow } from '@/lib/utils'
import { useStore } from '@/store'
import { TemplatesDialog } from './TemplatesDialog'

export function SettingsPopover({ onBackup }: { onBackup: () => void }) {
  const days = useStore((s) => s.settings.urgentDays)
  const setDays = useStore((s) => s.setUrgentDays)
  const staleDays = useStore((s) => s.settings.staleDays)
  const setStale = useStore((s) => s.setStaleDays)
  const mapOpacity = useStore((s) => s.settings.mapOpacity)
  const setMapOpacity = useStore((s) => s.setMapOpacity)
  const lang = useStore((s) => s.settings.lang)
  const setLang = useStore((s) => s.setLang)
  const t = useT()
  const count = useStore((s) => s.tasks.length)
  const reset = useStore((s) => s.reset)
  const [pop, setPop] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [tpl, setTpl] = useState(false)
  return (
    <>
      <Popover open={pop} onOpenChange={setPop}>
        <PopoverTrigger asChild>
          <button className={navRow} aria-label={t('Settings')}><Settings className="size-4" /><span className="max-lg:hidden">{t('Settings')}</span></button>
        </PopoverTrigger>
        <PopoverContent side="right" align="end" className="grid w-80 gap-2 p-2">
          <Section>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">{t('Language')}</span>
              <div role="radiogroup" aria-label={t('Language')} className="inline-flex rounded-xl border p-0.5">
                {([['en', 'English'], ['th', 'ไทย']] as const).map(([k, l]) => (
                  <button key={k} role="radio" aria-checked={lang === k} onClick={() => setLang(k)} className={cn('h-8 rounded-lg px-3 text-sm', lang === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-hover')}>{l}</button>
                ))}
              </div>
            </div>
          </Section>
          <Section>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Urgent when due within')}</h3><p className="text-xs text-muted-foreground">{t('days. Applies to tasks with Urgent set to Auto.')}</p></div>
              <Stepper label={t('Urgent when due within (days)')} min={1} max={30} value={days} onChange={setDays} />
            </div>
          </Section>
          <Section>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Flag Waiting after')}</h3><p className="text-xs text-muted-foreground">{t('days without an update.')}</p></div>
              <Stepper label={t('Flag Waiting after (days)')} min={1} max={60} value={staleDays} onChange={setStale} />
            </div>
          </Section>
          <Section>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Minimap opacity')}</h3><p className="text-xs text-muted-foreground">{t('Dependencies diagram')}</p></div>
              <div className="flex items-center gap-2">
                <input type="range" min={30} max={100} step={5} value={Math.round(mapOpacity * 100)} onChange={(e) => setMapOpacity(+e.target.value / 100)} aria-label={t('Minimap opacity')} className="h-1.5 w-24 accent-foreground" />
                <span className="w-9 text-right font-mono text-xs text-muted-foreground">{Math.round(mapOpacity * 100)}%</span>
              </div>
            </div>
          </Section>
          <Section className="gap-0.5">
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg" onClick={() => { setPop(false); setTpl(true) }}>
              <LayoutTemplate /> {t('Task templates')}
            </Button>
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg text-destructive hover:text-destructive" onClick={() => { setPop(false); setConfirm(true) }}>
              <Trash2 /> {t('Clear all data')}
            </Button>
          </Section>
        </PopoverContent>
      </Popover>
      <TemplatesDialog open={tpl} onClose={() => setTpl(false)} />
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Clear all data?</DialogTitle>
            <DialogDescription>
              This deletes {count} {count === 1 ? 'task' : 'tasks'}, your settings, filters and the cached weather from this browser. It cannot be undone. Download a backup first if you may need them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="outline" className="rounded-xl" onClick={onBackup}><Download /> Download backup</Button>
            <div className="flex gap-2">
              <Button variant="outline" className="rounded-xl" onClick={() => setConfirm(false)}>Cancel</Button>
              <Button className="rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={() => { reset(); clearWeather(); setConfirm(false) }}>Delete everything</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
