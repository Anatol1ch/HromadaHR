import { DocumentsError, type DocumentsService } from './documents/service.js'
import * as documentSchemas from './documents/schemas.js'
import { PersonnelControlError,type PersonnelControlService } from './personnel-control/service.js'
import * as controlSchemas from './personnel-control/schemas.js'
import { SeniorityRanksError } from './seniority-ranks/service.js'
import type { SeniorityRanksService } from './seniority-ranks/service.js'
import * as senioritySchemas from './seniority-ranks/schemas.js'
import { zoomPercent, zoomStatus } from './zoom.js'
import type { ZoomController } from './zoom.js'
import { backupEvent, backupHistory } from '../shared/backupHistory.js'
import { PersonnelError } from './personnel/service.js'
import type { PersonnelService } from './personnel/service.js'
import * as personnelSchemas from './personnel/schemas.js'
import { LeaveError } from './leave/service.js'
import type { LeaveService } from './leave/service.js'
import * as leaveSchemas from './leave/schemas.js'
import type { BrowserWindow, IpcMain, IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { ipcChannels } from '../shared/ipc.js'
import type { IpcOperations, IpcResult, StorageStatus, SystemInfo } from '../shared/ipc.js'
import type { BackupController } from './backup/controller.js'
import { BackupError } from './backup/files.js'
import { InvalidUpdateConfirmation, type UpdateService } from './updates/service.js'

const getInfoArgs = z.tuple([]) satisfies z.ZodType<IpcOperations[typeof ipcChannels.systemGetInfo]['args']>
const systemInfo = z.strictObject({
  name: z.string().min(1),
  version: z.string().min(1),
  mode: z.enum(['dev', 'built']),
}) satisfies z.ZodType<SystemInfo>

const storageStatus = z.union([
  z.strictObject({ state: z.enum(['initializing', 'closed']) }),
  z.strictObject({ state: z.literal('ready'), created: z.boolean(), schemaVersion: z.number().int().positive() }),
  z.strictObject({ state: z.literal('error'), code: z.enum([
    'CORRUPT', 'UNSUPPORTED_SCHEMA', 'FILESYSTEM', 'BUSY', 'MIGRATION_FAILED', 'INITIALIZATION_FAILED', 'BACKUP_REQUIRED', 'RECOVERY_REQUIRED', 'MISSING_DATABASE',
  ]) }),
]) satisfies z.ZodType<StorageStatus>

const backupError = z.enum(['BUSY', 'NOT_CONFIGURED', 'INVALID_FOLDERS', 'FOLDER_UNAVAILABLE', 'CONFIG_SAVE_FAILED', 'INVALID_SELECTION', 'TEST_PROFILE_PATH_REQUIRED',
  'INVALID_BACKUP', 'UNSUPPORTED_SCHEMA', 'BACKUP_FAILED', 'RESTORE_FAILED', 'RECOVERY_REQUIRED', 'CANCELLED', 'STORAGE_UNAVAILABLE'])
const backupTarget = z.strictObject({ slot: z.union([z.literal(1), z.literal(2)]), path: z.string().nullable(), available: z.boolean(),
  autoDay: z.string().nullable(), lastAttempt: z.string().nullable(), lastSuccess: z.string().nullable(),
  lastKind: z.enum(['auto', 'manual']).nullable(), error: backupError.nullable(), fileName: z.string().nullable() })
const backupStatus = z.strictObject({ targets: z.tuple([backupTarget, backupTarget]), sameVolume: z.boolean(), busy: z.boolean(),
  lastRestore: z.enum(['success', 'rolled-back']).nullable(),
  lastBackup: z.strictObject({ time: z.iso.datetime(), result: z.enum(['success', 'partial', 'error']), copies: z.number().int().min(0).max(2) }).nullable().optional() })
const token = z.string().uuid()

export function registerIpcHandlers(
  ipc: Pick<IpcMain, 'handle'>,
  getWindow: () => BrowserWindow | null,
  allowedUrl: string,
  getInfo: () => SystemInfo,
  getStorageStatus: () => StorageStatus,
  backup: Pick<BackupController, 'listCopies' | 'selectCopy' | 'openCopyLocation' | 'openBackupFolder' | 'getStatus' | 'chooseFolder' | 'runManual' | 'chooseRestore' | 'confirmRestore' | 'retryStorage'>,
  quit: () => void,
  personnel: PersonnelService,
  leave: LeaveService,
  openContact: (id: import('../shared/contacts.js').ContactId) => Promise<boolean> = async () => false,
  getBackupHistory: () => import('../shared/backupHistory.js').BackupHistory = () => ({ available: false, events: [] }),
  zoom?: Pick<ZoomController, 'get' | 'set'>,
  seniority?: SeniorityRanksService,
  control?:PersonnelControlService,
  documents?:DocumentsService,
  updates?: Pick<UpdateService, 'getStatus' | 'check' | 'download'>,
  openRepository: () => Promise<boolean> = async () => false,
  lifecycle?: { isClosing: () => boolean; begin: () => void; end: () => void; apply: (id: string) => Promise<boolean>; consumeCompletion?: () => string | null | Promise<string | null> },
) {
  const updateVersion = z.string().min(1).max(100)
  const updateBase = { currentVersion: updateVersion, lastCheckedAt: z.iso.datetime().nullable() }
  const updateStatus = z.discriminatedUnion('state', [
      z.strictObject({ state: z.literal('unavailable'), ...updateBase,
        reason: z.enum(['development', 'unpackaged', 'not-velopack-installation', 'unsupported-platform', 'initialization-failed']) }),
      z.strictObject({ state: z.enum(['idle', 'checking', 'current']), ...updateBase }),
    z.strictObject({ state: z.literal('available'), ...updateBase, targetVersion: updateVersion, confirmationId: z.uuid(), notes: z.string().max(12000) }),
    z.strictObject({ state: z.literal('downloading'), ...updateBase, targetVersion: updateVersion }),
    z.strictObject({ state: z.literal('ready'), ...updateBase, targetVersion: updateVersion, applyId: z.uuid() }),
    z.strictObject({ state: z.literal('download-error'), ...updateBase, targetVersion: updateVersion, confirmationId: z.uuid(), offline: z.boolean() }),
    z.strictObject({ state: z.literal('error'), ...updateBase, code: z.enum(['CHECK_FAILED', 'OFFLINE', 'INVALID_RELEASE', 'RELEASES_UNAVAILABLE']) }),
  ])
  register(ipcChannels.updatesGetStatus, z.tuple([]), updateStatus, () => updates!.getStatus())
  register(ipcChannels.updatesCheck, z.tuple([]), updateStatus, () => updates!.check())
  register(ipcChannels.updatesDownload, z.tuple([z.uuid()]), updateStatus, ([id]) => updates!.download(id))
  register(ipcChannels.updatesApply, z.tuple([z.uuid()]), z.boolean(), ([id]) => lifecycle?.apply(id) ?? Promise.resolve(false))
  register(ipcChannels.updatesConsumeCompletion, z.tuple([]), updateVersion.nullable(), async () => await lifecycle?.consumeCompletion?.() ?? null)
  register(ipcChannels.documentsList,z.tuple([]),z.array(documentSchemas.summary),()=>documents!.listDocuments())
  register(ipcChannels.documentsGet,z.tuple([documentSchemas.id]),documentSchemas.document,([id])=>documents!.getDocument(id))
  register(ipcChannels.documentsCreate,z.tuple([documentSchemas.createInput]),documentSchemas.document,([input])=>documents!.createDocument(input))
  register(ipcChannels.documentsUpdate,z.tuple([documentSchemas.updateInput]),documentSchemas.document,([input])=>documents!.updateDocument(input))
  register(ipcChannels.documentsDelete,z.tuple([documentSchemas.id,documentSchemas.revision]),z.null(),([id,revision])=>documents!.deleteDocument(id,revision))
  register(ipcChannels.controlOverview,z.tuple([]),controlSchemas.overview,()=>control!.getOverview())
  register(ipcChannels.controlSetState,z.tuple([controlSchemas.stateInput]),controlSchemas.overview,([input])=>control!.setReminderState(input))
  register(ipcChannels.seniorityGetRankProjection,z.tuple([senioritySchemas.id]),senioritySchemas.rankProjection,([id])=>seniority!.getRankProjection(id))
  register(ipcChannels.seniorityGetServiceProjection, z.tuple([senioritySchemas.id]), senioritySchemas.serviceProjection, ([id]) => seniority!.getServiceProjection(id))
  register(ipcChannels.seniorityGetServiceAccounting,z.tuple([senioritySchemas.id]),senioritySchemas.serviceAccounting.nullable(),([id])=>seniority!.getServiceAccounting(id))
  register(ipcChannels.seniorityPreviewServiceAccounting,z.tuple([senioritySchemas.id,senioritySchemas.serviceAccountingInput,senioritySchemas.calendarDate]),senioritySchemas.serviceProjection,([id,input,on])=>seniority!.previewServiceAccounting(id,input,on))
  register(ipcChannels.senioritySaveServiceAccounting,z.tuple([senioritySchemas.id,senioritySchemas.serviceAccountingInput]),senioritySchemas.serviceAccounting,([id,input])=>seniority!.saveServiceAccounting(id,input))
  register(ipcChannels.seniorityClearServiceAccounting,z.tuple([senioritySchemas.id]),z.null(),([id])=>seniority!.clearServiceAccounting(id))
  register(ipcChannels.seniorityListOverview, z.tuple([]), z.array(senioritySchemas.overview), () => seniority!.listOverview())
  register(ipcChannels.seniorityGetAllowance, z.tuple([senioritySchemas.id]), senioritySchemas.allowance.nullable(),
    ([id]) => seniority!.getAllowance(id))
  register(ipcChannels.senioritySaveAllowance, z.tuple([senioritySchemas.id, senioritySchemas.allowanceInput]), senioritySchemas.allowance,
    ([id, input]) => seniority!.saveAllowance(id, input))
  register(ipcChannels.seniorityClearAllowance, z.tuple([senioritySchemas.id]), z.null(),
    ([id]) => seniority!.clearAllowance(id))
  register(ipcChannels.seniorityGetRank, z.tuple([senioritySchemas.id]), senioritySchemas.rank.nullable(),
    ([id]) => seniority!.getRank(id))
  register(ipcChannels.senioritySaveRank, z.tuple([senioritySchemas.id, senioritySchemas.rankInput]), senioritySchemas.rank,
    ([id, input]) => seniority!.saveRank(id, input))
  register(ipcChannels.seniorityClearRank, z.tuple([senioritySchemas.id]), z.null(),
    ([id]) => seniority!.clearRank(id))
  register(ipcChannels.systemGetZoom, z.tuple([]), zoomStatus, () => {
    if (!zoom) throw new Error('Zoom unavailable')
    return zoom.get()
  })
  register(ipcChannels.systemSetZoom, z.tuple([zoomPercent]), zoomStatus, ([percent]) => {
    if (!zoom) throw new Error('Zoom unavailable')
    return zoom.set(percent)
  })
  register(ipcChannels.systemOpenContact, z.tuple([z.enum(['phone', 'workEmail', 'personalEmail', 'telegram'])]), z.boolean(), ([id]) => openContact(id))
  register(ipcChannels.systemOpenRepository, z.tuple([]), z.boolean(), openRepository)
  register(ipcChannels.backupGetHistory, z.tuple([]), backupHistory, getBackupHistory)
  register(ipcChannels.systemGetInfo, getInfoArgs, systemInfo, getInfo)
  register(ipcChannels.storageGetStatus, z.tuple([]), storageStatus, getStorageStatus)
  register(ipcChannels.storageRetry, z.tuple([]), storageStatus, backup.retryStorage)
  register(ipcChannels.systemQuit, z.tuple([]), z.null(), () => { quit(); return null })
  register(ipcChannels.backupListCopies, z.tuple([]), z.strictObject({
    copies: z.array(z.strictObject({ id: token, time: z.iso.datetime(), kind: z.enum(['auto', 'manual']),
      slot: z.union([z.literal(1), z.literal(2)]), available: z.boolean(), locations: z.array(z.union([z.literal(1), z.literal(2)])).min(1).max(2),
      snapshotName: backupEvent.shape.snapshotName })).max(200),
    targets: z.array(z.strictObject({ slot: z.union([z.literal(1), z.literal(2)]), available: z.boolean() })).length(2), limited: z.boolean(),
  }), () => backup.listCopies())
  register(ipcChannels.backupOpenCopyLocation, z.tuple([token, z.union([z.literal(1), z.literal(2)])]), z.null(),
    ([id, slot]) => backup.openCopyLocation(id, slot))
  register(ipcChannels.backupSelectCopy, z.tuple([token]),
    z.strictObject({ token, fileName: z.string(), schemaVersion: z.number().int().positive() }), ([id]) => backup.selectCopy(id))
  register(ipcChannels.backupOpenFolder, z.tuple([z.union([z.literal(1), z.literal(2)])]), z.null(), ([slot]) => backup.openBackupFolder(slot))
  register(ipcChannels.backupGetStatus, z.tuple([]), backupStatus, backup.getStatus)
  register(ipcChannels.backupChooseFolder, z.tuple([z.union([z.literal(1), z.literal(2)])]),
    backupStatus.nullable(), ([slot]) => backup.chooseFolder(slot))
  register(ipcChannels.backupRunManual, z.tuple([]), backupStatus, backup.runManual)
  register(ipcChannels.backupChooseRestore, z.tuple([]),
    z.strictObject({ token, fileName: z.string(), schemaVersion: z.number().int().positive() }).nullable(), backup.chooseRestore)
  register(ipcChannels.backupConfirmRestore, z.tuple([token]), z.strictObject({ restored: z.boolean() }), ([value]) => backup.confirmRestore(value))

  register(ipcChannels.personnelDeleteEmployee, z.tuple([personnelSchemas.id]), z.null(),
    ([id]) => personnel.deleteEmployee(id))
  register(ipcChannels.personnelListEmployees, z.tuple([]), personnelSchemas.employeeCard.array(),
    (_args) => personnel.listEmployees())
  register(ipcChannels.personnelGetEmployee, z.tuple([personnelSchemas.id]), personnelSchemas.employeeCard,
    ([id]) => personnel.getEmployee(id))
  register(ipcChannels.personnelCreateEmployee, z.tuple([personnelSchemas.employeeDetails]), personnelSchemas.employeeCard,
    ([input]) => personnel.createEmployee(input))
  register(ipcChannels.personnelUpdateEmployee, z.tuple([personnelSchemas.id, personnelSchemas.employeeDetails, z.boolean().optional()]), personnelSchemas.employeeCard,
    ([id, input, reviewed]) => personnel.updateEmployee(id, input, reviewed))
  register(ipcChannels.personnelListDepartments, z.tuple([]), personnelSchemas.department.array(),
    (_args) => personnel.listDepartments())
  register(ipcChannels.personnelCreateDepartment, z.tuple([personnelSchemas.departmentInput]), personnelSchemas.department,
    ([input]) => personnel.createDepartment(input))
  register(ipcChannels.personnelListPositions, z.tuple([]), personnelSchemas.position.array(),
    (_args) => personnel.listPositions())
  register(ipcChannels.personnelCreatePosition, z.tuple([personnelSchemas.positionInput]), personnelSchemas.position,
    ([input]) => personnel.createPosition(input))
  register(ipcChannels.personnelGetDictionary, z.tuple([personnelSchemas.dictionaryKind]), personnelSchemas.dictionarySnapshot,
    ([kind]) => personnel.getDictionary(kind))
  register(ipcChannels.personnelRenameDictionaryEntry, z.tuple([personnelSchemas.dictionaryKind, personnelSchemas.id, personnelSchemas.dictionaryName, personnelSchemas.revision]), personnelSchemas.dictionarySnapshot,
    args => personnel.renameDictionaryEntry(...args))
  register(ipcChannels.personnelDeleteDictionaryEntry, z.tuple([personnelSchemas.dictionaryKind, personnelSchemas.id, personnelSchemas.revision]), personnelSchemas.dictionarySnapshot,
    args => personnel.deleteDictionaryEntry(...args))
  register(ipcChannels.personnelReorderDictionary, z.tuple([personnelSchemas.dictionaryKind, personnelSchemas.dictionaryIds, personnelSchemas.revision]), personnelSchemas.dictionarySnapshot,
    args => personnel.reorderDictionary(...args))

  register(ipcChannels.leaveListRights, z.tuple([leaveSchemas.id]), leaveSchemas.employeeRight.array(), ([id]) => leave.listRights(id))
  register(ipcChannels.leaveSaveRights, z.tuple([leaveSchemas.id,leaveSchemas.rightsInput]), leaveSchemas.employeeRight.array(), ([id,input]) => leave.saveRights(id,input))
  register(ipcChannels.leaveOmsServiceProjection, z.tuple([leaveSchemas.id,leaveSchemas.calendarDate.optional()]), leaveSchemas.omsServiceProjection, ([id,onDate]) => leave.getOmsServiceLeaveProjection(id,onDate))
  register(ipcChannels.leavePeriodAttention, z.tuple([leaveSchemas.calendarDate]), leaveSchemas.periodAttentionSummary,
    ([date]) => leave.getPeriodAttention(date))
  register(ipcChannels.leaveListInitialBalanceReviews,z.tuple([leaveSchemas.id]),leaveSchemas.initialBalanceReview.array(),([id])=>leave.listInitialBalanceReviews(id))
  register(ipcChannels.leaveConfirmInitialBalanceComplete,z.tuple([leaveSchemas.id,leaveSchemas.periodLeaveType]),leaveSchemas.initialBalanceReview,
    ([id,type])=>leave.confirmInitialBalanceComplete(id,type))
  register(ipcChannels.leaveGetServiceLeaveStart, z.tuple([leaveSchemas.id]), leaveSchemas.calendarDate.nullable(), ([id]) => leave.getServiceLeaveStart(id))
  register(ipcChannels.leaveSaveServiceLeaveStart, z.tuple([leaveSchemas.id, leaveSchemas.calendarDate.nullable()]), leaveSchemas.calendarDate.nullable(), ([id,date]) => leave.saveServiceLeaveStart(id,date))
  register(ipcChannels.leaveGetRecord, z.tuple([leaveSchemas.id]), leaveSchemas.record, ([id]) => leave.getRecord(id))
  register(ipcChannels.leaveUpdate, z.tuple([leaveSchemas.leaveUpdate]), leaveSchemas.record, ([input]) => leave.updateLeave(input))
  register(ipcChannels.leaveRestore, z.tuple([leaveSchemas.id, leaveSchemas.revision]), leaveSchemas.record, ([id, revision]) => leave.restoreLeave(id, revision))
  register(ipcChannels.leaveDelete, z.tuple([leaveSchemas.id, leaveSchemas.revision]), z.null(), ([id, revision]) => leave.deleteLeave(id, revision))
  register(ipcChannels.leaveCancel, z.tuple([leaveSchemas.id, leaveSchemas.revision, leaveSchemas.cancelReason]),
    leaveSchemas.record, ([id, revision, reason]) => leave.cancelLeave(id, revision, reason))
  register(ipcChannels.leaveProposeEditAllocation,
    z.tuple([leaveSchemas.id, leaveSchemas.revision, leaveSchemas.periodLeaveType, leaveSchemas.registration.shape.usedDays, leaveSchemas.calendarDate, leaveSchemas.calendarDate]),
    leaveSchemas.allocationProposal, ([id, revision, type, days, start, end]) => leave.proposeEditAllocation(id, revision, type, days, start, end))
  register(ipcChannels.leaveRegister, z.tuple([leaveSchemas.registration]), leaveSchemas.record,
    ([input]) => leave.registerLeave(input))
  register(ipcChannels.leaveListRecords, z.tuple([leaveSchemas.id.nullable()]), leaveSchemas.record.array(),
    ([employeeId]) => leave.listRecords(employeeId))
  register(ipcChannels.leaveGetBalances, z.tuple([leaveSchemas.id]), leaveSchemas.balance.array(),
    ([employeeId]) => leave.getBalances(employeeId))
  register(ipcChannels.leaveProposeAllocation, z.tuple([leaveSchemas.id, leaveSchemas.periodLeaveType, leaveSchemas.registration.shape.usedDays, leaveSchemas.calendarDate, leaveSchemas.calendarDate]),
    leaveSchemas.allocationProposal, ([employeeId, type, days, start, end]) => leave.proposeAllocation(employeeId, type, days, start, end))
  register(ipcChannels.leaveListPeriods, z.tuple([personnelSchemas.id]), leaveSchemas.confirmedPeriod.array(),
    ([employeeId]) => leave.listPeriods(employeeId))
  register(ipcChannels.leaveProposePeriods, z.tuple([personnelSchemas.id, leaveSchemas.calendarDate, leaveSchemas.periodLeaveType]),
    leaveSchemas.proposedPeriod.array(), ([employeeId, throughDate, leaveType]) => leave.proposePeriods(employeeId, throughDate, leaveType))
  register(ipcChannels.leaveSavePeriods, z.tuple([personnelSchemas.id, leaveSchemas.periodsInput]), leaveSchemas.confirmedPeriod.array(),
    ([employeeId, periods]) => leave.savePeriods(employeeId, periods))
  register(ipcChannels.leaveDeletePeriod, z.tuple([personnelSchemas.id]), z.null(),
    ([periodId]) => leave.deletePeriod(periodId))

  // Internal registration only: channels and signatures come from the allowlist.
  // Keep security checks here when adding future explicitly allowed operations.
  function register<Channel extends keyof IpcOperations>(
    channel: Channel,
    argsSchema: z.ZodType<IpcOperations[Channel]['args']>,
    resultSchema: z.ZodType<IpcOperations[Channel]['result']>,
    execute: (args: IpcOperations[Channel]['args']) => IpcOperations[Channel]['result'] | Promise<IpcOperations[Channel]['result']>,
  ) {
    // Register once per app lifecycle; resolve the current window for every call.
    ipc.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]): IpcResult<IpcOperations[Channel]['result']> | Promise<IpcResult<IpcOperations[Channel]['result']>> => {
      try {
        const window = getWindow()
        if (!window || window.isDestroyed()) return { ok: false, error: { code: 'FORBIDDEN' } }
        const contents = window.webContents
        if (contents.isDestroyed() || event.sender !== contents ||
          !event.senderFrame || event.senderFrame !== contents.mainFrame ||
          event.senderFrame.url !== allowedUrl) {
          return { ok: false, error: { code: 'FORBIDDEN' } }
        }
        if (lifecycle?.isClosing() && channel !== ipcChannels.storageGetStatus)
          return { ok: false, error: { code: 'UNAVAILABLE' } }
        const parsed = argsSchema.safeParse(args)
        if (!parsed.success) return { ok: false, error: { code: 'INVALID_ARGUMENTS' } }
        const notify = () => {
          const channels = new Set<string>([
            ipcChannels.controlSetState,
            ipcChannels.personnelCreateEmployee,ipcChannels.personnelUpdateEmployee,ipcChannels.personnelDeleteEmployee,
            ipcChannels.senioritySaveServiceAccounting,ipcChannels.seniorityClearServiceAccounting,ipcChannels.senioritySaveAllowance,ipcChannels.seniorityClearAllowance,ipcChannels.senioritySaveRank,ipcChannels.seniorityClearRank,
            ipcChannels.leaveSaveServiceLeaveStart,ipcChannels.leaveSaveRights,ipcChannels.leaveSavePeriods,ipcChannels.leaveDeletePeriod,ipcChannels.backupConfirmRestore,
          ])
          // setReminderState returns the complete post-mutation snapshot to its
          // sole authorized renderer, so that renderer applies the IPC result.
          // Other personnel mutations still publish invalidation events.
          if(channels.has(channel)&&channel!==ipcChannels.controlSetState)try{contents.send?.('personnelControl:changed')}catch{/* A refresh failure cannot undo a successful mutation. */}
        }
        const accept=(data:IpcOperations[Channel]['result'])=>{const value=resultSchema.parse(data);notify();return {ok:true as const,data:value}}
        const result = execute(parsed.data)
        // Keep synchronous diagnostics synchronous; await privileged operations
        // before validating output and normalizing errors. No authentication.
        if (result instanceof Promise) {
          lifecycle?.begin()
          return result.then(accept)
            .catch(error => ({ ok: false as const, error: { code: error instanceof InvalidUpdateConfirmation ? 'INVALID_ARGUMENTS' as const : (error instanceof DocumentsError || error instanceof BackupError || error instanceof PersonnelError || error instanceof LeaveError || error instanceof SeniorityRanksError || error instanceof PersonnelControlError) ? error.code : 'INTERNAL_ERROR' as const } }))
            .finally(() => lifecycle?.end())
        }
        return accept(result)
      } catch (error) {
        // Never return exceptions, paths or Electron objects to the renderer.
        return { ok: false, error: { code: (error instanceof DocumentsError || error instanceof BackupError || error instanceof PersonnelError || error instanceof LeaveError || error instanceof SeniorityRanksError || error instanceof PersonnelControlError) ? error.code : 'INTERNAL_ERROR' } }
      }
    })
  }
}
