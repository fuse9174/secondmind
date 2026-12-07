import { Component, type ReactNode } from 'react'
import { backupJson } from '@/lib/backup'
import { download } from '@/lib/utils'

/** Last line of defence: a render error shows this instead of a blank page, with a way to save the data. English only on purpose (the store may be what broke). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  backup = () => {
    try {
      const { state } = JSON.parse(localStorage.getItem('secondmind-tasks') ?? '{}')
      download('tasks.json', backupJson({ tasks: state?.tasks ?? [], releases: state?.releases ?? {}, projects: state?.projects ?? {} }), 'application/json')
    } catch { alert('The stored data could not be read.') }
  }
  render() {
    if (!this.state.error) return this.props.children
    const btn = 'h-9 rounded-xl border px-4 text-sm hover:bg-secondary'
    return (
      <div role="alert" className="grid min-h-screen place-content-center gap-4 p-6 text-center">
        <h1 className="text-2xl">Something broke</h1>
        <p className="max-w-md text-sm text-muted-foreground">Your tasks are still saved in this browser. Download a backup first, then reload.</p>
        <pre className="max-w-lg overflow-auto rounded-xl border p-3 text-left font-mono text-xs">{String(this.state.error.message)}</pre>
        <div className="flex justify-center gap-2">
          <button className={btn} onClick={this.backup}>Download backup</button>
          <button className={btn + ' bg-foreground text-background hover:bg-foreground/90'} onClick={() => location.reload()}>Reload</button>
        </div>
      </div>
    )
  }
}
