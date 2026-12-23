import koffi from 'koffi'

// Shared with scripts/invoke-install-lifecycle.ps1. Ownership stays on Main's
// thread until SQLite has closed. Fast Velopack hooks exit before Main loads.
export const INSTALL_LIFECYCLE_MUTEX = 'Local\\HromadaHR.InstallLifecycle.v1'

export function tryAcquireInstallLifecycleLock(name = INSTALL_LIFECYCLE_MUTEX) {
  if (process.platform !== 'win32') return { close() {} }
  const kernel = koffi.load('kernel32.dll')
  const create = kernel.func('void * __stdcall CreateMutexW(void *attributes, int initialOwner, str16 name)')
  const wait = kernel.func('uint32 __stdcall WaitForSingleObject(void *handle, uint32 milliseconds)')
  const release = kernel.func('int __stdcall ReleaseMutex(void *handle)')
  const close = kernel.func('int __stdcall CloseHandle(void *handle)')
  const handle = create(null, 0, name)
  if (!handle) throw new Error('Cannot create installation lifecycle mutex')
  const result = Number(wait(handle, 0))
  if (result !== 0 && result !== 0x80) {
    close(handle)
    if (result === 0x102) return null
    throw new Error('Cannot acquire installation lifecycle mutex')
  }
  let closed = false
  return {
    close() {
      if (closed) return
      closed = true
      release(handle)
      close(handle)
    },
  }
}
