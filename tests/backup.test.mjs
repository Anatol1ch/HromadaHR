import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import { mkdtempSync, realpathSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, existsSync, symlinkSync, copyFileSync, appendFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Storage, openStorageSafely, storagePath } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { inspectDatabase } from '../dist-electron/electron/storage/validation.js'
import { BackupService, localDay } from '../dist-electron/electron/backup/service.js'
import { backupName, metadataPath } from '../dist-electron/electron/backup/names.js'
import { plannedBackupFolder, prepareBackupFolder, validateFolders } from '../dist-electron/electron/backup/files.js'
import { backupJournal } from '../dist-electron/shared/backupJournal.js'
import { beginReplacement, restoreFiles } from '../dist-electron/electron/backup/recovery.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'

const hasCode = code => error => error.code === code
function temporaryTest(name, run) {
  test(name, async () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'hromadahr-backup-')))
    const file = join(root, 'data', 'app.db')
    const storage = new Storage()
    const clock = { value: new Date(2026, 10, 2, 12) }
    await storage.initializeSafely(() => file)
    assert.equal(storage.getStatus().state, 'ready')
    const service = new BackupService(storage, () => new Date(clock.value))
    const folders = [join(root, 'first', 'HromadaHR-Backups'), join(root, 'second', 'HromadaHR-Backups-Reserve')]
    folders.forEach(path => mkdirSync(dirname(path), { recursive: true }))
    const configure = async () => {
      await service.chooseFolder(1, async () => dirname(folders[0]))
      return service.chooseFolder(2, async () => dirname(folders[1]))
    }
    try { await run({ root, file, storage, service, clock, folders, configure }) }
    finally {
      service.stop(); service.invalidateSelections(); storage.close()
      assert.ok(resolve(root).startsWith(realpathSync.native(tmpdir()) + sep) && basename(root).startsWith('hromadahr-backup-'))
      rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    }
  })
}
const copies = (folder, kind) => readdirSync(folder).filter(name => (name.includes(`-${kind}-`) || name.endsWith(`_${kind === 'auto' ? 'Auto' : 'Manual'}.db`)) && name.endsWith('.db'))

test('journal links only unique published snapshots and retains unlinked files and events', () => {
  const event = (snapshotName, extra = {}) => ({ time: '2026-12-01T10:00:00.000Z', operation: 'manual',
    result: 'success', slot: null, code: null, snapshotId: 'a'.repeat(64), snapshotName, ...extra })
  const copy = (id, snapshotName) => ({ id, snapshotName, time: '2026-12-01T09:00:00.000Z',
    kind: 'manual', slot: 1, available: true, locations: [1, 2] })
  const events = [event('exact'), event(undefined), event('ambiguous'), event('missing'), event('exact', { duplicate: true })]
  const rows = backupJournal(events, [copy('one', 'exact'), copy('two', 'ambiguous'),
    copy('three', 'ambiguous'), copy('orphan', undefined)])
  assert.equal(rows.find(row => row.event === events[0]).copy.id, 'one')
  for (const index of [1, 2, 3, 4]) assert.equal(rows.find(row => row.event === events[index]).copy, undefined)
  assert.equal(backupJournal([event('new'), ...events], [])[1].key, backupJournal(events, [])[0].key)
  for (const id of ['two', 'three', 'orphan']) assert.ok(rows.some(row => row.key === 'copy-' + id))
  const repeated = backupJournal([event('exact'), event('exact')], [copy('one', 'exact')])
  assert.ok(repeated.filter(row => row.event).every(row => !row.copy))
  assert.ok(repeated.some(row => row.key === 'copy-one'))
})







