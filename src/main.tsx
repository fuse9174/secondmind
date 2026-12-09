import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'
import { trackScrollbars } from './lib/scrollbars'
import { trackViewport } from './lib/viewport'

// Ask the browser not to evict this origin's storage: the tasks live only here.
navigator.storage?.persist?.()
trackViewport()
trackScrollbars()
// offline shell + installable (PWA); only in the built app, the dev server must not be cached
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
)
