import { Download, LayoutTemplate, Settings, Trash2, Upload, X } from 'lucide-react'
import { format } from 'date-fns'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DateField } from '@/components/DateField'
import { Stepper } from '@/components/Stepper'
import { Checkbox } from '@/components/ui/checkbox'
import { autoBackupSupported, clearHandle, pickFile, writeBackup } from '@/lib/autobackup'
import { backupJson } from '@/lib/backup'
import { Section } from '@/components/ui/section'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { wakeLockSupported } from '@/lib/useWakeLock'
import { clearWeather } from '@/lib/weather'
import { useT } from '@/lib/i18n'
import { cn, fd, navLabel, navRow } from '@/lib/utils'
import { useStore } from '@/store'
import { JiraSettings } from './JiraSettings'
import { TemplatesDialog } from './TemplatesDialog'

export function SettingsPopover({ onBackup, onImport, onJira }: { onBackup: () => void; onImport: () => void; onJira: () => void }) {
  const days = useStore((s) => s.settings.urgentDays)
  const setDays = useStore((s) => s.setUrgentDays)
  const { workDays, holidays } = useStore((s) => s.settings)
  const { toggleWorkDay, addHoliday, removeHoliday } = useStore()
  const staleDays = useStore((s) => s.settings.staleDays)
  const setStale = useStore((s) => s.setStaleDays)
  const mapOpacity = useStore((s) => s.settings.mapOpacity)
  const setMapOpacity = useStore((s) => s.setMapOpacity)
  const lang = useStore((s) => s.settings.lang)
  const setLang = useStore((s) => s.setLang)
  const t = useT()
  const count = useStore((s) => s.tasks.length)
  const reset = useStore((s) => s.reset)
  const { notify: remind, autoBackup, awake, pet } = useStore((s) => s.settings)
  const setPet = useStore((s) => s.setPet)
  const setSettings = useStore((s) => s.setSettings)
  const [denied, setDenied] = useState(false)
  const toggleRemind = async (on: boolean) => {
    if (!on) return setSettings({ notify: false })
    const p = typeof Notification === 'undefined' ? 'denied' : await Notification.requestPermission()
    setDenied(p !== 'granted')
    setSettings({ notify: p === 'granted' })
  }
  const toggleBackup = async (on: boolean) => {
    if (!on) { await clearHandle().catch(() => {}); return setSettings({ autoBackup: false }) }
    try { const h = await pickFile(); await writeBackup(h, backupJson(useStore.getState())); setSettings({ autoBackup: true }); useStore.getState().markBackup() } catch { /* picker cancelled */ }
  }
  const [pop, setPop] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [tpl, setTpl] = useState(false)
  return (
    <>
      <Popover open={pop} onOpenChange={setPop}>
        <PopoverTrigger asChild>
          <button className={navRow} aria-label={t('Settings')} title={t('Settings')}><Settings className="size-4 shrink-0" /><span className={navLabel}>{t('Settings')}</span></button>
        </PopoverTrigger>
        <PopoverContent side="right" align="end" className="max-h-[85vh] w-80 overflow-y-auto p-2">
          <div className="grid gap-2">
          <Section className="gap-0 divide-y py-0 [&>div]:py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">{t('Language')}</span>
              <div role="radiogroup" aria-label={t('Language')} className="inline-flex rounded-xl border p-0.5">
                {([['en', 'English'], ['th', 'ไทย']] as const).map(([k, l]) => (
                  <button key={k} role="radio" aria-checked={lang === k} onClick={() => setLang(k)} className={cn('h-8 rounded-lg px-3 text-sm', lang === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-hover')}>{l}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Urgent window')}</h3><p className="text-xs text-muted-foreground">{t('Working days before due, for Urgent set to Auto')}</p></div>
              <Stepper label={t('Urgent when due within (working days)')} min={1} max={30} value={days} onChange={setDays} />
            </div>
            <div className="grid gap-1.5">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Work days')}</h3><p className="text-xs text-muted-foreground">{t('Only these days count toward Urgent')}</p></div>
              <div role="group" aria-label={t('Work days')} className="flex gap-1">
                {([[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const).map(([d, l]) => (
                  <button key={d} type="button" aria-pressed={workDays.includes(d)} onClick={() => toggleWorkDay(d)}
                    className={cn('h-8 flex-1 rounded-lg border text-xs', workDays.includes(d) ? 'border-transparent bg-foreground text-background' : 'text-muted-foreground hover:bg-hover')}>{t(l)}</button>
                ))}
              </div>
            </div>
            <div className="grid gap-1.5">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Holidays')}</h3><p className="text-xs text-muted-foreground">{t('Days off that do not count toward Urgent')}</p></div>
              <DateField value="" min={format(new Date(), 'yyyy-MM-dd')} label={t('Add holiday')} placeholder={t('Add holiday')} onChange={(v) => v && addHoliday(v)} />
              {holidays.length > 0 && (
                <ul className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                  {holidays.map((h) => (
                    <li key={h} className="inline-flex items-center gap-1 rounded-md bg-secondary py-0.5 pr-0.5 pl-2 font-mono text-xs">{fd(h)}
                      <button type="button" aria-label={t('Remove {d}', { d: fd(h) })} onClick={() => removeHoliday(h)} className="grid size-5 place-items-center rounded hover:bg-hover"><X className="size-3" /></button></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="text-sm font-medium">{t('Waiting flag')}</h3><p className="text-xs text-muted-foreground">{t('Days without an update')}</p></div>
              <Stepper label={t('Flag Waiting after (days)')} min={1} max={60} value={staleDays} onChange={setStale} />
            </div>
            <div className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3"><h3 className="text-sm font-medium">{t('Opacity')}</h3><span className="font-mono text-xs text-muted-foreground">{Math.round(mapOpacity * 100)}%</span></div>
              <p className="text-xs text-muted-foreground">{t('Panels, popups, the clock and the minimap')}</p>
              <input type="range" min={30} max={100} step={5} value={Math.round(mapOpacity * 100)} onChange={(e) => setMapOpacity(+e.target.value / 100)} aria-label={t('Opacity')} className="h-1.5 w-full accent-foreground" />
            </div>
          </Section>
          <Section>
            <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={remind} onCheckedChange={(v) => toggleRemind(!!v)} />
              <span><span className="font-medium">{t('Desktop reminders')}</span><span className="block text-xs text-muted-foreground">{denied ? t('Notifications are blocked in this browser.') : t('Due today, overdue and long waiting. Only while this tab is open.')}</span></span></label>
            <label className="flex items-start gap-2 text-sm max-lg:hidden"><Checkbox className="mt-0.5" checked={pet.on} onCheckedChange={(v) => setPet({ on: !!v })} />
              <span><span className="font-medium">{t('Pixel pet')}</span><span className="block text-xs text-muted-foreground">{t('A small pet that grows as you finish tasks and reminds you to rest.')}</span></span></label>
            {wakeLockSupported() && <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={!!awake} onCheckedChange={(v) => setSettings({ awake: !!v })} />
              <span><span className="font-medium">{t('Keep screen awake')}</span><span className="block text-xs text-muted-foreground">{t('Stops the screen from sleeping while this tab is visible.')}</span></span></label>}
            {autoBackupSupported() && <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={autoBackup} onCheckedChange={(v) => toggleBackup(!!v)} />
              <span><span className="font-medium">{t('Auto-backup to a file')}</span><span className="block text-xs text-muted-foreground">{t('Rewrites a JSON file you choose when data changes.')}</span></span></label>}
          </Section>
          <JiraSettings onImport={() => { setPop(false); onJira() }} />
          <Section className="gap-0.5">
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg" onClick={() => { setPop(false); onBackup() }}><Download /> {t('Backup as JSON')}</Button>
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg" onClick={() => { setPop(false); onImport() }}><Upload /> {t('Restore from JSON')}</Button>
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg" onClick={() => { setPop(false); setTpl(true) }}>
              <LayoutTemplate /> {t('Task templates')}
            </Button>
            <Button variant="ghost" className="h-9 w-full justify-start rounded-lg text-destructive hover:text-destructive" onClick={() => { setPop(false); setConfirm(true) }}>
              <Trash2 /> {t('Clear all data')}
            </Button>
          </Section>
          </div>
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
