import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, basename, sep } from 'node:path'
import { runInNewContext } from 'node:vm'
import { openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { SeniorityRanksService } from '../dist-electron/electron/seniority-ranks/service.js'
import { registerIpcHandlers } from '../dist-electron/electron/ipc.js'
import { ipcChannels } from '../dist-electron/shared/ipc.js'
import { allowanceInput as allowanceFormInput, draftFor } from '../src/components/seniority-ranks/model.ts'
const basis = { documentType: null, documentNumber: null, documentDate: null }
const allowance = { ...basis, status: 'confirmed', percentage: 0, effectiveOn: '2020-01-01' }
const rank = { ...basis, origin:'oms_assigned', reviewAnchorOn:null, rank:15, assignedOn: '2020-01-01' }
const code = expected => error => error.code === expected
function integrity(db) {
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok')
  assert.deepEqual(db.pragma('foreign_key_check'), [])
}
async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hr-seniority-'))
  const file = join(root, 'test.db')
  let connection = await openStorageSafely(file, migrations.slice(0,12))
  const ledger = connection.database.prepare('SELECT * FROM schema_migrations ORDER BY version').all()
  connection.close()
  connection = await openStorageSafely(file)
  assert.equal(connection.schemaVersion,27)
  assert.deepEqual(connection.database.prepare('SELECT * FROM schema_migrations WHERE version<=12 ORDER BY version').all(),ledger)
  const storage = { getDatabase: () => connection.database }
  const personnel = new PersonnelService(storage, () => false)
  const service = new SeniorityRanksService(storage, () => false)
  const departmentId = personnel.createDepartment({ name: 'Тест' }).id
  const positionId = personnel.createPosition({ name: 'Тест' }).id
  const details = { firstName: 'Тест', lastName: 'Синтетичний', middleName: null, birthDate: null, positionStartedOn: null, positionCategory: null, hireDate: '2026-01-01', employeeType: 'official', departmentId, positionId }
  const employee = personnel.createEmployee(details)
  const other = personnel.createEmployee(details)
  t.after(() => {
    connection.close()
    assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep) && basename(root).startsWith('hr-seniority-'))
    rmSync(root,{recursive:true,force:true,maxRetries:5})
  })
  return { service, personnel, employee, other, details, storage, get db() { return connection.database }, async reopen() { connection.close(); connection = await openStorageSafely(file) } }
}
test('v12→v13, current indicators, integrity, atomic failure, cascade and live connection', async t => {
  const f = await fixture(t), { service:s, personnel:p, employee:e, other, details } = f
  assert.equal(s.getAllowance(e.id),null)
  assert.equal(s.getRank(e.id),null)
  assert.equal(s.saveAllowance(e.id,allowance).percentage,0)
  const first = s.getAllowance(e.id)
  assert.ok(first.confirmedAt)
  await new Promise(resolve => setTimeout(resolve,5))
  assert.notEqual(s.saveAllowance(e.id,allowance).confirmedAt,first.confirmedAt)
  assert.equal(s.saveAllowance(e.id,{...allowance,percentage:40}).percentage,40)
  assert.equal(Object.hasOwn(s.getAllowance(e.id),'reviewOn'),false)
  assert.equal(s.saveAllowance(e.id,{...basis,status:'not_applicable',percentage:null,effectiveOn:null}).status,'not_applicable')
  assert.equal(s.getAllowance(e.id).percentage,null)
  s.clearAllowance(e.id); s.clearAllowance(e.id)
  assert.equal(s.getAllowance(e.id),null)
  s.saveAllowance(other.id,allowance)
  assert.equal(s.saveRank(e.id,rank).origin,'oms_assigned')
  assert.equal(s.saveRank(e.id,{...rank, rank:1,documentDate:'2021-02-01'}).rank,1)
  assert.throws(()=>p.updateEmployee(e.id,{...details,employeeType:'staff'}),code('EMPLOYEE_HAS_CURRENT_RANK'))
  assert.throws(()=>f.db.prepare("UPDATE employees SET employee_type='staff' WHERE id=?").run(e.id))
  s.clearRank(e.id)
  p.updateEmployee(e.id,{...details,employeeType:'staff'})
  assert.throws(()=>s.saveRank(e.id,rank),code('RANK_REQUIRES_OFFICIAL'))
  assert.throws(()=>f.db.prepare('INSERT INTO employee_current_ranks(employee_id,rank,assigned_on,confirmed_at) VALUES (?,?,?,?)').run(e.id,1,'2020-01-01',new Date().toISOString()))
  s.saveAllowance(e.id,allowance)
  p.updateEmployee(e.id,details)
  assert.equal(s.getRank(e.id),null)
  s.saveRank(e.id,rank)
  const overview=s.listOverview()
  assert.equal(overview.find(row=>row.employee.id===e.id).rank.rank,15)
  assert.equal(overview.find(row=>row.employee.id===other.id).allowance.percentage,0)
  const before = s.getAllowance(e.id)
  f.db.exec("CREATE TRIGGER test_abort AFTER UPDATE ON employee_seniority_allowances BEGIN SELECT RAISE(ABORT,'synthetic failure'); END")
  assert.throws(()=>s.saveAllowance(e.id,{...allowance,percentage:40}),code('CONFLICT'))
  assert.deepEqual(s.getAllowance(e.id),before)
  f.db.exec('DROP TRIGGER test_abort')
  assert.deepEqual(s.getAllowance(other.id).percentage,0)
  integrity(f.db)
  await f.reopen()
  assert.equal(s.getRank(e.id).rank,15)
  assert.equal(s.listOverview().find(row=>row.employee.id===e.id).rank.rank,15)
  assert.equal(s.getAllowance(e.id).percentage,0)
  assert.throws(()=>new SeniorityRanksService(f.storage,()=>true).getRank(e.id),code('BUSY'))
  assert.throws(()=>new SeniorityRanksService({getDatabase(){throw Error('private path')}},()=>false).getRank(e.id),code('STORAGE_UNAVAILABLE'))
  for (const method of ['getAllowance','getRank','getRankProjection','clearAllowance','clearRank']) assert.throws(()=>s[method](randomUUID()),code('NOT_FOUND'))
  assert.throws(()=>s.saveRank(randomUUID(),rank),code('NOT_FOUND'))
  assert.throws(()=>s.saveAllowance(randomUUID(),allowance),code('NOT_FOUND'))
  const leave = new LeaveService(f.storage,()=>false)
  leave.saveServiceLeaveStart(e.id,'2020-05-01')
  s.saveAllowance(e.id,allowance); s.saveRank(e.id,rank)
  assert.equal(leave.getServiceLeaveStart(e.id),'2020-05-01')
  for (const table of ['employee_seniority_allowances','employee_current_ranks']) {
    const columns=f.db.pragma(`table_info(${table})`).map(c=>c.name)
    assert.equal(columns.some(c=>c.includes('acquired')||c.includes('leave')),false)
  }
  p.deleteEmployee(e.id)
  for (const table of ['employee_seniority_allowances','employee_current_ranks']) assert.equal(f.db.prepare(`SELECT count(*) AS n FROM ${table} WHERE employee_id=?`).get(e.id).n,0)
  assert.equal(s.getAllowance(other.id).percentage,0)
  assert.equal(f.db.pragma('table_info(employee_seniority_allowances)').some(c=>c.name==='review_on'),false)
  assert.equal(f.db.pragma('table_info(employee_current_ranks)').some(c=>['review_on','effective_on','origin_note'].includes(c.name)),false)
  integrity(f.db)
})
