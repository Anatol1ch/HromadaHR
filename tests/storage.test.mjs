import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'
import Database from 'better-sqlite3'
import { openStorage, Storage, storagePath } from '../dist-electron/electron/storage/index.js'
import { applyMigrations, migrations as currentMigrations } from '../dist-electron/electron/storage/migrations.js'

// Baseline v2 fixtures exercise low-level synchronous storage without bypassing critical v3.
const migrations = currentMigrations.slice(0, 2)

function temporaryTest(name, run) {
  test(name, () => {
    const root = mkdtempSync(join(tmpdir(), 'hromadahr-storage-'))
    const handles = []
    const open = (file = join(root, 'data', 'test.db'), manifest = migrations) => {
      const handle = openStorage(file, manifest)
      handles.push(handle)
      return handle
    }
    try { run({ root, open, file: join(root, 'data', 'test.db') }) }
    finally {
      for (const handle of handles.reverse()) handle.close()
      assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && basename(root).startsWith('hromadahr-storage-'))
      rmSync(root, { recursive: true, force: true })
    }
  })
}

const ordered = [migrations[0],
  { version: 2, name: 'test_create', sql: 'CREATE TABLE test_values (id INTEGER PRIMARY KEY, value TEXT NOT NULL) STRICT' },
  { version: 3, name: 'test_insert', sql: "INSERT INTO test_values VALUES (1, 'persisted')" },
]
const code = expected => error => error.code === expected && error.message === expected

temporaryTest('new storage creates only service tables and applies durable PRAGMAs', ({ open }) => {
  const storage = open()
  assert.equal(storage.created, true)
  assert.equal(storage.schemaVersion, 2)
  assert.deepEqual(storage.database.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all(),
    [{ name: 'schema_migrations' }, { name: 'backup_config' }, { name: 'backup_state' }])
  for (const [pragma, value] of [['foreign_keys', 1], ['journal_mode', 'wal'], ['synchronous', 2], ['busy_timeout', 5000]]) {
    assert.equal(storage.database.pragma(pragma, { simple: true }), value)
  }
  assert.equal(storage.database.pragma('integrity_check', { simple: true }), 'ok')
})





temporaryTest('failed migration rolls back DDL, DML, ledger and user_version together', ({ open, file }) => {
  const storage = open(file, ordered)
  const failed = [...ordered, { version: 4, name: 'test_fail', sql:
    "CREATE TABLE test_rollback (id INTEGER); INSERT INTO test_values VALUES (2, 'rollback'); INSERT INTO missing_table VALUES (1)" }]
  assert.throws(() => applyMigrations(storage.database, failed), code('MIGRATION_FAILED'))
  assert.equal(storage.database.inTransaction, false)
  assert.equal(storage.database.prepare("SELECT name FROM sqlite_schema WHERE name='test_rollback'").get(), undefined)
  assert.equal(storage.database.prepare('SELECT COUNT(*) AS count FROM test_values').get().count, 1)
  assert.equal(storage.database.prepare('SELECT MAX(version) AS version FROM schema_migrations').get().version, 3)
  assert.equal(storage.database.pragma('user_version', { simple: true }), 3)
  storage.close()
  assert.equal(open(file, ordered).schemaVersion, 3)
})









temporaryTest('foreign keys are enforced and existing violations prevent startup', ({ open, file }) => {
  const storage = open(file)
  storage.database.exec('CREATE TABLE test_parent(id INTEGER PRIMARY KEY); CREATE TABLE test_child(parent_id INTEGER REFERENCES test_parent(id))')
  assert.throws(() => storage.database.prepare('INSERT INTO test_child VALUES (?)').run(10), { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })
  storage.database.pragma('foreign_keys = OFF')
  storage.database.exec('INSERT INTO test_child VALUES (10)')
  storage.close()
  const before = readFileSync(file)
  assert.throws(() => open(file), code('CORRUPT'))
  assert.deepEqual(readFileSync(file), before)
})





temporaryTest('unknown schemas and edited migration checksums fail closed without table deletion', ({ open, file, root }) => {
  const unknown = join(root, 'unknown.db')
  const external = new Database(unknown)
  try { external.exec('CREATE TABLE test_unknown(id INTEGER)') } finally { external.close() }
  const before = readFileSync(unknown)
  assert.throws(() => open(unknown), code('UNSUPPORTED_SCHEMA'))
  assert.deepEqual(readFileSync(unknown), before)
  open(file).close()
  const edited = [{ ...migrations[0], sql: migrations[0].sql + ';' }]
  assert.throws(() => open(file, edited), code('UNSUPPORTED_SCHEMA'))
})



temporaryTest('critical migrations require a protective-copy implementation and cannot proceed silently', ({ open }) => {
  const storage = open()
  assert.throws(() => applyMigrations(storage.database, [...migrations, {
    version: 3, name: 'test_critical', requiresBackup: true, sql: 'CREATE TABLE test_critical(id INTEGER)',
  }]), code('BACKUP_REQUIRED'))
  assert.equal(storage.database.pragma('user_version', { simple: true }), 2)
  assert.equal(storage.database.prepare("SELECT name FROM sqlite_schema WHERE name='test_critical'").get(), undefined)
})
