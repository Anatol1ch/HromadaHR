import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, existsSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Storage, openStorageSafely, storagePath } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { inspectDatabase } from '../dist-electron/electron/storage/validation.js'
import { BackupService, localDay } from '../dist-electron/electron/backup/service.js'
import { plannedBackupFolder, prepareBackupFolders, validateFolders } from '../dist-electron/electron/backup/files.js'
import { backupJournal } from '../dist-electron/shared/backupJournal.js'
import { beginReplacement, restoreFiles } from '../dist-electron/electron/backup/recovery.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'

const hasCode = code => error => error.code === code
function temporaryTest(name, run) {
  test(name, async () => {
    const root = mkdtempSync(join(tmpdir(), 'hromadahr-backup-'))
    const file = join(root, 'data', 'app.db')
    const storage = new Storage()
    const clock = { value: new Date(2026, 10, 2, 12) }
    await storage.initializeSafely(() => file)
    assert.equal(storage.getStatus().state, 'ready')
    const service = new BackupService(storage, () => new Date(clock.value))
    const folders = [join(root, 'first', 'HromadaHR-Backups'), join(root, 'second', 'HromadaHR-Backups')]
    folders.forEach(path => mkdirSync(dirname(path), { recursive: true }))
    const configure = async () => {
      const first = await service.chooseFolder(1, async () => dirname(folders[0]))
      const second = await service.chooseFolder(2, async () => dirname(folders[1]))
      return service.saveConfig([first.token, second.token])
    }
    try { await run({ root, file, storage, service, clock, folders, configure }) }
    finally {
      service.stop(); service.invalidateSelections(); storage.close()
      assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && basename(root).startsWith('hromadahr-backup-'))
      rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    }
  })
}
const copies = (folder, kind) => readdirSync(folder).filter(name => name.includes(`-${kind}-`) && name.endsWith('.db'))

test('journal links only unique published snapshots and retains unlinked files and events', () => {
  const event = (snapshotName, extra = {}) => ({ time: '2026-12-01T10:00:00.000Z', operation: 'manual',
    result: 'success', slot: null, code: null, snapshotId: 'a'.repeat(64), snapshotName, ...extra })
  const copy = (id, snapshotName) => ({ id, snapshotName, time: '2026-12-01T09:00:00.000Z',
    kind: 'manual', slot: 1, available: true, locations: [1, 2] })
  const rows = backupJournal([event('exact'), event(undefined), event('ambiguous'), event('missing'),
    event('exact', { duplicate: true })], [copy('one', 'exact'), copy('two', 'ambiguous'),
    copy('three', 'ambiguous'), copy('orphan', undefined)])
  assert.equal(rows.find(row => row.key === 'event-0').copy.id, 'one')
  for (const index of [1, 2, 3, 4]) assert.equal(rows.find(row => row.key === 'event-' + index).copy, undefined)
  for (const id of ['two', 'three', 'orphan']) assert.ok(rows.some(row => row.key === 'copy-' + id))
  const repeated = backupJournal([event('exact'), event('exact')], [copy('one', 'exact')])
  assert.ok(repeated.filter(row => row.event).every(row => !row.copy))
  assert.ok(repeated.some(row => row.key === 'copy-one'))
})







temporaryTest('online backup includes committed WAL data and publishes only complete verified snapshots', async ({ storage, service, configure, folders, file }) => {
  assert.equal(plannedBackupFolder(dirname(folders[0])), folders[0])
  const first = await service.chooseFolder(1, async () => dirname(folders[0]))
  const second = await service.chooseFolder(2, async () => dirname(folders[1]))
  assert.equal(first.path, folders[0]); assert.equal(second.path, folders[1])
  assert.equal(existsSync(folders[0]), false) // Selection does not create the folder.
  await assert.rejects(service.saveConfig([first.token, first.token]), hasCode('INVALID_SELECTION'))
  assert.throws(() => prepareBackupFolders([folders[0], folders[0]], [true, true], file), hasCode('INVALID_FOLDERS'))
  assert.throws(() => prepareBackupFolders([join(dirname(file), 'HromadaHR-Backups'), folders[1]], [true, true], file), hasCode('INVALID_FOLDERS'))
  assert.throws(() => prepareBackupFolders([dirname(folders[0]), folders[0]], [false, true], file), hasCode('INVALID_FOLDERS'))
  assert.equal(existsSync(folders[0]), false)
  await service.saveConfig([first.token, second.token])
  assert.equal(plannedBackupFolder(folders[0]), folders[0]) // No repeated nesting.
  assert.deepEqual(prepareBackupFolders(folders, [true, true], file).paths, folders) // Reuse.
  assert.throws(() => plannedBackupFolder(file + '.missing'))
  assert.throws(() => plannedBackupFolder(file)) // A file cannot be selected as a folder.
  assert.throws(() => prepareBackupFolders([join(folders[0], 'missing', 'child'), folders[1]], [true, true], file))
  await configure()
  const db = storage.getDatabase()
  db.pragma('wal_autocheckpoint=0')
  db.exec("CREATE TABLE test_payload(id INTEGER PRIMARY KEY, text TEXT); INSERT INTO test_payload VALUES (1,'WAL data')")
  assert.ok(statSync(file + '-wal').size > 0)
  const result = await service.runManual()
  assert.ok(result.targets.every(target => !target.error))
  const journal = backupJournal(service.getHistory().events, (await service.listCopies()).copies)
  assert.ok(journal.some(row => row.event?.operation === 'manual' && row.copy?.locations.length === 2))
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









temporaryTest('rotation retains 14 verified automatic copies, all manual copies, and unrelated files', async ({ service, configure, folders, clock }) => {
  await configure()
  await service.runManual(); await service.runManual()
  writeFileSync(join(folders[0], 'unrelated.db'), 'keep')
  writeFileSync(join(folders[0], `hromadahr-${randomUUID()}-auto-2020-01-01T00-00-00-000Z-${randomUUID()}.db`), 'keep')
  for (let index = 0; index < 17; index++) {
    clock.value = new Date(2026, 10, index + 2, 12)
    await service.runAutomatic()
  }
  assert.equal(copies(folders[1], 'auto').length, 14)
  assert.equal(copies(folders[0], 'auto').length, 15) // Includes the unrelated namespace.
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
