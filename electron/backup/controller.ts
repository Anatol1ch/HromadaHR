import { dialog, shell } from 'electron'
import type { BrowserWindow } from 'electron'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { join } from 'node:path'
import { realpathSync } from 'node:fs'
import type { BackupSlot } from '../../shared/backup.js'
import type { BackupService } from './service.js'
import { BackupError, directory } from './files.js'

export function isWithinBackupRoot(root: string, selected: string) {
  const relativePath = relative(resolve(root), resolve(selected))
  return relativePath !== '' && !isAbsolute(relativePath) && relativePath !== '..' && !relativePath.startsWith(`..${sep}`)
}

export class BackupController {
  private generation = 0
  constructor(private service: BackupService, private getWindow: () => BrowserWindow | null,
    private onRestored: () => void = () => {},
    private openPath: (path: string) => Promise<string> = path => shell.openPath(path),
    private showItem: (path: string) => void = path => shell.showItemInFolder(path),
    private allowedBackupRoot?: string) {}
  invalidate() { this.generation++; this.service.invalidateSelections() }
  getStatus = () => this.service.getStatus()
  listCopies = () => this.service.listCopies()
  selectCopy = (id: string) => this.service.selectCopy(id)
  openCopyLocation = async (id: string, slot: BackupSlot): Promise<null> => {
    if (slot !== 1 && slot !== 2) throw new BackupError('INVALID_SELECTION')
    const path = await this.service.copyLocation(id, slot)
    this.checkBackupPath(path)
    try { this.showItem(path) } catch { throw new BackupError('FOLDER_UNAVAILABLE') }
    return null
  }
  getHistory = () => this.service.getHistory()
  runManual = () => this.service.runManual()
  retryStorage = () => this.service.retryStorage()
  openBackupFolder = async (slot: BackupSlot): Promise<null> => {
    if (slot !== 1 && slot !== 2) throw new BackupError('INVALID_SELECTION')
    const status = this.service.getStatus()
    if (status.busy) throw new BackupError('BUSY')
    const target = status.targets.find(value => value.slot === slot)
    if (!target?.path) throw new BackupError('NOT_CONFIGURED')
    try {
      const path = directory(target.path)
      this.checkBackupPath(path)
      if (await this.openPath(path)) throw new Error('Open failed')
      return null
    } catch { throw new BackupError('FOLDER_UNAVAILABLE') }
  }
  private window() {
    const window = this.getWindow()
    if (!window || window.isDestroyed()) throw new BackupError('INVALID_SELECTION')
    return window
  }
  private check(window: BrowserWindow, generation: number) {
    if (window !== this.getWindow() || window.isDestroyed() || generation !== this.generation) throw new BackupError('INVALID_SELECTION')
  }
  private checkBackupPath(path: string) {
    if (!this.allowedBackupRoot) return
    let root: string, selected: string
    try { root = realpathSync.native(this.allowedBackupRoot); selected = realpathSync.native(path) }
    catch { throw new BackupError('INVALID_SELECTION') }
    if (!isWithinBackupRoot(root, selected)) throw new BackupError('TEST_PROFILE_PATH_REQUIRED')
  }
  chooseFolder = async (slot: BackupSlot) => {
    const status = await this.service.chooseFolder(slot, async () => {
      const window = this.window(), generation = this.generation
      const result = await dialog.showOpenDialog(window, {
        title: `Тека резервування ${slot}`,
        ...(this.allowedBackupRoot ? { defaultPath: join(this.allowedBackupRoot, slot === 1 ? 'primary' : 'reserve') } : {}),
        properties: ['openDirectory', 'dontAddToRecent'],
      })
      this.check(window, generation)
      const selected = result.canceled ? null : result.filePaths[0] ?? null
      if (selected) this.checkBackupPath(selected)
      return selected
    })
    if (status) setImmediate(() => { void this.service.runAutomatic().catch(() => {}) })
    return status
  }
  chooseRestore = () => this.service.chooseRestore(async () => {
    const window = this.window(), generation = this.generation
    const result = await dialog.showOpenDialog(window, { title: 'Виберіть резервну копію HromadaHR',
      properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'SQLite', extensions: ['db'] }] })
    this.check(window, generation)
    const selected = result.canceled ? null : result.filePaths[0] ?? null
    if (selected) this.checkBackupPath(selected)
    return selected
  })
  confirmRestore = async (token: string) => {
    const result = await this.service.confirmRestore(token, async () => {
      const window = this.window(), generation = this.generation
      const answer = await dialog.showMessageBox(window, { type: 'warning', title: 'Відновлення HromadaHR',
        message: 'Замінити поточні дані вибраною резервною копією?',
        detail: this.service.emergencyAvailable() ?
          'Початкові файли буде збережено для діагностики. Це не гарантовано справна SQLite-копія. Після відновлення інтерфейс перезавантажиться.' :
          'Перед заміною буде створено захисну копію. Після відновлення інтерфейс перезавантажиться.',
        buttons: ['Скасувати', 'Відновити дані'], defaultId: 0, cancelId: 0, noLink: true })
      this.check(window, generation)
      return answer.response === 1
    })
    if (result.restored) {
      this.onRestored()
      setTimeout(() => {
        const window = this.getWindow()
        if (window && !window.isDestroyed()) window.webContents.reload()
      }, 100)
    }
    return result
  }
}
