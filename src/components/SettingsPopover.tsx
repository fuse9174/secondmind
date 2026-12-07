import { Download, LayoutTemplate, Settings, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { clearWeather } from '@/lib/weather'
import { navRow } from '@/lib/utils'
import { useStore } from '@/store'
import { TemplatesDialog } from './TemplatesDialog'

export function SettingsPopover({ onBackup }: { onBackup: () => void }) {
  const days = useStore((s) => s.settings.urgentDays)
  const setDays = useStore((s) => s.setUrgentDays)
  const staleDays = useStore((s) => s.settings.staleDays)
  const setStale = useStore((s) => s.setStaleDays)
  const count = useStore((s) => s.tasks.length)
  const reset = useStore((s) => s.reset)
  const [pop, setPop] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [tpl, setTpl] = useState(false)
  return (
    <>
      <Popover open={pop} onOpenChange={setPop}>
        <PopoverTrigger asChild>
          <button className={navRow} aria-label="Settings"><Settings className="size-4" /><span className="max-lg:hidden">Settings</span></button>
        </PopoverTrigger>
        <PopoverContent side="right" align="end" className="w-64">
          <Label htmlFor="urgent-days">Urgent when due within (days)</Label>
          <Input id="urgent-days" type="number" min={1} max={30} className="mt-2" value={days} onChange={(e) => setDays(e.target.valueAsNumber)} />
          <p className="mt-2 text-xs text-muted-foreground">Applies to tasks with Urgent set to Auto. Overdue tasks count as urgent.</p>
          <Label htmlFor="stale-days" className="mt-4">Flag Waiting after (days)</Label>
          <Input id="stale-days" type="number" min={1} max={60} className="mt-2" value={staleDays} onChange={(e) => setStale(e.target.valueAsNumber)} />
          <Button variant="ghost" className="mt-4 w-full justify-start rounded-xl" onClick={() => { setPop(false); setTpl(true) }}>
            <LayoutTemplate /> Task templates
          </Button>
          <Button variant="ghost" className="w-full justify-start rounded-xl text-destructive hover:text-destructive" onClick={() => { setPop(false); setConfirm(true) }}>
            <Trash2 /> Clear all data
          </Button>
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
