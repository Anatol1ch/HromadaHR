import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'
import { STARTUP_MINIMUM_MS, waitForStartupGate } from '../src/lib/startup-timing.ts'
import { createStartup } from '../dist-electron/electron/startup.js'
import { Storage } from '../dist-electron/electron/storage/index.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'

const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

test('successful startup waits only the remaining configured minimum', async () => {
  const waits = []
  const ready = { state: 'ready' }
  const result = await waitForStartupGate(100, STARTUP_MINIMUM_MS, async () => ready, () => 600, async ms => { waits.push(ms) })
  assert.equal(result, ready)
  assert.deepEqual(waits, [STARTUP_MINIMUM_MS - 500])
})

test('slow initialization remains pending, then opens without an extra minimum delay', async () => {
  const initialization = deferred()
  let finished = false
  const result = waitForStartupGate(100, STARTUP_MINIMUM_MS, () => initialization.promise, () => 5100, async () => assert.fail('No extra delay'))
  void result.then(() => { finished = true })
  await Promise.resolve()
  assert.equal(finished, false)
  initialization.resolve('ready')
  assert.equal(await result, 'ready')
})

test('critical storage error or rejected initialization bypasses the minimum', async () => {
  const error = { state: 'error', code: 'CORRUPT' }
  assert.equal(await waitForStartupGate(100, STARTUP_MINIMUM_MS, async () => error, () => 101,
    async () => assert.fail('Error must not wait'), value => value.state === 'error'), error)
  await assert.rejects(waitForStartupGate(0, STARTUP_MINIMUM_MS, async () => { throw new Error('failed') }, () => 1,
    async () => assert.fail('Rejection must not wait')), /failed/)
})
