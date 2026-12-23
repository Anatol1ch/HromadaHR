export type UpdateState =
  | { state: 'unavailable' | 'idle' | 'checking' | 'current'; currentVersion: string }
  | { state: 'available'; currentVersion: string; targetVersion: string; confirmationId: string }
  | { state: 'downloading'; currentVersion: string; targetVersion: string; progress: number }
  | { state: 'ready'; currentVersion: string; targetVersion: string }
  | { state: 'error'; currentVersion: string; code: 'CHECK_FAILED' | 'DOWNLOAD_FAILED' | 'INVALID_RELEASE' | 'RELEASES_UNAVAILABLE' }

export type UpdateStatus = UpdateState & { lastCheckedAt: string | null }

export interface UpdatesApi {
  getStatus(): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
  check(): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
  download(confirmationId: string): Promise<import('./ipc.js').IpcResult<UpdateStatus>>
}
