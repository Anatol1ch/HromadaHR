export type UpdateState =
  | { state: 'unavailable'; currentVersion: string; reason: 'development' | 'unpackaged' | 'not-velopack-installation' | 'unsupported-platform' | 'initialization-failed' }
  | { state: 'idle' | 'checking' | 'current'; currentVersion: string }
  | { state: 'available'; currentVersion: string; targetVersion: string; confirmationId: string; notes: string }
  | { state: 'downloading'; currentVersion: string; targetVersion: string }
  | { state: 'ready'; currentVersion: string; targetVersion: string; applyId: string }
  | { state: 'download-error'; currentVersion: string; targetVersion: string; confirmationId: string; offline: boolean }
  | { state: 'error'; currentVersion: string; code: 'CHECK_FAILED' | 'OFFLINE' | 'INVALID_RELEASE' | 'RELEASES_UNAVAILABLE' }

export type UpdateStatus = UpdateState & { lastCheckedAt: string | null }

export interface UpdatesApi {
  onChanged(listener: (status: UpdateStatus) => void): () => void
  getStatus(): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
  check(): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
  download(confirmationId: string): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
  apply(applyId: string): Promise<import('./ipc.js').IpcResult<boolean>>
  consumeCompletion(): Promise<import('./ipc.js').IpcResult<string | null>>
}
