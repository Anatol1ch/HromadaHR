import { contextBridge, ipcRenderer } from 'electron'
import type { HromadaHRApi, IpcOperations, IpcResult } from '../shared/ipc.js'
import { ipcChannels } from '../shared/ipc.js'

// Private transport; only the explicit methods below cross contextBridge.
async function call<C extends keyof IpcOperations>(channel: C, ...args: IpcOperations[C]['args']): Promise<IpcResult<IpcOperations[C]['result']>> {
  try { return await ipcRenderer.invoke(channel, ...args) }
  catch { return { ok: false, error: { code: 'UNAVAILABLE' } } }
}

const api: HromadaHRApi = {
  updates: {
    onChanged: listener => {
      const handler = (_event: Electron.IpcRendererEvent, status: import('../shared/updates.js').UpdateStatus) => listener(status)
      ipcRenderer.on('updates:changed', handler)
      return () => { ipcRenderer.removeListener('updates:changed', handler) }
    },
    getStatus: () => call(ipcChannels.updatesGetStatus),
    check: () => call(ipcChannels.updatesCheck),
    download: id => call(ipcChannels.updatesDownload, id),
    apply: id => call(ipcChannels.updatesApply, id),
    consumeCompletion: () => call(ipcChannels.updatesConsumeCompletion),
  },
  documents: {
    listDocuments:()=>call(ipcChannels.documentsList), getDocument:id=>call(ipcChannels.documentsGet,id),
    createDocument:input=>call(ipcChannels.documentsCreate,input), updateDocument:input=>call(ipcChannels.documentsUpdate,input),
    deleteDocument:(id,revision)=>call(ipcChannels.documentsDelete,id,revision),
  },
  personnelControl:{
    getOverview:()=>call(ipcChannels.controlOverview),setReminderState:input=>call(ipcChannels.controlSetState,input),
    onChanged:listener=>{const handler=()=>listener();ipcRenderer.on('personnelControl:changed',handler);return()=>{ipcRenderer.removeListener('personnelControl:changed',handler)}},
  },
  seniorityRanks: {
    getRankProjection:id=>call(ipcChannels.seniorityGetRankProjection,id),
    getServiceProjection: id => call(ipcChannels.seniorityGetServiceProjection, id),
    getServiceAccounting: id => call(ipcChannels.seniorityGetServiceAccounting, id),
    previewServiceAccounting: (id,input,on) => call(ipcChannels.seniorityPreviewServiceAccounting,id,input,on),
    saveServiceAccounting: (id, input) => call(ipcChannels.senioritySaveServiceAccounting, id, input),
    clearServiceAccounting: id => call(ipcChannels.seniorityClearServiceAccounting, id),
    listOverview: () => call(ipcChannels.seniorityListOverview),
    getAllowance: (id) => call(ipcChannels.seniorityGetAllowance, id),
    saveAllowance: (id, input) => call(ipcChannels.senioritySaveAllowance, id, input),
    clearAllowance: (id) => call(ipcChannels.seniorityClearAllowance, id),
    getRank: (id) => call(ipcChannels.seniorityGetRank, id),
    saveRank: (id, input) => call(ipcChannels.senioritySaveRank, id, input),
    clearRank: (id) => call(ipcChannels.seniorityClearRank, id),
  },
  personnel: {
    deleteEmployee: id => call(ipcChannels.personnelDeleteEmployee, id),
    listEmployees: () => call(ipcChannels.personnelListEmployees),
    getEmployee: (id) => call(ipcChannels.personnelGetEmployee, id),
    createEmployee: (input) => call(ipcChannels.personnelCreateEmployee, input),
    updateEmployee: (id, input, reviewed) => reviewed === undefined ? call(ipcChannels.personnelUpdateEmployee, id, input) : call(ipcChannels.personnelUpdateEmployee, id, input, reviewed),
    listDepartments: () => call(ipcChannels.personnelListDepartments),
    createDepartment: (input) => call(ipcChannels.personnelCreateDepartment, input),
    listPositions: () => call(ipcChannels.personnelListPositions),
    createPosition: (input) => call(ipcChannels.personnelCreatePosition, input),
    getDictionary: kind => call(ipcChannels.personnelGetDictionary, kind),
    renameDictionaryEntry: (kind, id, name, revision) => call(ipcChannels.personnelRenameDictionaryEntry, kind, id, name, revision),
    deleteDictionaryEntry: (kind, id, revision) => call(ipcChannels.personnelDeleteDictionaryEntry, kind, id, revision),
    reorderDictionary: (kind, ids, revision) => call(ipcChannels.personnelReorderDictionary, kind, ids, revision),
  },
  leave: {
    getOmsServiceLeaveProjection: (id,onDate) => call(ipcChannels.leaveOmsServiceProjection, id,onDate),
    getPeriodAttention: date => call(ipcChannels.leavePeriodAttention, date),
    listInitialBalanceReviews: id => call(ipcChannels.leaveListInitialBalanceReviews,id),
    confirmInitialBalanceComplete: (id,type) => call(ipcChannels.leaveConfirmInitialBalanceComplete,id,type),
    listRights: id => call(ipcChannels.leaveListRights,id),
    saveRights: (id,input) => call(ipcChannels.leaveSaveRights,id,input),
    getServiceLeaveStart: id => call(ipcChannels.leaveGetServiceLeaveStart, id),
    saveServiceLeaveStart: (id, date) => call(ipcChannels.leaveSaveServiceLeaveStart, id, date),
    getRecord: id => call(ipcChannels.leaveGetRecord, id),
    updateLeave: input => call(ipcChannels.leaveUpdate, input),
    restoreLeave: (id, revision) => call(ipcChannels.leaveRestore, id, revision),
    deleteLeave: (id, revision) => call(ipcChannels.leaveDelete, id, revision),
    cancelLeave: (id, revision, reason) => call(ipcChannels.leaveCancel, id, revision, reason),
    proposeEditAllocation: (id, revision, type, days, startDate, endDate) => call(ipcChannels.leaveProposeEditAllocation, id, revision, type, days, startDate, endDate),
    registerLeave: input => call(ipcChannels.leaveRegister, input),
    listRecords: employeeId => call(ipcChannels.leaveListRecords, employeeId),
    getBalances: employeeId => call(ipcChannels.leaveGetBalances, employeeId),
    proposeAllocation: (employeeId, type, days, startDate, endDate) => call(ipcChannels.leaveProposeAllocation, employeeId, type, days, startDate, endDate),
    listPeriods: employeeId => call(ipcChannels.leaveListPeriods, employeeId),
    proposePeriods: (employeeId, throughDate, leaveType) => call(ipcChannels.leaveProposePeriods, employeeId, throughDate, leaveType),
    savePeriods: (employeeId, periods) => call(ipcChannels.leaveSavePeriods, employeeId, periods),
    deletePeriod: periodId => call(ipcChannels.leaveDeletePeriod, periodId),
  },
  backup: {
    listCopies: () => call(ipcChannels.backupListCopies),
    selectCopy: id => call(ipcChannels.backupSelectCopy, id),
    openCopyLocation: (id, slot) => call(ipcChannels.backupOpenCopyLocation, id, slot),
    openBackupFolder: slot => call(ipcChannels.backupOpenFolder, slot),
    getHistory: () => call(ipcChannels.backupGetHistory),
    getStatus: () => call(ipcChannels.backupGetStatus),
    chooseFolder: slot => call(ipcChannels.backupChooseFolder, slot),
    runManual: () => call(ipcChannels.backupRunManual),
    chooseRestore: () => call(ipcChannels.backupChooseRestore),
    confirmRestore: token => call(ipcChannels.backupConfirmRestore, token),
  },
  system: {
    getZoom: () => call(ipcChannels.systemGetZoom),
    setZoom: percent => call(ipcChannels.systemSetZoom, percent),
    openContact: id => call(ipcChannels.systemOpenContact, id),
    openRepository: () => call(ipcChannels.systemOpenRepository),
    quit: () => call(ipcChannels.systemQuit),
    getInfo: async () => {
      try {
        return await ipcRenderer.invoke(ipcChannels.systemGetInfo)
      } catch {
        return { ok: false, error: { code: 'UNAVAILABLE' } }
      }
    },
  },
  storage: {
    retry: () => call(ipcChannels.storageRetry),
    getStatus: async () => {
      try {
        return await ipcRenderer.invoke(ipcChannels.storageGetStatus)
      } catch {
        return { ok: false, error: { code: 'UNAVAILABLE' } }
      }
    },
  },
}

contextBridge.exposeInMainWorld('hromadaHR', api)
