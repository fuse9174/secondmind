import { parseLinks, resolve } from '@/lib/links'
import type { Task } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store'

/** Text with each `[[Task title]]` shown as a chip that opens the task; a link to a missing task is dim and inert. */
export function Linked({ text, onOpen, className }: { text: string; onOpen?: (t: Task) => void; className?: string }) {
  const tasks = useStore((s) => s.tasks)
  const parts: React.ReactNode[] = []
  let at = 0
  for (const l of parseLinks(text)) {
    parts.push(text.slice(at, l.start))
    const target = resolve(l.title, tasks)
    parts.push(target && onOpen
      ? <button key={l.start} type="button" onClick={() => onOpen(target)} className="mx-0.5 inline-flex max-w-full items-center rounded-md bg-hover px-1.5 py-0.5 text-xs font-medium transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none">{l.title}</button>
      : <span key={l.start} className="mx-0.5 inline-flex items-center rounded-md bg-hover px-1.5 py-0.5 text-xs text-muted-foreground line-through decoration-muted-foreground/40" title={target ? undefined : 'No task with this title'}>{l.title}</span>)
    at = l.end
  }
  parts.push(text.slice(at))
  return <p className={cn('text-sm whitespace-pre-wrap', className)}>{parts}</p>
}
