import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, unlinkSync, existsSync, openSync, closeSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import * as fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import Database from 'better-sqlite3'
import { Storage } from '../dist-electron/electron/storage/index.js'
import { storageErrorCode } from '../dist-electron/electron/storage/errors.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { snapshot } from '../dist-electron/electron/backup/files.js'
import { moveNoReplace, openPreservationHandle } from '../dist-electron/electron/backup/windows-files.js'
import { preserveDamagedSet, beginEmergencyReplacement, recoverInterruptedRestore, restoreFiles } from '../dist-electron/electron/backup/recovery.js'

const code = expected => error => error.code === expected
function fixtureTest(name, run) {
  test(name, async () => {
    const root = mkdtempSync(join(tmpdir(), 'hromadahr-reliability-'))
    const file = join(root, 'data', 'app.db'), copies = join(root, 'backups')
    mkdirSync(copies)
    const storages = [], services = []
    async function start() {
      const storage = new Storage(); storages.push(storage)
      await storage.initializeSafely(() => file)
      const service = new BackupService(storage); services.push(service)
      return { storage, service }
    }
    const first = await start()
    first.storage.getDatabase().exec("CREATE TABLE test_payload(value TEXT); INSERT INTO test_payload VALUES ('restored')")
    const source = await snapshot(first.storage.getDatabase(), copies, 'fixture')
    first.storage.close()
    try { await run({ root, file, source, start, copies }) }
    finally {
      for (const service of services) { service.stop(); service.invalidateSelections() }
      for (const storage of storages) storage.close()
      assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && basename(root).startsWith('hromadahr-reliability-'))
      rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
    }
  })
}
function damagedBytes(file) {
  const bytes = readFileSync(file); bytes[100] = 0xff; writeFileSync(file, bytes); return bytes
}

test('manual and automatic backups work with a long isolated profile staging path', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hhr-long-backup-profile-'))
  let profile = join(root, 'profiles', 'run-profile')
  while (join(profile, 'data', 'staging').length < 130) profile = join(profile, 'profile-segment-1234567890')
  const file = join(profile, 'data', 'hromadahr.db')
  const primary = join(profile, 'backups', 'primary', 'HromadaHR-Backups')
  const reserve = join(profile, 'backups', 'reserve', 'HromadaHR-Backups-Reserve')
  for (const folder of [join(profile, 'data'), primary, reserve]) mkdirSync(folder, { recursive: true })
  const storage = new Storage()
  let service
  try {
    await storage.initializeSafely(() => file)
    assert.equal(storage.getStatus().state, 'ready')
    service = new BackupService(storage)
    await service.chooseFolder(1, async () => primary)
    await service.chooseFolder(2, async () => reserve)
    await service.runManual()
    assert.equal(service.getStatus().lastBackup?.result, 'success')
    await service.runAutomatic()
    assert.equal(service.getStatus().lastBackup?.result, 'success')
    for (const folder of [primary, reserve]) assert.equal(readdirSync(folder).filter(name => name.endsWith('.db')).length, 2)
  } finally {
    service?.stop()
    storage.close()
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && basename(root).startsWith('hhr-long-backup-profile-'))
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  }
})







fixtureTest('valid-header structural corruption can be restored with its exact original bytes retained', async ({ root, file, source, start }) => {
  const original = damagedBytes(file)
  const { storage, service } = await start()
  assert.deepEqual(storage.getStatus(), { state: 'error', code: 'CORRUPT' })
  const selection = await service.chooseRestore(async () => source)
  assert.deepEqual(await service.confirmRestore(selection.token, async () => true), { restored: true })
  assert.equal(storage.getDatabase().prepare('SELECT value FROM test_payload').get().value, 'restored')
  const protection = join(root, 'data', 'protection')
  const raw = readdirSync(protection).find(name => name.startsWith('raw-'))
  assert.deepEqual(readFileSync(join(protection, raw, 'database.db')), original)
})