temporaryTest('online backup includes committed WAL data and publishes only complete verified snapshots', async ({ storage, service, configure, folders, file, clock }) => {
  // Velopack removes its installation root, so backups there cannot be accepted.
  if (process.platform === 'win32') {
    const local = join(dirname(dirname(file)), 'synthetic-local')
    const install = join(local, 'local.hromadahr')
    mkdirSync(install, { recursive: true })
    assert.throws(() => prepareBackupFolder(join(install, 'HromadaHR-Backups'), null,
      join(local, 'HromadaHR', 'data', 'hromadahr.db')), hasCode('INVALID_FOLDERS'))
  }
  assert.equal(plannedBackupFolder(dirname(folders[0])), folders[0])
  assert.equal(await service.chooseFolder(1, async () => null), null)
  assert.equal(service.getStatus().targets[0].path, null)
  const first = await service.chooseFolder(1, async () => dirname(folders[0]))
  assert.equal(first.targets[0].path, folders[0]); assert.equal(first.targets[1].path, null)
  assert.equal(existsSync(folders[0]), true)
  await assert.rejects(service.runManual(), hasCode('NOT_CONFIGURED'))
  await service.runAutomatic()
  await assert.rejects(service.chooseFolder(2, async () => dirname(folders[0])), hasCode('INVALID_FOLDERS'))
  assert.throws(() => prepareBackupFolder(join(dirname(file), 'HromadaHR-Backups'), null, file), hasCode('INVALID_FOLDERS'))
  assert.throws(() => prepareBackupFolder(folders[0], dirname(folders[0]), file), hasCode('INVALID_FOLDERS'))
  const second = await service.chooseFolder(2, async () => dirname(folders[1]))
  assert.equal(second.targets[1].path, folders[1])
  let cancel
  const selecting = service.chooseFolder(1, () => new Promise(resolve => { cancel = resolve }))
  await assert.rejects(service.runManual(), hasCode('BUSY'))
  cancel(null); assert.equal(await selecting, null)
  const blocked = join(dirname(dirname(folders[0])), 'blocked')
  mkdirSync(blocked); writeFileSync(join(blocked, 'HromadaHR-Backups'), 'not a directory')
  await assert.rejects(service.chooseFolder(1, async () => blocked), hasCode('INVALID_FOLDERS'))
  assert.equal(service.getStatus().targets[0].path, folders[0])
  assert.equal(plannedBackupFolder(folders[0]), folders[0]) // No repeated nesting.
  assert.equal(plannedBackupFolder(folders[1], 2), folders[1])
  assert.equal(plannedBackupFolder(folders[0], 2), join(dirname(folders[0]), 'HromadaHR-Backups-Reserve'))
  assert.equal(prepareBackupFolder(folders[0], folders[1], file), folders[0]) // Reuse.
  assert.throws(() => plannedBackupFolder(file + '.missing'))
  assert.throws(() => plannedBackupFolder(file)) // A file cannot be selected as a folder.
  assert.throws(() => prepareBackupFolder(join(folders[0], 'missing', 'child'), folders[1], file))
  await assert.rejects(service.chooseFolder(1, async () => file), hasCode('FOLDER_UNAVAILABLE'))
  const dbBefore = storage.getDatabase()
  dbBefore.exec("CREATE TRIGGER fail_config BEFORE UPDATE ON backup_config BEGIN SELECT RAISE(ABORT, 'test'); END")
  try { await assert.rejects(service.chooseFolder(1, async () => dirname(dirname(folders[1]))), hasCode('CONFIG_SAVE_FAILED')) }
  finally { dbBefore.exec('DROP TRIGGER fail_config') }
  assert.equal(service.getStatus().targets[0].path, folders[0])
  // Both saved locations may be offline while either one is replaced.
  renameSync(folders[0], folders[0] + '-offline'); renameSync(folders[1], folders[1] + '-offline')
  const replacements = [join(dirname(dirname(folders[0])), 'replacement1'), join(dirname(dirname(folders[1])), 'replacement2')]
  replacements.forEach(path => mkdirSync(path))
  try {
    const replaced = await service.chooseFolder(1, async () => replacements[0])
    assert.equal(replaced.targets[0].path, join(replacements[0], 'HromadaHR-Backups'))
    assert.equal(replaced.targets[1].available, false)
    const both = await service.chooseFolder(2, async () => replacements[1])
    assert.ok(both.targets.every(target => target.available))
  } finally {
    renameSync(folders[0] + '-offline', folders[0]); renameSync(folders[1] + '-offline', folders[1])
  }
  await service.chooseFolder(1, async () => folders[0])
  await service.chooseFolder(2, async () => folders[1])
  const db = storage.getDatabase()
  db.pragma('wal_autocheckpoint=0')
  db.exec("CREATE TABLE test_payload(id INTEGER PRIMARY KEY, text TEXT); INSERT INTO test_payload VALUES (1,'WAL data')")
  assert.ok(statSync(file + '-wal').size > 0)
  const result = await service.runManual()
  assert.ok(result.targets.every(target => !target.error))
  const journal = backupJournal(service.getHistory().events, (await service.listCopies()).copies)
  assert.ok(journal.some(row => row.event?.operation === 'manual' && row.copy?.locations.length === 2))
  const firstName = result.targets[0].fileName, metadataFile = metadataPath(folders[0], firstName)
  const firstMetadata = JSON.parse(readFileSync(metadataFile, 'utf8'))
  assert.match(firstName, /^HromadaHR_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_Manual\.db$/)
  assert.equal(firstMetadata.createdAtUtc, clock.value.toISOString())
  assert.equal(firstMetadata.sha256.length, 64)
  assert.deepEqual(JSON.parse(readFileSync(metadataPath(folders[1], firstName), 'utf8')), firstMetadata)
  await service.runManual() // Same local second must select a short collision suffix and retain matching pair names.
  const secondName = service.getStatus().targets[0].fileName
  assert.notEqual(secondName, firstName)
  assert.match(secondName, /^HromadaHR_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_[0-9a-f]{6}_Manual\.db$/)
  assert.equal(service.getStatus().targets[1].fileName, secondName)
  const savedMetadata = readFileSync(metadataFile)
  writeFileSync(metadataFile, JSON.stringify({ ...firstMetadata, sha256: '0'.repeat(64) }))
  assert.deepEqual((await service.listCopies()).copies.find(copy => copy.snapshotName === firstName)?.locations, [2])
  unlinkSync(metadataFile)
  assert.deepEqual((await service.listCopies()).copies.find(copy => copy.snapshotName === firstName)?.locations, [2])
  writeFileSync(metadataFile, savedMetadata)
  await service.runAutomatic()
  const scheduled = service.getStatus(), scheduledName = scheduled.targets[0].fileName
  const dailyState = storage.getDatabase().prepare('SELECT slot,auto_day,attempt_day,attempt_count,retry_after FROM backup_state ORDER BY slot').all()
  const parallelManual = service.runManual(), shutdownA = service.runOnClose(), shutdownB = service.runOnClose()
  assert.equal(shutdownA, shutdownB)
  await parallelManual
  const shutdown = await shutdownA
  assert.ok(shutdown)
  assert.notEqual(shutdown.targets[0].fileName, scheduledName)
  assert.match(shutdown.targets[0].fileName, /_Auto\.db$/)
  assert.equal(shutdown.targets[1].fileName, shutdown.targets[0].fileName)
  assert.deepEqual(storage.getDatabase().prepare('SELECT slot,auto_day,attempt_day,attempt_count,retry_after FROM backup_state ORDER BY slot').all(), dailyState)
  const closeCopyCount = folders.reduce((sum, folder) => sum + copies(folder, 'auto').length, 0)
  assert.equal(await service.runOnClose(), shutdown)
  assert.equal(folders.reduce((sum, folder) => sum + copies(folder, 'auto').length, 0), closeCopyCount)
  for (const folder of folders) {
    assert.equal(readdirSync(folder).some(name => name.includes('partial')), false)
    const copy = join(folder, copies(folder, 'manual')[0])
    assert.equal(inspectDatabase(copy), storage.getStatus().schemaVersion)
    const database = new Database(copy, { readonly: true })
    try {
      assert.equal(database.prepare('SELECT text FROM test_payload').get().text, 'WAL data')
      assert.equal(database.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get().n, storage.getStatus().schemaVersion)
    } finally { database.close() }
  }
  assert.ok(result.targets.every(target => target.autoDay === null))
})









