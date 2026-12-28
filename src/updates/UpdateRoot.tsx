import { lazy, Suspense, type ReactNode } from 'react'
import { LiveUpdatesProvider } from './UpdateContext'

const DevProvider = import.meta.env.DEV ? lazy(() => import('../dev/DevUpdatePreview')) : null
export default function UpdateRoot({ children }: { children: ReactNode }) {
  return DevProvider
    ? <Suspense fallback={null}><DevProvider>{children}</DevProvider></Suspense>
    : <LiveUpdatesProvider>{children}</LiveUpdatesProvider>
}
