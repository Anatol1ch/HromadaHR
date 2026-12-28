import { DocumentsService } from './documents/service.js'
import { PersonnelControlService } from './personnel-control/service.js'
import { ZoomController } from './zoom.js'
import { createStartup } from './startup.js'
import { openContact } from './contacts.js'
import { PersonnelService } from './personnel/service.js'
import { SeniorityRanksService } from './seniority-ranks/service.js'
import { LeaveService } from './leave/service.js'
import { app, BrowserWindow, dialog, ipcMain, net, shell } from 'electron'
import { dirname, join } from 'node:path'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerIpcHandlers } from './ipc.js'
import { Storage, storagePath } from './storage/index.js'
import { BackupService } from './backup/service.js'
import { BackupController } from './backup/controller.js'
import { tryAcquireInstallLifecycleLock } from './install-lifecycle-lock.js'
import { createProductionUpdates } from './updates/velopack.js'
import { AFTER_UPDATE, createApplyJournal } from './updates/journal.js'
import { finalizeUpdate } from './updates/finalize.js'

const identity = 'HromadaHR'
app.setName(identity)
if (process.platform === 'win32') app.setAppUserModelId('local.hromadahr')

// Unpackaged built runs also use local files. Only pnpm dev opts into Vite.
const isDev = !app.isPackaged && process.argv.includes('--dev')
const backupOnboardingProfile = process.env.HROMADAHR_BACKUP_ONBOARDING_PROFILE
const isBackupOnboardingTest = isDev && Boolean(backupOnboardingProfile)
if (backupOnboardingProfile && (!isBackupOnboardingTest || !process.env.LOCALAPPDATA || !/^run-[a-f0-9]{32}$/.test(backupOnboardingProfile))) {
  throw new Error('Invalid isolated backup onboarding test profile.')
}
const directory = dirname(fileURLToPath(import.meta.url))
// This marker is written only into explicitly requested local test packages.
const applyTest = app.isPackaged && existsSync(join(directory, 'update-apply-test.json'))
const localData = applyTest && process.env.LOCALAPPDATA
  ? join(process.env.LOCALAPPDATA, 'HromadaHR-update-test') : process.env.LOCALAPPDATA
const devUrl = 'http://127.0.0.1:5176/'
const builtFile = join(directory, '../../dist/index.html')
const iconDirectory = app.isPackaged ? join(process.resourcesPath, 'assets') : join(directory, 'assets')
const backupOnboardingLocalRoot = isBackupOnboardingTest
  ? join(process.env.LOCALAPPDATA!, 'HromadaHR-backup-onboarding', 'profiles', backupOnboardingProfile!) : undefined
const backupOnboardingBackupRoot = backupOnboardingLocalRoot ? join(backupOnboardingLocalRoot, 'backups') : undefined
const userData = isBackupOnboardingTest
  ? join(app.getPath('appData'), 'HromadaHR-backup-onboarding', 'profiles', backupOnboardingProfile!)
  : join(app.getPath('appData'), applyTest ? 'HromadaHR-update-test' : isDev ? 'HromadaHR-dev' : 'HromadaHR')
app.setPath('userData', userData)
if (backupOnboardingBackupRoot) {
  app.setPath('sessionData', join(userData, 'session'))
  app.setPath('logs', join(userData, 'logs'))
  app.setPath('crashDumps', join(userData, 'crashes'))
  mkdirSync(join(backupOnboardingBackupRoot, 'primary'), { recursive: true })
  mkdirSync(join(backupOnboardingBackupRoot, 'reserve'), { recursive: true })
}
// Select userData before the lock: development and built profiles are independent.
const hasLock = app.requestSingleInstanceLock()
let lifecycleLock: ReturnType<typeof tryAcquireInstallLifecycleLock> = null
let lifecycleAvailable = true
if (hasLock && !isDev && process.platform === 'win32') {
  try {
    lifecycleLock = tryAcquireInstallLifecycleLock()
    lifecycleAvailable = lifecycleLock !== null
  } catch {
    lifecycleAvailable = false
  }
}
let mainWindow: BrowserWindow | null = null
const zoom = new ZoomController(join(app.getPath('userData'), 'interface-settings.json'), () => mainWindow?.webContents ?? null)
const storage = new Storage()
const updates = createProductionUpdates(app.getVersion(), app.isPackaged, app.getPath('userData'), () => net.isOnline(),
  applyTest && localData ? join(localData, 'feed') : undefined, isDev)
