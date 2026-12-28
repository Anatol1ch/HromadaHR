export type BackupErrorCode = 'BUSY' | 'NOT_CONFIGURED' | 'INVALID_FOLDERS' | 'FOLDER_UNAVAILABLE' | 'CONFIG_SAVE_FAILED' |
  'INVALID_SELECTION' | 'TEST_PROFILE_PATH_REQUIRED' | 'INVALID_BACKUP' | 'UNSUPPORTED_SCHEMA' | 'BACKUP_FAILED' |
  'RESTORE_FAILED' | 'RECOVERY_REQUIRED' | 'CANCELLED' | 'STORAGE_UNAVAILABLE'
export type BackupSlot = 1 | 2
export interface BackupTarget {
  slot: BackupSlot
  path: string | null
  available: boolean
  autoDay: string | null
  lastAttempt: string | null
  lastSuccess: string | null
  lastKind: 'auto' | 'manual' | null
  error: BackupErrorCode | null
  fileName: string | null
}
export interface BackupStatus {
  targets: [BackupTarget, BackupTarget]
  sameVolume: boolean
  busy: boolean
  lastRestore: 'success' | 'rolled-back' | null
  lastBackup?: { time: string; result: 'success' | 'partial' | 'error'; copies: number } | null
}
export interface RestoreSelection { token: string; fileName: string; schemaVersion: number }
export interface AvailableBackup { id: string; time: string; kind: 'auto' | 'manual'; slot: BackupSlot; available: boolean; locations: BackupSlot[]; snapshotName?: string }
export interface AvailableBackups { copies: AvailableBackup[]; targets: { slot: BackupSlot; available: boolean }[]; limited: boolean }
export interface BackupApi {
  listCopies(): Promise<import('./ipc.js').IpcResult<AvailableBackups>>
  selectCopy(id: string): Promise<import('./ipc.js').IpcResult<RestoreSelection>>
  openCopyLocation(id: string, slot: BackupSlot): Promise<import('./ipc.js').IpcResult<null>>
  openBackupFolder(slot: BackupSlot): Promise<import('./ipc.js').IpcResult<null>>
  getHistory(): Promise<import('./ipc.js').IpcResult<import('./backupHistory.js').BackupHistory>>
  getStatus(): Promise<import('./ipc.js').IpcResult<BackupStatus>>
  chooseFolder(slot: BackupSlot): Promise<import('./ipc.js').IpcResult<BackupStatus | null>>
  runManual(): Promise<import('./ipc.js').IpcResult<BackupStatus>>
  chooseRestore(): Promise<import('./ipc.js').IpcResult<RestoreSelection | null>>
  confirmRestore(token: string): Promise<import('./ipc.js').IpcResult<{ restored: boolean }>>
}
