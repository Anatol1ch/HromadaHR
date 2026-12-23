import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { UpdateStatus } from '../../shared/updates'
import type { LocalVersionEntry } from '../lib/releaseHistory'

type UpdateData = {
  status: UpdateStatus | null
  check: () => void
  download: (id: string) => void
  apply: (id: string) => Promise<boolean>
  demoHistory?: readonly LocalVersionEntry[]
}
const DataContext = createContext<UpdateData | null>(null)
export const UpdateDataProvider = DataContext.Provider
export function useUpdateData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('Update provider is missing')
  return value
}

export function LiveUpdatesProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const revision = useRef(0)
  const checking = useRef(false)
  const downloading = useRef(false)
  useEffect(() => {
    let active = true
    const unsubscribe = window.hromadaHR.updates.onChanged(value => {
      revision.current++
      if (active) setStatus(value)
    })
    const initial = revision.current
    const unavailable = () => {
      if (active && initial === revision.current) setStatus(previous => ({
        state: 'error', code: 'CHECK_FAILED', currentVersion: previous?.currentVersion ?? '—',
        lastCheckedAt: previous?.lastCheckedAt ?? null,
      }))
    }
    void window.hromadaHR.updates.getStatus().then(result => {
      if (!result.ok) { unavailable(); return }
      if (active && initial === revision.current) setStatus(result.data)
    }).catch(unavailable)
    return () => { active = false; unsubscribe() }
  }, [])
  const failure = useCallback(() => {
    setStatus(previous => ({ state: 'error', code: 'CHECK_FAILED',
      currentVersion: previous?.currentVersion ?? '—', lastCheckedAt: previous?.lastCheckedAt ?? null }))
  }, [])
  const check = useCallback(() => {
    if (checking.current || downloading.current) return
    checking.current = true
    revision.current++
    void window.hromadaHR.updates.check().then(result => {
      if (!result.ok) throw new Error('check')
      setStatus(result.data)
    }).catch(failure).finally(() => { checking.current = false })
  }, [failure])
  const download = useCallback((id: string) => {
    if (downloading.current || checking.current) return
    downloading.current = true
    revision.current++
    void window.hromadaHR.updates.download(id).then(result => {
      if (!result.ok) throw new Error('download')
      setStatus(result.data)
    }).catch(() => {
      setStatus(previous => previous && previous.state === 'available'
        ? { ...previous, state: 'download-error', offline: false }
        : { state: 'error', code: 'CHECK_FAILED', currentVersion: previous?.currentVersion ?? '—',
          lastCheckedAt: previous?.lastCheckedAt ?? null })
    }).finally(() => { downloading.current = false })
  }, [])
  const apply = useCallback(async (id: string) => {
    try { const result = await window.hromadaHR.updates.apply(id); return result.ok && result.data }
    catch { return false }
  }, [])
  return <DataContext.Provider value={{ status, check, download, apply }}>{children}</DataContext.Provider>
}

type UiState = {
  detailsOpen: boolean
  openDetails: () => void
  closeDetails: () => void
  noticeVisible: boolean
  isDeferred: boolean
  dismissNotice: () => void
  markNoticeSeen: () => void
  resetNotice: () => void
}
const UiContext = createContext<UiState | null>(null)
export function useUpdateUi() {
  const value = useContext(UiContext)
  if (!value) throw new Error('Update UI provider is missing')
  return value
}
const storageKey = 'hromadahr.deferredUpdate'
const demoStorageKey = 'hromadahr.dev.deferredUpdate'
function readDeferred() {
  if (import.meta.env.DEV && import.meta.env.VITE_HR_UPDATE_DEMO !== 'startup') return null
  const key = import.meta.env.DEV ? demoStorageKey : storageKey
  try { return window.localStorage.getItem(key) } catch { return null }
}
export function UpdateUiProvider({ children }: { children: ReactNode }) {
  const { status } = useUpdateData()
  const [deferred, setDeferred] = useState<string | null>(readDeferred)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const target = status && 'targetVersion' in status ? status.targetVersion : null
  const noticeKey = status && target ? status.state + ':' + target : null
  const noticeVisible = !!noticeKey && dismissed !== noticeKey &&
    (status?.state !== 'available' || deferred !== target)
  function dismissNotice() {
    if (status?.state === 'available' && target) {
      setDeferred(target)
      if (!import.meta.env.DEV || import.meta.env.VITE_HR_UPDATE_DEMO === 'startup') {
        try { window.localStorage.setItem(import.meta.env.DEV ? demoStorageKey : storageKey, target) } catch { /* storage may be unavailable */ }
      }
    } else setDismissed(noticeKey)
  }
  function resetNotice() {
    setDeferred(null); setDismissed(null); setDetailsOpen(false)
    if (import.meta.env.DEV) {
      try { window.localStorage.removeItem(demoStorageKey) } catch { /* storage may be unavailable */ }
    }
  }
  return <UiContext.Provider value={{ detailsOpen, isDeferred: !!target && deferred === target, openDetails: () => setDetailsOpen(true),
    closeDetails: () => setDetailsOpen(false), noticeVisible, dismissNotice,
    markNoticeSeen: () => setDismissed(noticeKey), resetNotice }}>{children}</UiContext.Provider>
}
