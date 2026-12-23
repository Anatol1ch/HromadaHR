import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { tryAcquireInstallLifecycleLock } from '../dist-electron/electron/install-lifecycle-lock.js'

test('Windows lifecycle mutex excludes installation and application across processes', async () => {
  if (process.platform !== 'win32') {
    const lock = tryAcquireInstallLifecycleLock()
    lock.close()
    return
  }
  const name = 'Local\\HromadaHR.Test.' + randomUUID()
  const script = `$m=[Threading.Mutex]::new(\$false,'${name}'); \$null=\$m.WaitOne(); [Console]::WriteLine('locked'); [Console]::ReadLine(); \$m.ReleaseMutex(); \$m.Dispose()`
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true })
  const exited = once(child, 'exit')
  try {
    const [output] = await Promise.race([
      once(child.stdout, 'data'),
      exited.then(() => { throw Error('Mutex holder exited early') }),
    ])
    assert.match(output.toString(), /locked/)
    assert.equal(tryAcquireInstallLifecycleLock(name), null)
    child.stdin.end('\n')
    const [code] = await exited
    assert.equal(code, 0)
    const lock = tryAcquireInstallLifecycleLock(name)
    assert.ok(lock)
    lock.close()
    lock.close()
  } finally {
    if (child.exitCode === null) child.kill()
  }
})