temporaryTest('rotation retains 30 verified automatic copies, all manual copies, and unrelated files', async ({ service, configure, folders, clock }) => {
  await configure()
  await service.runManual(); await service.runManual()
  const manual = copies(folders[0], 'manual')[0]
  const protectedName = manual.replace('_Manual.db', '_Protect.db')
  copyFileSync(join(folders[0], manual), join(folders[0], protectedName))
  const damaged = manual.replace('_Manual.db', '_Auto.db')
  copyFileSync(join(folders[0], manual), join(folders[0], damaged))
  appendFileSync(join(folders[0], damaged), 'corrupt')
  writeFileSync(join(folders[0], 'unrelated.db'), 'keep')
  writeFileSync(join(folders[0], `hromadahr-${randomUUID()}-auto-2020-01-01T00-00-00-000Z-${randomUUID()}.db`), 'keep')
  let oldest
  for (let index = 0; index < 33; index++) {
    clock.value = new Date(2026, 10, index + 2, 12)
    await service.runAutomatic()
    if (index === 0) oldest = copies(folders[1], 'auto')[0]
  }
  assert.equal(copies(folders[1], 'auto').length, 30)
  assert.equal(existsSync(join(folders[1], oldest)), false)
  assert.equal(copies(folders[0], 'auto').length, 32) // Unrelated namespace and damaged snapshot.
  assert.ok(existsSync(join(folders[0], protectedName))); assert.ok(existsSync(join(folders[0], damaged)))
  for (const folder of folders) assert.equal(copies(folder, 'manual').length, 2)
  assert.equal(readFileSync(join(folders[0], 'unrelated.db'), 'utf8'), 'keep')
})



