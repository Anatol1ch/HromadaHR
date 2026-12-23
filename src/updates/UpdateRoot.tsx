import { lazy, Suspense, type ReactNode } from 'react'
import { LiveUpdatesProvider, UpdateUiProvider } from './UpdateContext'

const DevProvider = import.meta.env.DEV ? lazy(() => import('../dev/DevUpdatePreview')) : null
export default function UpdateRoot({ children }: { children: ReactNode }) {
  const content = <UpdateUiProvider>{children}</UpdateUiProvider>
  return DevProvider
    ? <Suspense fallback={null}><DevProvider>{content}</DevProvider></Suspense>
    : <LiveUpdatesProvider>{content}</LiveUpdatesProvider>
}