const applyJournal = createApplyJournal(app.getPath('userData'))
let completedUpdateVersion: string | null = null
let resolveUpdateCompletionReady: () => void = () => {}
const updateCompletionReady = new Promise<void>(resolve => { resolveUpdateCompletionReady = resolve })
let applyPlan: Awaited<ReturnType<typeof updates.prepareApply>> | undefined
let activeOperations = 0
updates.onChanged(status => {
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('updates:changed', status)
  }
})
const backups = new BackupService(storage)
let closing = false
let exitRequested = false
let finalQuitAllowed = false
let exitBackup: Promise<void> | undefined
let quitWait: ReturnType<typeof setInterval> | undefined
let acknowledgeRenderer: () => void
const rendererMounted = new Promise<void>(resolve => { acknowledgeRenderer = resolve })
const startBackups = () => { if (!closing && storage.getStatus().state === 'ready') backups.start() }
const backupController = new BackupController(backups, () => mainWindow, startBackups, undefined, undefined, backupOnboardingBackupRoot)
const startup = createStartup({
  openWindow: createWindow,
  initializeStorage: () => storage.initializeSafely(() => backupOnboardingLocalRoot
    ? join(backupOnboardingLocalRoot, 'data', 'hromadahr.db') : storagePath(localData, isDev)),
  getStatus: () => storage.getStatus(), startBackups, isClosing: () => closing,
})

async function createWindow() {
  const window = new BrowserWindow({
    width: 1000,
    height: 700,
    title: identity,
    icon: join(iconDirectory, process.platform === 'win32' ? 'hromadahr.ico' : 'hromadahr.png'),
    backgroundColor: '#f7f6fa',
    show: false,
    webPreferences: {
      preload: join(directory, '../preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  const painted = new Promise<boolean>(resolve => {
    window.once('ready-to-show', () => {
      if (!window.isDestroyed()) {
        // AID: maximize before showing; Windows handles work area and DPI.
        zoom.apply()
        window.maximize()
        window.show()
        resolve(true)
      }
    })
    window.once('closed', () => resolve(false))
  })
  const closed = new Promise<false>(resolve => { window.once('closed', () => resolve(false)) })
  mainWindow = window
  window.webContents.on('did-start-navigation', (_event, _url, _inPlace, isMainFrame) => {
    if (isMainFrame) backupController.invalidate()
  })
  window.webContents.on('destroyed', () => backupController.invalidate())
  window.webContents.on('will-prevent-unload', () => {
    // A renderer draft or pending operation canceled the quit.
    if (!closing) return
    closing = false
    exitRequested = false
    if (applyPlan) { applyPlan = undefined; updates.cancelApply() }
    if (quitWait) { clearInterval(quitWait); quitWait = undefined }
    startBackups()
  })
  window.removeMenu()
  window.webContents.on('did-finish-load', zoom.apply)
  window.webContents.on('before-input-event', (event, input) => {
    if (zoom.shortcut(input)) event.preventDefault()
  })
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('will-redirect', (event) => event.preventDefault())
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.session.setPermissionCheckHandler(() => false)
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
    if (exitRequested) app.quit()
  })
  try {
    if (isDev) await window.loadURL(devUrl)
    else await window.loadFile(builtFile)
    console.log(`[HromadaHR] ${isDev ? 'dev' : 'built'}: ${window.webContents.getURL()}`)
    if (!await painted) return false
    // The first trusted status read comes from the mounted App effect. Wait
    // for it too, so dynamic React/CSS loading precedes SQLite preparation.
    return await Promise.race([rendererMounted.then(() => true), closed])
  } catch (error) {
    console.error('[HromadaHR] Не вдалося завантажити інтерфейс:', error)
    dialog.showErrorBox(identity, 'Не вдалося завантажити інтерфейс. Перевірте збірку або запуск Vite у dev-режимі.')
    app.quit()
    return false
  }
}