temporaryTest('restore uses immutable staged source, explicit confirmation and a one-use expiring token', async ({ storage, service, configure, folders, clock }) => {
  await configure()
  storage.getDatabase().exec("CREATE TABLE test_data(value TEXT); INSERT INTO test_data VALUES ('before')")
  await service.runManual()
  const source = join(folders[0], copies(folders[0], 'manual')[0])
  const selected = await service.chooseRestore(async () => source)
  writeFileSync(source, 'external source changed after selection')
  storage.getDatabase().exec("UPDATE test_data SET value='after'")
  await assert.rejects(service.confirmRestore(randomUUID(), async () => true), hasCode('INVALID_SELECTION'))
  const retrySource = join(folders[1], copies(folders[1], 'manual')[0])
  const cancel = await service.chooseRestore(async () => retrySource)
  assert.deepEqual(await service.confirmRestore(cancel.token, async () => false), { restored: false })
  assert.equal(storage.getDatabase().prepare('SELECT value FROM test_data').get().value, 'after')
  const expired = await service.chooseRestore(async () => retrySource)
  clock.value = new Date(clock.value.getTime() + 6 * 60 * 1000)
  await assert.rejects(service.confirmRestore(expired.token, async () => true), hasCode('INVALID_SELECTION'))
  const ready = await service.chooseRestore(async () => retrySource)
  // Editing the external source cannot alter the already validated staged file.
  writeFileSync(retrySource, 'changed outside the app')
  assert.deepEqual(await service.confirmRestore(ready.token, async () => true), { restored: true })
  assert.equal(storage.getDatabase().prepare('SELECT value FROM test_data').get().value, 'before')
  await assert.rejects(service.confirmRestore(ready.token, async () => true), hasCode('INVALID_SELECTION'))
  assert.ok(selected.token)
})



