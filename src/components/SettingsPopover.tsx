import { Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useStore } from '@/store'

export function SettingsPopover() {
  const days = useStore((s) => s.settings.urgentDays)
  const setDays = useStore((s) => s.setUrgentDays)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Settings"><Settings /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <Label htmlFor="urgent-days">Urgent when due within (days)</Label>
        <Input id="urgent-days" type="number" min={1} max={30} className="mt-2" value={days} onChange={(e) => setDays(e.target.valueAsNumber)} />
        <p className="mt-2 text-xs text-muted-foreground">Applies to tasks with Urgent set to Auto. Overdue tasks count as urgent.</p>
      </PopoverContent>
    </Popover>
  )
}
