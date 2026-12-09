import * as React from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const open = 'ml-2 max-w-40 opacity-100'
/** Icon-only outline button that unfolds its label on hover or keyboard focus (always unfolded on touch screens, which cannot hover). */
export function ExpandButton({ icon, label, className, ...props }: React.ComponentProps<typeof Button> & { icon: React.ReactNode; label: string }) {
  return (
    <Button variant="outline" size="sm" {...props} className={cn('group/x h-8 gap-0 rounded-lg px-2.5', className)}>
      {icon}
      <span className={cn('max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-[max-width,margin,opacity] duration-200 group-hover/x:ml-2 group-hover/x:max-w-40 group-hover/x:opacity-100 group-focus-visible/x:ml-2 group-focus-visible/x:max-w-40 group-focus-visible/x:opacity-100 [@media(hover:none)]:' + open.split(' ').join(' [@media(hover:none)]:'))}>{label}</span>
    </Button>
  )
}