fixtureTest('failure to preserve the original refuses emergency replacement without changing any original bytes', async ({ root, file, source, start }) => {
  writeFileSync(file, 'damaged original')
  const { storage, service } = await start()
  const selected = await service.chooseRestore(async () => source)
  // Retain the required pre-v3 snapshot within this isolated fixture.
  fs.renameSync(join(root, 'data', 'protection'), join(root, 'data', 'migration-protection'))
  writeFileSync(join(root, 'data', 'protection'), 'unrelated object blocks protective directory')
  await assert.rejects(service.confirmRestore(selected.token, async () => true), code('RESTORE_FAILED'))
  assert.equal(readFileSync(file, 'utf8'), 'damaged original')
  assert.equal(storage.getStatus().code, 'CORRUPT')
  assert.equal(existsSync(file + '.restore-journal'), false)
})





fixtureTest('failed candidate reopen restores damaged original bytes and stays in the recovery state', async ({ file, source, start }) => {
  const original = damagedBytes(file)
  const { storage, service } = await start()
  const selection = await service.chooseRestore(async () => source)
  const reopen = storage.reopen.bind(storage)
  storage.reopen = async recover => {
    if (recover === false) throw new Error('Injected candidate reopen failure')
    return reopen(recover)
  }
  try { await assert.rejects(service.confirmRestore(selection.token, async () => true), code('RESTORE_FAILED')) }
  finally { storage.reopen = reopen }
  assert.deepEqual(readFileSync(file), original)
  assert.equal(storage.getStatus().code, 'CORRUPT')
  await service.retryStorage()
  assert.deepEqual(readFileSync(file), original)
  assert.equal(storage.getStatus().code, 'CORRUPT')
})

fixtureTest('journal rollback handles interruption before, between and after emergency file renames', async ({ root, file, source }) => {
  const expected = { '': Buffer.from('original damaged db'), '-wal': Buffer.from('original wal'), '-shm': Buffer.from('original shm') }
  for (const phase of ['intent', 'one-original-moved', 'installed']) {
    for (const [suffix, bytes] of Object.entries(expected)) writeFileSync(file + suffix, bytes)
    const id = randomUUID(), paths = restoreFiles(file, id)
    const child = spawn(process.execPath, ['--input-type=module', '-e', `
      import { writeFileSync, readFileSync } from 'node:fs';
      import { preserveDamagedSet, beginEmergencyReplacement, restoreFiles } from './dist-electron/electron/backup/recovery.js';
      import { moveNoReplace } from './dist-electron/electron/backup/windows-files.js';
      const [file, source, id, phase] = process.argv.slice(1);
      const paths = restoreFiles(file, id), preservation = preserveDamagedSet(file, id);
      writeFileSync(paths.incoming, readFileSync(source));
      if (phase === 'installed') beginEmergencyReplacement(file, id, preservation.moveOriginals);
      else {
        writeFileSync(paths.journal, JSON.stringify({ id, version: 2, raw: true }));
        if (phase === 'one-original-moved') { preservation.release(); moveNoReplace(file, paths.previous); }
      }
      // Exit without normal cleanup: Windows must release outstanding handles.
      process.exit(73);
    `, file, source, id, phase], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let errors = ''; child.stderr.on('data', chunk => { errors += chunk })
    const [exit] = await once(child, 'exit')
    assert.equal(exit, 73, errors)
    const storage = new Storage()
    try {
      await storage.initializeSafely(() => file)
      assert.equal(storage.getStatus().code, 'CORRUPT', phase)
      for (const [suffix, bytes] of Object.entries(expected)) assert.deepEqual(readFileSync(file + suffix), bytes, phase + suffix)
      assert.equal(existsSync(paths.journal), false)
    } finally { storage.close() }
  }
  assert.ok(readdirSync(join(root, 'data', 'protection')).length >= 3)
})

fixtureTest('corrupted preserved evidence prevents rollback from touching active names', async ({ file, source }) => {
  writeFileSync(file, 'original damaged file')
  const id = randomUUID(), paths = restoreFiles(file, id)
  const preservation = preserveDamagedSet(file, id)
  try {
    writeFileSync(paths.incoming, readFileSync(source))
    beginEmergencyReplacement(file, id, preservation.moveOriginals)
  } finally { preservation.release() }
  const candidate = readFileSync(file)
  writeFileSync(join(preservation.folder, 'database.db'), 'altered evidence')
  assert.throws(() => recoverInterruptedRestore(file), code('RECOVERY_REQUIRED'))
  assert.deepEqual(readFileSync(file), candidate)
  assert.equal(existsSync(paths.journal), true)
})