temporaryTest('failed replacement reopen rolls back the actual SQLite files and retains protection', async ({ storage, service, configure, folders, file }) => {
  await configure()
  storage.getDatabase().exec("CREATE TABLE test_value(v); INSERT INTO test_value VALUES ('backup')")
  await service.runManual()
  storage.getDatabase().exec("UPDATE test_value SET v='original'")
  const selected = await service.chooseRestore(async () => join(folders[0], copies(folders[0], 'manual')[0]))
  const originalReopen = storage.reopen.bind(storage)
  storage.reopen = async recover => {
    if (recover === false) throw new Error('Injected failure after physical replacement, before reopening')
    return originalReopen(recover)
  }
  try { await assert.rejects(service.confirmRestore(selected.token, async () => true), hasCode('RESTORE_FAILED')) }
  finally { storage.reopen = originalReopen }
  assert.equal(storage.getDatabase().prepare('SELECT v FROM test_value').get().v, 'original')
  assert.equal(service.getStatus().lastRestore, 'rolled-back')
  assert.equal(existsSync(file + '.restore-journal'), false)
  assert.equal(copies(join(file, '..', 'protection'), 'restore').length, 1)
})

temporaryTest('interrupted restore journal recovers the original on next initialization', async ({ storage, service, configure, folders, file }) => {
  await configure()
  storage.getDatabase().exec("CREATE TABLE test_value(v); INSERT INTO test_value VALUES ('snapshot')")
  await service.runManual()
  storage.getDatabase().exec("UPDATE test_value SET v='original'")
  storage.getDatabase().pragma('wal_checkpoint(TRUNCATE)')
  storage.close()
  const id = randomUUID(), paths = restoreFiles(file, id)
  // Closed, verified snapshot only, never the active WAL database.
  const source = readFileSync(join(folders[0], copies(folders[0], 'manual')[0]))
  writeFileSync(paths.incoming, source)
  beginReplacement(file, id)
  await storage.reopen()
  assert.equal(storage.getDatabase().prepare('SELECT v FROM test_value').get().v, 'original')
})





temporaryTest('critical startup migration creates a verified pre-migration snapshot once and retains it on SQL failure', async ({ root }) => {
  const legacyFile = join(root, 'critical', 'legacy.db')
  const legacy = await openStorageSafely(legacyFile, [migrations[0]])
  legacy.database.exec("CREATE TABLE test_legacy(v); INSERT INTO test_legacy VALUES ('preserved')")
  legacy.close()
  const nextVersion = migrations.length + 1
  const critical = [...migrations, { version: nextVersion, name: 'test_critical', requiresBackup: true, sql: 'CREATE TABLE test_new(id INTEGER)' }]
  const upgraded = await openStorageSafely(legacyFile, critical); upgraded.close()
  const protection = join(root, 'critical', 'protection')
  const snapshots = critical.slice(1).filter(migration => migration.requiresBackup).length
  assert.equal(readdirSync(protection).length, snapshots)
  const copy = join(protection, readdirSync(protection).find(name => name.includes(`protect-migration-v${nextVersion}-`)))
  assert.equal(inspectDatabase(copy), nextVersion - 1)
  const reopened = await openStorageSafely(legacyFile, critical); reopened.close()
  assert.equal(readdirSync(protection).length, snapshots)
  const failed = [...critical, { version: nextVersion + 1, name: 'test_fail', requiresBackup: true, sql: 'CREATE TABLE test_fail(id); INVALID SQL' }]
  await assert.rejects(openStorageSafely(legacyFile, failed), hasCode('MIGRATION_FAILED'))
  assert.equal(readdirSync(protection).length, snapshots + 1)
  const healthy = await openStorageSafely(legacyFile, critical)
  try { assert.equal(healthy.schemaVersion, nextVersion) } finally { healthy.close() }
})
