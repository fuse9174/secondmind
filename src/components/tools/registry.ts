import { ArrowLeftRight, Binary, Braces, CalendarClock, Fingerprint, Globe, Hash, Link as LinkIcon, ListOrdered, Regex as RegexIcon, Replace, Sheet, Terminal, TableProperties, Timer, Type, type LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'

export type ToolDef = { id: string; group: string; name: string; desc: string; icon: LucideIcon; keywords: string; load: () => Promise<{ default: ComponentType }> }

export const GROUPS = ['Format', 'Convert', 'Encode and hash', 'Generate', 'Time', 'Reference'] as const

export const TOOLS: ToolDef[] = [
  { id: 'format', group: 'Format', name: 'Format', desc: 'Pretty-print or minify JSON, XML, HTML, CSS and SQL.', icon: Braces, keywords: 'beautify prettify minify json xml html css sql', load: () => import('./Format') },
  { id: 'compare', group: 'Format', name: 'Compare', desc: 'See what changed between two texts, line by line and word by word.', icon: ArrowLeftRight, keywords: 'diff difference', load: () => import('./Compare') },
  { id: 'text', group: 'Format', name: 'Text tools', desc: 'Change case and clean up lines: sort, remove duplicates, trim, reverse.', icon: Type, keywords: 'case camel snake kebab sort dedupe lines count', load: () => import('./TextTools') },
  { id: 'convert', group: 'Convert', name: 'Convert', desc: 'Switch between JSON, YAML, XML and CSV.', icon: Replace, keywords: 'json yaml xml csv', load: () => import('./Convert') },
  { id: 'query', group: 'Convert', name: 'JSON path', desc: 'Pull values out of JSON with a path such as $.items[*].id.', icon: ListOrdered, keywords: 'jsonpath query extract', load: () => import('./Query') },
  { id: 'schema', group: 'Convert', name: 'JSON to types', desc: 'Make TypeScript interfaces or a JSON Schema from a sample.', icon: Sheet, keywords: 'typescript schema interface model', load: () => import('./Schema') },
  { id: 'encode', group: 'Encode and hash', name: 'Encode and decode', desc: 'Base64, URL encoding and JWT decoding.', icon: Binary, keywords: 'base64 url jwt token', load: () => import('./Encode') },
  { id: 'hash', group: 'Encode and hash', name: 'Hash', desc: 'SHA digests, or HMAC with a secret key. Runs in your browser.', icon: Hash, keywords: 'sha sha256 hmac checksum digest', load: () => import('./Hash') },
  { id: 'url', group: 'Encode and hash', name: 'URL parser', desc: 'Split a URL into parts and edit its query parameters.', icon: LinkIcon, keywords: 'query string params host path', load: () => import('./UrlParse') },
  { id: 'uuid', group: 'Generate', name: 'UUID and ULID', desc: 'Random identifiers: UUID v4, time-ordered UUID v7, or ULID.', icon: Fingerprint, keywords: 'guid id identifier', load: () => import('./Uuid') },
  { id: 'testdata', group: 'Generate', name: 'Test data', desc: 'Fake rows (names, emails, dates, amounts) as JSON or CSV.', icon: TableProperties, keywords: 'mock fake sample seed', load: () => import('./TestData') },
  { id: 'regex', group: 'Generate', name: 'Regex tester', desc: 'Try a pattern on sample text and see every match and group.', icon: RegexIcon, keywords: 'regular expression match', load: () => import('./Regex') },
  { id: 'curl', group: 'Generate', name: 'cURL to fetch', desc: 'Turn a cURL command into JavaScript fetch code.', icon: Terminal, keywords: 'curl fetch http request', load: () => import('./Curl') },
  { id: 'timestamp', group: 'Time', name: 'Timestamp', desc: 'Epoch seconds or milliseconds to a date, and back.', icon: Timer, keywords: 'epoch unix date time iso', load: () => import('./Timestamp') },
  { id: 'cron', group: 'Time', name: 'Cron', desc: 'Explain a cron expression and list its next run times.', icon: CalendarClock, keywords: 'schedule crontab job', load: () => import('./Cron') },
  { id: 'http', group: 'Reference', name: 'HTTP status codes', desc: 'What each status code means. Search by number or word.', icon: Globe, keywords: '404 500 status code error response', load: () => import('./HttpStatus') },
]
