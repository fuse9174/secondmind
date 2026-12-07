import { BookOpen, FileCode, FileText, GitBranch, Link2, MessageSquare, PenTool, Presentation, StickyNote, Ticket, type LucideIcon } from 'lucide-react'
import type { LinkKind } from '@/lib/tasks'

export const LINKS: Record<LinkKind, { icon: LucideIcon; label: string }> = {
  jira: { icon: Ticket, label: 'Jira' }, confluence: { icon: BookOpen, label: 'Confluence' }, figma: { icon: PenTool, label: 'Figma' },
  api: { icon: FileCode, label: 'API doc' }, github: { icon: GitBranch, label: 'Repo' }, google: { icon: FileText, label: 'Google' },
  notion: { icon: StickyNote, label: 'Notion' }, miro: { icon: Presentation, label: 'Miro' }, slack: { icon: MessageSquare, label: 'Slack' },
  microsoft: { icon: FileText, label: 'Microsoft' }, link: { icon: Link2, label: 'Other' },
}
export const safe = (u: string) => /^https?:\/\//i.test(u)
