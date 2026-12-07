import { Tooltip as T } from 'radix-ui'
import { cn } from '@/lib/utils'

/** Short hover hint. Wrap the trigger; `text` is one line. */
export function Hint({ text, children, side = 'top' }: { text: string; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <T.Provider delayDuration={250}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content side={side} sideOffset={6} className={cn('z-50 max-w-64 animate-in rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md duration-150 fade-in zoom-in-95')}>{text}</T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  )
}
