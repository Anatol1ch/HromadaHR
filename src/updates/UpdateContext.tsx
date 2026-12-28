import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { UpdateStatus } from '../../shared/updates'
import type { LocalVersionEntry } from '../lib/releaseHistory'

type UpdateData = {
  status: UpdateStatus | null
  check: () => void
  flow: UpdateFlow | null
  startUpdate: (action: UpdateStartAction) => boolean
  retryUpdate: () => void
  returnFromUpdateError: () => void
  completedVersion: string | null
  dismissCompletion: () => void
  advanceUpdateDemo?: () => void
  resetUpdateDemo?: () => void
  demoHistory?: readonly LocalVersionEntry[]
}
export type UpdateStartAction =
  | { kind: 'download'; confirmationId: string; currentVersion: string; targetVersion: string }
  | { kind: 'apply'; applyId: string; currentVersion: string; targetVersion: string }
export type UpdateFlow =
  | { state: 'downloading'; currentVersion: string; targetVersion: string }
  | { state: 'applying'; currentVersion: string; targetVersion: string; applyId: string }
  | { state: 'error'; currentVersion: string; targetVersion: string; failure: 'download' | 'apply'; offline: boolean; canRetry: boolean }
const DataContext = createContext<UpdateData | null>(null)
export const UpdateDataProvider = DataContext.Provider
export function useUpdateData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('Update provider is missing')
  return value
}

export function LiveUpdatesProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [flow, setFlowState] = useState<UpdateFlow | null>(null)
  const completion = useRef<ReturnType<typeof window.hromadaHR.updates.consumeCompletion> | null>(null)
  const [completedVersion, setCompletedVersion] = useState<string | null>(null)
  const flowRef = useRef<UpdateFlow | null>(null)
  const revision = useRef(0)
  const checking = useRef(false)
  const running = useRef(false)
  const retryAction = useRef<UpdateStartAction | null>(null)
  const setFlow = useCallback((value: UpdateFlow | null) => {
    flowRef.current = value
    setFlowState(value)
  }, [])
  useEffect(() => {
    let active = true
    const unsubscribe = window.hromadaHR.updates.onChanged(value => {
      revision.current++
      if (active) setStatus(value)
      const currentFlow = flowRef.current
      if (active && currentFlow?.state === 'applying' && value.state === 'ready' && value.applyId !== currentFlow.applyId) {
        retryAction.current = { kind: 'apply', applyId: value.applyId,
          currentVersion: value.currentVersion, targetVersion: value.targetVersion }
        running.current = false
        setFlow({ state: 'error', currentVersion: value.currentVersion, targetVersion: value.targetVersion,
          failure: 'apply', offline: false, canRetry: true })
      } else if (active && currentFlow?.state === 'applying' && value.state === 'error') {
        running.current = false
        retryAction.current = null
        setFlow({ state: 'error', currentVersion: value.currentVersion, targetVersion: currentFlow.targetVersion,
          failure: 'apply', offline: value.code === 'OFFLINE', canRetry: false })
      }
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
    completion.current ??= window.hromadaHR.updates.consumeCompletion()
    void completion.current.then(result => {
      if (active && result.ok && result.data) setCompletedVersion(result.data)
    }).catch(() => {})
    return () => { active = false; unsubscribe() }
  }, [setFlow])
  const failure = useCallback(() => {
    setStatus(previous => ({ state: 'error', code: 'CHECK_FAILED',
      currentVersion: previous?.currentVersion ?? '—', lastCheckedAt: previous?.lastCheckedAt ?? null }))
  }, [])
  const check = useCallback(() => {
    if (checking.current || running.current) return
    checking.current = true
    revision.current++
    void window.hromadaHR.updates.check().then(result => {
      if (!result.ok) throw new Error('check')
      setStatus(result.data)
    }).catch(failure).finally(() => { checking.current = false })
  }, [failure])
  const startUpdate = useCallback((action: UpdateStartAction) => {
    if (running.current || checking.current) return false
    running.current = true
    retryAction.current = action
    const failure = (kind: 'download' | 'apply', offline = false) => {
      if (flowRef.current?.state === 'error' && !flowRef.current.canRetry) return
      running.current = false
      if (kind === 'download' && action.kind === 'download') {
        setStatus(previous => ({ state: 'download-error', currentVersion: action.currentVersion,
          targetVersion: action.targetVersion, confirmationId: action.confirmationId, offline,
          lastCheckedAt: previous?.lastCheckedAt ?? null }))
      }
      setFlow({ state: 'error', currentVersion: action.currentVersion, targetVersion: action.targetVersion,
        failure: kind, offline, canRetry: true })
    }
    if (action.kind === 'download') setFlow({ state: 'downloading', currentVersion: action.currentVersion, targetVersion: action.targetVersion })
    else setFlow({ state: 'applying', currentVersion: action.currentVersion, targetVersion: action.targetVersion, applyId: action.applyId })
    void (async () => {
      try {
        let applyId = action.kind === 'apply' ? action.applyId : undefined
        if (action.kind === 'download') {
          revision.current++
          const result = await window.hromadaHR.updates.download(action.confirmationId)
          if (!result.ok) { failure('download'); return }
          setStatus(result.data)
          if (result.data.state !== 'ready') {
            failure('download', result.data.state === 'download-error' && result.data.offline)
            return
          }
          applyId = result.data.applyId
        }
        if (!applyId) { failure('apply'); return }
        retryAction.current = { kind: 'apply', applyId, currentVersion: action.currentVersion, targetVersion: action.targetVersion }
        setFlow({ state: 'applying', currentVersion: action.currentVersion, targetVersion: action.targetVersion, applyId })
        const result = await window.hromadaHR.updates.apply(applyId)
        if (!result.ok || !result.data) { failure('apply'); return }
        // Main owns backup, active-operation draining, SQLite close and relaunch.
      } catch {
        failure(retryAction.current?.kind ?? action.kind)
      }
    })()
    return true
  }, [setFlow])
  const retryUpdate = useCallback(() => {
    if (flowRef.current?.state === 'error' && flowRef.current.canRetry && retryAction.current) startUpdate(retryAction.current)
  }, [startUpdate])
  const returnFromUpdateError = useCallback(() => {
    if (flowRef.current?.state !== 'error') return
    running.current = false
    setFlow(null)
  }, [setFlow])
  return <DataContext.Provider value={{ status, check, flow, startUpdate, retryUpdate, returnFromUpdateError,
    completedVersion, dismissCompletion: () => setCompletedVersion(null) }}>{children}</DataContext.Provider>
}

type UiState = {
  noticeVisible: boolean
  isDeferred: boolean
  dismissNotice: () => void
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
    setDeferred(null); setDismissed(null)
    if (import.meta.env.DEV) {
      try { window.localStorage.removeItem(demoStorageKey) } catch { /* storage may be unavailable */ }
    }
  }
  return <UiContext.Provider value={{ isDeferred: !!target && deferred === target, noticeVisible, dismissNotice, resetNotice }}>{children}</UiContext.Provider>
}
