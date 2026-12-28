import { z } from 'zod'

export const backupEvent = z.strictObject({
  time: z.iso.datetime(), operation: z.enum(['auto', 'manual', 'config', 'restore']),
  slot: z.union([z.literal(1), z.literal(2)]).nullable(),
  result: z.enum(['success', 'partial', 'error', 'cancelled']),
  snapshotId: z.string().regex(/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{64})$/).optional(), duplicate: z.boolean().optional(),
  snapshotName: z.string().regex(/^(?:hromadahr-[0-9a-f-]{36}-(?:auto|manual)-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-(?:[0-9a-f-]{36}|[0-9a-f]{64})\.db|HromadaHR_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(?:_[0-9a-f]{6})?_(?:Manual|Auto)\.db)$/).optional(),
  locations: z.array(z.strictObject({ slot: z.union([z.literal(1), z.literal(2)]), result: z.enum(['success', 'error']),
    code: z.enum(['BUSY', 'NOT_CONFIGURED', 'INVALID_FOLDERS', 'FOLDER_UNAVAILABLE', 'CONFIG_SAVE_FAILED', 'INVALID_SELECTION', 'TEST_PROFILE_PATH_REQUIRED', 'INVALID_BACKUP', 'UNSUPPORTED_SCHEMA', 'BACKUP_FAILED', 'RESTORE_FAILED', 'RECOVERY_REQUIRED', 'CANCELLED', 'STORAGE_UNAVAILABLE']).nullable(),
  })).length(2).optional(),
  code: z.enum(['BUSY', 'NOT_CONFIGURED', 'INVALID_FOLDERS', 'FOLDER_UNAVAILABLE', 'CONFIG_SAVE_FAILED', 'INVALID_SELECTION', 'TEST_PROFILE_PATH_REQUIRED',
    'INVALID_BACKUP', 'UNSUPPORTED_SCHEMA', 'BACKUP_FAILED', 'RESTORE_FAILED', 'RECOVERY_REQUIRED',
    'CANCELLED', 'STORAGE_UNAVAILABLE']).nullable(),
})
export type BackupEvent = z.infer<typeof backupEvent>
export const backupHistory = z.strictObject({ available: z.boolean(), events: z.array(backupEvent).max(200) })
export type BackupHistory = z.infer<typeof backupHistory>