if (!hasLock) {
  app.quit()
} else if (!lifecycleAvailable) {
  dialog.showErrorBox(identity, 'Триває встановлення або видалення HromadaHR. Повторіть запуск після завершення операції.')
  app.quit()
} else {
  registerIpcHandlers(ipcMain, () => mainWindow, isDev ? devUrl : pathToFileURL(builtFile).href, () => ({
    name: app.getName(), version: app.getVersion(), mode: isDev ? 'dev' : 'built',
  }), () => {
    acknowledgeRenderer()
    return storage.getStatus()
  }, backupController, () => app.quit(), new PersonnelService(storage, () => backups.isBusy()), new LeaveService(storage, () => backups.isBusy()),
  id => openContact(id, uri => shell.openExternal(uri)), backupController.getHistory, zoom, new SeniorityRanksService(storage, () => backups.isBusy()), new PersonnelControlService(storage, () => backups.isBusy()), new DocumentsService(storage, () => backups.isBusy()), updates,
  async () => { try { await shell.openExternal('https://github.com/Anatol1ch/HromadaHR'); return true } catch { return false } }, {
    isClosing: () => closing,
    begin: () => { activeOperations++ },
    end: () => { activeOperations-- },
    apply: async id => {
      if (closing) return false
      const plan = await updates.prepareApply(id)
      if (closing) { updates.cancelApply(); return false }
      applyPlan = plan
      closing = true
      setImmediate(() => app.quit())
      return true
    },
    consumeCompletion: async () => {
      await updateCompletionReady
      const version = completedUpdateVersion
      if (version) {
        completedUpdateVersion = null
        applyJournal.clear()
      }
      return version
    },
  })
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })
  void app.whenReady().then(startup.start).then(async () => {
    if (!closing && storage.getStatus().state === 'ready') {
      await updates.restorePrepared()
      if (!closing) void updates.check()
    }
    if (app.isPackaged && !closing) {
      const outcome = applyJournal.inspect(app.getVersion(), process.argv.includes(AFTER_UPDATE))
      if (outcome === 'completed') completedUpdateVersion = app.getVersion()
      else if (outcome) {
        const message = outcome === 'interrupted'
          ? 'Попереднє оновлення не завершено. Перевірте оновлення та повторіть спробу.'
          : 'Оновлення встановлено. Автоматичний перезапуск не підтверджено.'
        void dialog.showMessageBox({ type: 'warning', title: identity, message }).then(() => applyJournal.clear()).catch(() => {})
      }
    }
    resolveUpdateCompletionReady()
  }).catch(() => {
    resolveUpdateCompletionReady()
    dialog.showErrorBox(identity, 'Не вдалося підготувати застосунок. Перезапустіть HromadaHR або зверніться по технічну допомогу.')
    app.quit()
  })
  app.on('before-quit', event => {
    if (finalQuitAllowed) return
    event.preventDefault()
    exitRequested = true
    closing = true
    backups.stop()
    if (quitWait) return
    quitWait = setInterval(() => {
      if (startup.isInitializing() || backups.isBusy() || activeOperations > 0) return
      clearInterval(quitWait); quitWait = undefined
      const window = mainWindow
      if (window && !window.isDestroyed()) { window.close(); return }
      if (exitBackup) return
      exitBackup = (async () => {
        if (applyPlan) {
          const plan = applyPlan
          try {
            await finalizeUpdate({
              backup: () => backups.runOnClose(), verify: plan.verify,
              close: () => storage.close(), record: () => applyJournal.write(plan.version),
              // The updater's termination timeout starts only after storage closes.
              launch: plan.launch,
            })
            finalQuitAllowed = true
            app.quit()
            return
          } catch (error) {
            console.error('[HromadaHR] Оновлення не розпочато:', error)
            applyPlan = undefined
            updates.cancelApply()
            applyJournal.clear()
            if (storage.getStatus().state === 'closed') {
              try { await storage.reopen(false) } catch { /* Recovery screen handles storage errors. */ }
            }
            exitBackup = undefined
            if (quitWait) { clearInterval(quitWait); quitWait = undefined }
            closing = false
            exitRequested = false
            backups.resumeAfterCancelledShutdown()
            await createWindow()
            await dialog.showMessageBox({ type: 'warning', title: identity,
              message: 'Оновлення не розпочато',
              detail: 'Перевірте резервні копії та стан застосунку. Після усунення проблеми повторіть спробу.' })
            return
          }
        }
        try { await backups.runOnClose() }
        catch { console.error('[HromadaHR] Не вдалося завершити резервування перед виходом.') }
        finally { finalQuitAllowed = true; app.quit() }
      })()
    }, 100)
  })
  app.on('will-quit', () => {
    if (quitWait) clearInterval(quitWait)
    backups.stop(); backupController.invalidate(); storage.close(); lifecycleLock?.close()
  })
  app.on('activate', () => {
    if (!closing && BrowserWindow.getAllWindows().length === 0) void createWindow()
  })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
