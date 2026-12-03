import { seedDirectories, seedEmployee } from './fixtures/personnel-directory.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'
import { LeaveService, LeaveError } from '../dist-electron/electron/leave/service.js'
import { proposedPeriods } from '../dist-electron/electron/leave/periods.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { Storage, openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { inspectDatabase } from '../dist-electron/electron/storage/validation.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { leavePeriodAttentionForEmployee } from '../dist-electron/shared/leave-attention.js'

const code = value => error => error.code === value
const annual = (start, end, days, basis = start < '2027-01-01' ? 'initial_balance' : 'confirmed_entitlement') => ({
  leaveType: 'annual_main', periodStart: start, periodEnd: end, accountingBasis: basis,
  confirmedDays: days, referenceEntitlementDays: null,
})
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hromadahr-leave-'))
  const handles = []
  t.after(() => {
    for (const handle of handles.reverse()) handle.close()
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && basename(root).startsWith('hromadahr-leave-'))
    rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  })
  const file = join(root, 'data', 'hromadahr.db')
  return { root, file, handles, async open(manifest = migrations) {
    const handle = await openStorageSafely(file, manifest)
    handles.push(handle)
    return handle
  } }
}
async function employee(connection, hireDate = '2023-06-15') {
  const personnel = new PersonnelService({ getDatabase: () => connection.database }, () => false)
  const { department, position } = seedDirectories(connection, personnel, 'Відділ', 'Посада')
  const data = { lastName: 'Тестовий', firstName: 'Працівник', middleName: null, birthDate: null,
    employeeType: 'official', positionStartedOn:null,positionCategory:null, hireDate, positionId: position.id, departmentId: department.id }
  return { personnel, department, position, employee: seedEmployee(connection, personnel, data), data }
}

test('working-year periods use clamped calendar-year arithmetic and retain the 2027-crossing period', () => {
  assert.deepEqual(proposedPeriods('annual_main', '2023-06-15', '2027-06-15').map(({ periodStart, periodEnd, accountingBasis }) => [periodStart, periodEnd, accountingBasis]), [
    ['2023-06-15', '2024-06-14', 'initial_balance'], ['2024-06-15', '2025-06-14', 'initial_balance'],
    ['2025-06-15', '2026-06-14', 'initial_balance'], ['2026-06-15', '2027-06-14', 'initial_balance'],
    ['2027-06-15', '2028-06-14', 'confirmed_entitlement'], ['2028-06-15', '2029-06-14', 'confirmed_entitlement'],
  ])
  assert.deepEqual(proposedPeriods('annual_main', '2024-02-29', '2026-03-01').map(({ periodStart, periodEnd }) => [periodStart, periodEnd]), [
    ['2024-02-29', '2025-02-27'], ['2025-02-28', '2026-02-27'], ['2026-02-28', '2027-02-27'], ['2027-02-28', '2028-02-27'],
  ])
  assert.deepEqual(proposedPeriods('children_social_additional', '2026-08-12', '2028-01-01').map(({ periodStart, periodEnd, accountingBasis }) => [periodStart, periodEnd, accountingBasis]), [
    ['2026-01-01', '2026-12-31', 'initial_balance'], ['2027-01-01', '2027-12-31', 'confirmed_entitlement'],
    ['2028-01-01', '2028-12-31', 'confirmed_entitlement'],
  ])
  assert.deepEqual(proposedPeriods('oms_service_additional', '2025-01-03', '2027-01-01').map(p=>[p.periodStart,p.periodEnd]), [
    ['2025-01-03','2026-01-02'], ['2026-01-03','2027-01-02'], ['2027-01-03','2028-01-02'],
  ])
})

test('initial balance completeness is explicit and invalidated transactionally by initial-balance changes', async t => {
  const f=fixture(t),storage=await f.open(),{employee:person}=await employee(storage)
  const leave=new LeaveService({getDatabase:()=>storage.database},()=>false)
  assert.equal(storage.schemaVersion,27)
  assert.deepEqual(leave.listInitialBalanceReviews(person.id),[])
  assert.equal(storage.database.prepare('SELECT count(*) n FROM leave_period_balances').get().n,0)
  leave.savePeriods(person.id,[annual('2024-06-15','2025-06-14',5),annual('2025-06-15','2026-06-14',10)])
  assert.ok(leave.getPeriodAttention('2026-06-14').items.some(item=>item.employeeId===person.id&&item.leaveType==='annual_main'&&item.reviewReason==='initial_balance'))
  leave.confirmInitialBalanceComplete(person.id,'annual_main')
  assert.equal(leave.listInitialBalanceReviews(person.id)[0].asOfDate,'2027-01-01')
  assert.ok(!leave.getPeriodAttention('2026-06-14').items.some(item=>item.employeeId===person.id&&item.leaveType==='annual_main'&&item.reviewReason==='initial_balance'))
  leave.savePeriods(person.id,[annual('2024-06-15','2025-06-14',6)])
  assert.deepEqual(leave.listInitialBalanceReviews(person.id),[])
  leave.confirmInitialBalanceComplete(person.id,'annual_main')
  leave.deletePeriod(leave.listPeriods(person.id).find(period=>period.periodStart==='2024-06-15').id)
  assert.deepEqual(leave.listInitialBalanceReviews(person.id),[])
  assert.throws(()=>leave.confirmInitialBalanceComplete(person.id,'study_leave'),code('INVALID_ARGUMENTS'))
  assert.deepEqual(storage.database.pragma('foreign_key_check'),[])
})

test('child leave without current right does not generate an initial-balance review task',async t=>{
  const f=fixture(t),storage=await f.open(),{employee:person}=await employee(storage,'2020-01-01')
  const leave=new LeaveService({getDatabase:()=>storage.database},()=>false,()=> '2026-06-01')
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:'no_right'}])
  const items=leave.getPeriodAttention('2026-06-01').items.filter(item=>item.employeeId===person.id&&item.leaveType==='children_social_additional')
  assert.deepEqual(items,[])
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:null}])
  const unknown=leave.getPeriodAttention('2026-06-01').items.filter(item=>item.employeeId===person.id&&item.leaveType==='children_social_additional')
  assert.deepEqual(unknown,[])
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:'has_right'}])
  const right=leave.getPeriodAttention('2026-06-01').items.filter(item=>item.employeeId===person.id&&item.leaveType==='children_social_additional')
  assert.equal(right.length,1);assert.equal(right[0].reviewReason,'initial_balance')
})

test('v10 restore preserves old periods and the v11 service date survives reopen and restore', async t => {
  const f = fixture(t)
  const old = await f.open(migrations.slice(0, 10))
  const { employee: person } = await employee(old)
  const oldLeave = new LeaveService({ getDatabase: () => old.database }, () => false)
  const manual = { ...annual('2025-04-01','2025-06-30',8), leaveType: 'oms_service_additional' }
  const child = { ...annual('2025-01-01','2025-12-31',10), leaveType: 'children_social_additional' }
  oldLeave.savePeriods(person.id, [manual, child])
  old.database.prepare("INSERT INTO employee_leave_rights(employee_id,leave_type,status,checked_at) VALUES (?,?,'no_right',?)")
    .run(person.id,'children_social_additional',new Date().toISOString())
  const original = oldLeave.listPeriods(person.id)
  old.close()
  const oldBytes = readFileSync(f.file)
  const storage = new Storage(), backup = new BackupService(storage)
  f.handles.push({ close: () => { backup.stop(); backup.invalidateSelections(); storage.close() } })
  const active = join(f.root, 'active', 'app.db')
  await storage.initializeSafely(() => active)
  const selected = await backup.chooseRestore(async () => f.file)
  assert.equal(selected.schemaVersion, 10)
  await backup.confirmRestore(selected.token, async () => true)
  assert.deepEqual(readFileSync(f.file), oldBytes)
  let leave = new LeaveService(storage, () => backup.isBusy())
  assert.deepEqual(leave.listPeriods(person.id), original)
  assert.equal(leave.getServiceLeaveStart(person.id), null)
  assert.deepEqual(leave.proposePeriods(person.id,'2027-01-01','oms_service_additional'), [])
  assert.throws(() => leave.saveServiceLeaveStart(person.id,'2025-02-29'), code('INVALID_ARGUMENTS'))
  leave.saveServiceLeaveStart(person.id, '2025-01-03')
  assert.deepEqual(leave.listPeriods(person.id), original)
  assert.deepEqual(leave.proposePeriods(person.id,'2027-01-01','oms_service_additional'), [])
  storage.close()
  const reopened = await openStorageSafely(active)
  f.handles.push(reopened)
  leave = new LeaveService({ getDatabase: () => reopened.database }, () => false)
  assert.equal(leave.getServiceLeaveStart(person.id), '2025-01-03')
  assert.deepEqual(leave.listPeriods(person.id), original)
  assert.equal(leave.listRights(person.id)[0].status,'no_right')
  const snapshot = join(f.root, 'dated.db')
  await reopened.database.backup(snapshot)
  const second = new Storage(), secondBackup = new BackupService(second)
  f.handles.push({ close: () => { secondBackup.stop(); secondBackup.invalidateSelections(); second.close() } })
  await second.initializeSafely(() => join(f.root, 'second', 'app.db'))
  const dated = await secondBackup.chooseRestore(async () => snapshot)
  assert.equal(dated.schemaVersion, 27)
  await secondBackup.confirmRestore(dated.token, async () => true)
  const restored = new LeaveService(second, () => secondBackup.isBusy())
  assert.equal(restored.getServiceLeaveStart(person.id), '2025-01-03')
  assert.deepEqual(restored.listPeriods(person.id), original)
  assert.deepEqual(second.getDatabase().pragma('foreign_key_check'), [])
})

test('v5 to v12 migration keeps live personnel and directories and protects the source image', async t => {
  const f = fixture(t)
  const old = await f.open(migrations.slice(0, 5))
  const created = await employee(old)
  old.close()
  const current = await f.open()
  const db = current.database
  assert.equal(current.schemaVersion, 27)
  assert.equal(db.prepare('SELECT id FROM employees').get().id, created.employee.id)
  assert.equal(db.prepare('SELECT id FROM departments').get().id, created.department.id)
  assert.equal(db.prepare('SELECT id FROM positions').get().id, created.position.id)
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name='leave_period_balances'").get().n, 1)
  assert.deepEqual(db.pragma('foreign_key_check'), [])
  const protection = join(f.root, 'data', 'protection')
  const image = join(protection, readdirSync(protection).find(name => name.includes('protect-migration-v6-')))
  assert.equal(inspectDatabase(image), 5)
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok')
})

test('v6 migration failure before snapshot leaves the v5 database untouched', async t => {
  const f = fixture(t)
  const old = await f.open(migrations.slice(0, 5))
  const created = await employee(old)
  old.close()
  const protection = join(f.root, 'data', 'protection')
  renameSync(protection, protection + '-saved')
  writeFileSync(protection, 'block snapshot directory')
  await assert.rejects(f.open())
  const check = new Database(f.file, { readonly: true })
  try {
    assert.equal(check.pragma('user_version', { simple: true }), 5)
    assert.equal(check.prepare('SELECT id FROM employees').get().id, created.employee.id)
    assert.equal(check.prepare("SELECT 1 FROM sqlite_schema WHERE name='leave_period_balances'").get(), undefined)
    assert.deepEqual(check.pragma('foreign_key_check'), [])
  } finally { check.close() }
})

test('restoring a supported v5 copy migrates the active database and leaves the source copy intact', async t => {
  const f = fixture(t)
  const sourceFile = join(f.root, 'source', 'v5.db')
  const source = await openStorageSafely(sourceFile, migrations.slice(0, 5))
  const created = await employee(source)
  source.close()
  const sourceBytes = readFileSync(sourceFile)
  const storage = new Storage()
  const backups = new BackupService(storage)
  await storage.initializeSafely(() => join(f.root, 'active', 'hromadahr.db'))
  f.handles.push({ close: () => { backups.stop(); backups.invalidateSelections(); storage.close() } })
  assert.equal(storage.getStatus().schemaVersion, 27)
  const selected = await backups.chooseRestore(async () => sourceFile)
  assert.equal(selected.schemaVersion, 5)
  assert.deepEqual(await backups.confirmRestore(selected.token, async () => true), { restored: true })
  assert.equal(storage.getStatus().schemaVersion, 27)
  assert.equal(new PersonnelService(storage, () => backups.isBusy()).getEmployee(created.employee.id).id, created.employee.id)
  assert.deepEqual(readFileSync(sourceFile), sourceBytes)
})

test('confirmed zero differs from missing; bulk save is atomic and idempotent', async t => {
  const f = fixture(t), connection = await f.open(), { employee: person } = await employee(connection)
  const service = new LeaveService({ getDatabase: () => connection.database }, () => false)
  assert.deepEqual(service.listPeriods(person.id), [])
  const initial = [annual('2023-06-15', '2024-06-14', 0), annual('2024-06-15', '2025-06-14', 7),
    annual('2025-06-15', '2026-06-14', 10), annual('2026-06-15', '2027-06-14', 18)]
  const saved = service.savePeriods(person.id, initial)
  assert.equal(saved.length, 4)
  assert.equal(saved[0].status, 'confirmed')
  assert.equal(saved[0].confirmedDays, 0)
  assert.equal(service.savePeriods(person.id, initial).length, 4)
  assert.equal(connection.database.prepare('SELECT count(*) n FROM leave_period_balances').get().n, 4)
  assert.equal(connection.database.prepare('SELECT sum(confirmed_days) n FROM leave_period_balances').get().n, 35)
  const future = service.savePeriods(person.id, [annual('2027-06-15', '2028-06-14', 0, 'confirmed_entitlement')])[0]
  assert.equal(future.accountingBasis, 'confirmed_entitlement')
  assert.equal(future.confirmedDays, 0)
  assert.throws(() => service.savePeriods(person.id, [initial[0], initial[0]]), code('INVALID_ARGUMENTS'))
  assert.throws(() => service.savePeriods(person.id, [annual('2027-06-15', '2028-06-14', 1),
    annual('2028-06-15', '2029-06-14', 1, 'initial_balance')]), code('INVALID_ARGUMENTS'))
  assert.equal(service.listPeriods(person.id).length, 5)
  assert.throws(() => service.savePeriods(person.id, [annual('2027-06-15', '2028-06-14', 1),
    annual('2027-01-01', '2027-12-31', 3, 'confirmed_entitlement')]), code('INVALID_ARGUMENTS'))
  assert.equal(service.listPeriods(person.id).length, 5)
})

test('manual service periods, overlap guards and period correction/removal are controlled', async t => {
  const f = fixture(t), connection = await f.open(), { employee: person } = await employee(connection)
  const service = new LeaveService({ getDatabase: () => connection.database }, () => false)
  const oms = { leaveType: 'oms_service_additional', periodStart: '2020-04-01', periodEnd: '2021-03-31',
    accountingBasis: 'initial_balance', confirmedDays: 4, referenceEntitlementDays: 10 }
  const saved = service.savePeriods(person.id, [oms])[0]
  assert.equal(saved.referenceEntitlementDays, 10)
  assert.throws(() => service.savePeriods(person.id, [{ ...oms, periodStart: '2021-03-01', periodEnd: '2022-02-28' }]), code('CONFLICT'))
  assert.equal(service.listPeriods(person.id).length, 1)
  const updated = service.savePeriods(person.id, [{ ...oms, confirmedDays: 6 }])[0]
  assert.equal(updated.id, saved.id)
  assert.equal(updated.confirmedDays, 6)
  service.deletePeriod(saved.id)
  assert.deepEqual(service.listPeriods(person.id), [])
  assert.throws(() => service.deletePeriod(saved.id), code('NOT_FOUND'))
  assert.throws(() => service.savePeriods(person.id, [{ ...oms, periodStart: '2020-02-30' }]), code('INVALID_ARGUMENTS'))
})

test('SQLite constraints independently reject malformed, negative and overlapping periods', async t => {
  const f = fixture(t), connection = await f.open(), { employee: person } = await employee(connection)
  const db = connection.database
  const insert = db.prepare(`INSERT INTO leave_period_balances (id, employee_id, leave_type, period_start, period_end,
    accounting_basis, confirmed_days, reference_entitlement_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
  const row = (start, end, days = 1) => [randomUUID(), person.id, 'annual_main', start, end, 'initial_balance', days, null]
  insert.run(...row('2023-06-15', '2024-06-14'))
  assert.throws(() => insert.run(...row('2024-06-01', '2025-05-31')), /leave period overlap/)
  assert.throws(() => insert.run(...row('2024-06-15', '2025-06-14', -1)), /CHECK constraint/)
  assert.throws(() => insert.run(...row('2025-06-15', '2026-06-14').map((value, index) => index === 3 ? '2025-02-30' : value)), /CHECK constraint/)
  assert.throws(() => insert.run(...row('2025-06-15', '2024-12-31')), /CHECK constraint/)
  const confirmedWithReference = row('2027-01-01', '2027-12-31')
  confirmedWithReference[5] = 'confirmed_entitlement'
  confirmedWithReference[7] = 30
  assert.throws(() => insert.run(...confirmedWithReference), /CHECK constraint/)
  assert.equal(db.prepare('SELECT count(*) n FROM leave_period_balances').get().n, 1)
})

test('hire date changes are blocked only when periods exist; other edits and employee cascade work', async t => {
  const f = fixture(t), connection = await f.open(), { personnel, employee: person, data } = await employee(connection)
  const leave = new LeaveService({ getDatabase: () => connection.database }, () => false)
  leave.savePeriods(person.id, [annual('2023-06-15', '2024-06-14', 2)])
  assert.throws(() => personnel.updateEmployee(person.id, { ...data, positionStartedOn: null, positionCategory: null, hireDate: '2023-06-16' }), code('HIRE_DATE_HAS_LEAVE_PERIODS'))
  const changed = personnel.updateEmployee(person.id, { ...data, firstName: 'Інше ім’я' })
  assert.equal(changed.firstName, 'Інше ім’я')
  connection.database.exec(`CREATE TRIGGER test_block_employee_delete BEFORE DELETE ON employees
    WHEN OLD.id='${person.id}' BEGIN SELECT RAISE(ABORT, 'test failure'); END`)
  assert.throws(() => personnel.deleteEmployee(person.id), code('CONFLICT'))
  assert.equal(connection.database.prepare('SELECT id FROM employees WHERE id=?').get(person.id).id, person.id)
  assert.equal(leave.listPeriods(person.id).length, 1)
  connection.database.exec('DROP TRIGGER test_block_employee_delete')
  personnel.deleteEmployee(person.id)
  assert.equal(connection.database.prepare('SELECT count(*) n FROM leave_period_balances').get().n, 0)
  assert.equal(connection.database.prepare('SELECT count(*) n FROM departments').get().n, 1)
  assert.equal(connection.database.prepare('SELECT count(*) n FROM positions').get().n, 1)
})

test('service respects current storage connection and backup busy guard', async t => {
  const f = fixture(t), connection = await f.open(), { employee: person } = await employee(connection)
  let busy = true
  const service = new LeaveService({ getDatabase: () => connection.database }, () => busy)
  assert.throws(() => service.listPeriods(person.id), error => error instanceof LeaveError && error.code === 'BUSY')
  busy = false
  assert.deepEqual(service.listPeriods(person.id), [])
  assert.throws(() => service.proposePeriods(person.id, '9999-12-31', 'annual_main'), code('INVALID_ARGUMENTS'))
})


test('exactly one next annual proposal is canonical and only confirmed days can be spent',async t=>{
  const f=fixture(t),connection=await f.open()
  const {employee:person}=await employee(connection)
  const leave=new LeaveService({getDatabase:()=>connection.database},()=>false)
  const proposals=leave.proposePeriods(person.id,'2027-01-01','annual_main')
  const future=proposals.at(-1)
  assert.equal(future.periodStart,'2027-06-15')
  assert.equal(future.suggestedDays,30)
  assert.equal(proposals.filter(p=>p.periodStart>'2027-01-01').length,1)
  assert.equal(Object.hasOwn(future,'confirmedDays'),false)
  assert.deepEqual(leave.listPeriods(person.id),[])
  leave.savePeriods(person.id,[annual(future.periodStart,future.periodEnd,20)])
  const period=leave.getBalances(person.id)[0]
  const input={requestId:randomUUID(),employeeId:person.id,leaveType:'annual_main',startDate:'2027-04-01',endDate:'2027-04-02',usedDays:2,orderNumber:null,orderDate:null,durationExplanation:null,allocations:[{periodId:period.id,days:2}]}
  const record=leave.registerLeave(input)
  assert.equal(record.allocationWarning,false)
  assert.equal(leave.getBalances(person.id)[0].availableDays,18)
  leave.cancelLeave(record.id,record.revision,'Тест')
  assert.equal(leave.getBalances(person.id)[0].availableDays,20)
})

test('annual suggestions apply only to new electronic accounting periods, not initial balances',async t=>{
  const f=fixture(t),connection=await f.open()
  const {employee:person}=await employee(connection,'2026-06-15')
  const leave=new LeaveService({getDatabase:()=>connection.database},()=>false)
  const proposals=leave.proposePeriods(person.id,'2027-01-01','annual_main')
  const initial=proposals.find(p=>p.periodStart==='2026-06-15')
  const next=proposals.find(p=>p.periodStart==='2027-06-15')
  assert.equal(initial.accountingBasis,'initial_balance')
  assert.equal(Object.hasOwn(initial,'suggestedDays'),false)
  assert.equal(next.accountingBasis,'confirmed_entitlement')
  assert.equal(next.suggestedDays,30)
  assert.deepEqual(leave.listPeriods(person.id),[])
  leave.savePeriods(person.id,[annual(next.periodStart,next.periodEnd,23)])
  const reopened=leave.proposePeriods(person.id,'2027-01-01','annual_main')
  assert.equal(reopened.find(p=>p.periodStart===next.periodStart).suggestedDays,30)
  assert.equal(leave.listPeriods(person.id)[0].confirmedDays,23)
})

test('period attention includes only current actionable entitlements and distinct OMS data review',()=>{
  const annualFacts={employeeId:'employee',hireDate:'2027-01-01',employeeType:'staff',serviceLeaveStart:null,
    rights:[{leaveType:'children_social_additional',status:'no_right'}],periods:[],serviceProjection:null}
  const current=leavePeriodAttentionForEmployee(annualFacts,'2027-02-01')
  assert.equal(current.length,1);assert.equal(current[0].kind,'needs_confirmation');assert.equal(current[0].suggestedDays,30)
  assert.deepEqual(leavePeriodAttentionForEmployee({...annualFacts,hireDate:'2027-06-01'},'2027-02-01'),[])
  assert.deepEqual(leavePeriodAttentionForEmployee({...annualFacts,rights:[{leaveType:'annual_main',status:'no_right'},{leaveType:'children_social_additional',status:'no_right'}]},'2027-02-01'),[])
  const initialBalance=leavePeriodAttentionForEmployee({...annualFacts,hireDate:'2026-01-01'},'2026-03-01')
  assert.equal(initialBalance[0].kind,'review_data');assert.equal(initialBalance[0].reviewReason,'initial_balance');assert.equal(initialBalance[0].suggestedDays,null)
  const saved={employeeId:'employee',leaveType:'annual_main',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',confirmedDays:30,referenceEntitlementDays:null,status:'confirmed'}
  assert.deepEqual(leavePeriodAttentionForEmployee({...annualFacts,periods:[saved]},'2027-02-01'),[])

  const oms={...annualFacts,hireDate:'2017-02-01',employeeType:'official',serviceLeaveStart:'2017-02-01',
    rights:[{leaveType:'annual_main',status:'no_right'},{leaveType:'oms_service_additional',status:'has_right'},
      {leaveType:'children_social_additional',status:'no_right'}],serviceProjection:{status:'calculated',calculation:{status:'calculated'},recommendedDays:9,
        rightDecision:{status:'has_right',source:'manual',reason:null}}}
  const serviceTask=leavePeriodAttentionForEmployee(oms,'2027-02-01')
  assert.equal(serviceTask.length,1);assert.equal(serviceTask[0].leaveType,'oms_service_additional');assert.equal(serviceTask[0].suggestedDays,9)
  assert.deepEqual(leavePeriodAttentionForEmployee({...oms,serviceLeaveStart:null,serviceProjection:null},'2027-02-01'),[],
    'a legacy manual right without service projection or an explicit accounting start must not generate an automatic task')
  const derivedPeriod=leavePeriodAttentionForEmployee({...oms,serviceLeaveStart:null,
    serviceProjection:{...oms.serviceProjection,acquiredOn:'2017-02-01'},servicePeriodDaysAt:()=>7},'2027-02-01')
  assert.equal(derivedPeriod.length,1);assert.equal(derivedPeriod[0].suggestedDays,7)
  const snapshotRightWithoutDate=leavePeriodAttentionForEmployee({...oms,serviceLeaveStart:null,
    serviceProjection:{...oms.serviceProjection,acquiredOn:null}},'2027-02-01')
  assert.equal(snapshotRightWithoutDate.length,1)
  assert.deepEqual([snapshotRightWithoutDate[0].periodStart,snapshotRightWithoutDate[0].kind],['2027-02-01','needs_confirmation'])
  const unknown=leavePeriodAttentionForEmployee({...oms,rights:[{leaveType:'annual_main',status:'no_right'},{leaveType:'children_social_additional',status:'no_right'}],
    serviceProjection:{...oms.serviceProjection,rightDecision:{status:'requires_review',source:'requires_review',reason:'service_data'}}},'2027-02-01')
  assert.equal(unknown[0].kind,'review_data');assert.equal(unknown[0].reviewReason,'service_data');assert.equal(unknown[0].suggestedDays,null)
  const insufficient=leavePeriodAttentionForEmployee({...oms,serviceProjection:{status:'missing_service_data',calculation:{status:'missing_service_data'},recommendedDays:null,
    rightDecision:{status:'requires_review',source:'requires_review',reason:'service_data'}}},'2027-02-01')
  assert.equal(insufficient[0].kind,'review_data');assert.equal(insufficient[0].reviewReason,'service_data');assert.equal(insufficient[0].suggestedDays,null)
  const conflict=leavePeriodAttentionForEmployee({...oms,rights:[{leaveType:'annual_main',status:'no_right'},{leaveType:'oms_service_additional',status:'no_right'},
    {leaveType:'children_social_additional',status:'no_right'}],serviceProjection:{...oms.serviceProjection,
      rightDecision:{status:'requires_review',source:'requires_review',reason:'manual_conflict'}}},'2027-02-01')
  assert.equal(conflict.length,1);assert.equal(conflict[0].reviewReason,'right_conflict')
})

test('annual period attention starts on the hire anniversary, excludes advance proposals, and clears after confirmation',()=>{
  const initial={employeeId:'employee',leaveType:'annual_main',periodStart:'2026-06-15',periodEnd:'2027-06-14',
    accountingBasis:'initial_balance',confirmedDays:6,referenceEntitlementDays:null,status:'confirmed'}
  const current={employeeId:'employee',leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',
    accountingBasis:'confirmed_entitlement',confirmedDays:30,referenceEntitlementDays:30,status:'confirmed'}
  const facts={employeeId:'employee',hireDate:'2020-06-15',employeeType:'staff',serviceLeaveStart:null,rights:[],periods:[initial],serviceProjection:null}
  assert.deepEqual(leavePeriodAttentionForEmployee(facts,'2027-06-14'),[])
  const due=leavePeriodAttentionForEmployee(facts,'2027-06-15')
  assert.equal(due.length,1);assert.deepEqual([due[0].periodStart,due[0].periodEnd,due[0].kind,due[0].suggestedDays],
    ['2027-06-15','2028-06-14','needs_confirmation',30])
  assert.deepEqual(leavePeriodAttentionForEmployee(facts,'2027-06-16').map(item=>item.periodStart),['2027-06-15'])
  assert.deepEqual(leavePeriodAttentionForEmployee({...facts,periods:[initial,current]},'2027-06-15'),[])
  const nextYear=leavePeriodAttentionForEmployee({...facts,periods:[initial,current]},'2028-06-15')
  assert.equal(nextYear.length,1);assert.equal(nextYear[0].periodStart,'2028-06-15')
})

test('children attention is current-year-only and uses only the explicitly saved 10 or 17 day duration',()=>{
  const facts={employeeId:'employee',hireDate:'2020-06-01',employeeType:'staff',serviceLeaveStart:null,
    rights:[{leaveType:'annual_main',status:'no_right'},{leaveType:'oms_service_additional',status:'no_right'},
      {leaveType:'children_social_additional',status:'has_right',durationDays:17}],periods:[],serviceProjection:null}
  const current=leavePeriodAttentionForEmployee(facts,'2027-06-01')
  assert.deepEqual(current.map(item=>[item.leaveType,item.periodStart,item.periodEnd,item.kind,item.suggestedDays]),
    [['children_social_additional','2027-01-01','2027-12-31','needs_confirmation',17]])
  assert.deepEqual(leavePeriodAttentionForEmployee({...facts,rights:facts.rights.map(right=>right.leaveType==='children_social_additional'?{...right,durationDays:null}:right)},'2027-06-01'),[])
  assert.deepEqual(leavePeriodAttentionForEmployee({...facts,rights:facts.rights.map(right=>right.leaveType==='children_social_additional'?{...right,status:'no_right'}:right)},'2027-06-01'),[])
  const unknown=leavePeriodAttentionForEmployee({...facts,rights:facts.rights.filter(right=>right.leaveType!=='children_social_additional')},'2027-06-01')
  assert.deepEqual(unknown,[])
  const saved={employeeId:'employee',leaveType:'children_social_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',confirmedDays:17,referenceEntitlementDays:null,status:'confirmed'}
  assert.deepEqual(leavePeriodAttentionForEmployee({...facts,periods:[saved]},'2027-06-01'),[])
  const initial=leavePeriodAttentionForEmployee({...facts,hireDate:'2020-01-01'},'2026-06-01')
    .find(item=>item.leaveType==='children_social_additional')
  assert.equal(initial.kind,'review_data');assert.equal(initial.reviewReason,'initial_balance');assert.equal(initial.suggestedDays,null)
})

test('new children entitlements require current right and 10 or 17 days; existing and initial values are preserved',async t=>{
  const f=fixture(t),connection=await f.open()
  const {employee:person}=await employee(connection,'2020-06-01')
  const leave=new LeaveService({getDatabase:()=>connection.database},()=>false,()=> '2027-06-01')
  const current={leaveType:'children_social_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',
    accountingBasis:'confirmed_entitlement',confirmedDays:17,referenceEntitlementDays:null}
  assert.throws(()=>leave.savePeriods(person.id,[current]),code('CHILD_LEAVE_RIGHT_REQUIRED'))
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:'no_right'}])
  assert.throws(()=>leave.savePeriods(person.id,[current]),code('CHILD_LEAVE_RIGHT_REQUIRED'))
  const initial={...current,periodStart:'2026-01-01',periodEnd:'2026-12-31',accountingBasis:'initial_balance',confirmedDays:4}
  assert.equal(leave.savePeriods(person.id,[initial])[0].confirmedDays,4)
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:'has_right',durationDays:17}])
  assert.equal(leave.listRights(person.id).find(right=>right.leaveType==='children_social_additional').durationDays,17)
  const proposal=leave.proposePeriods(person.id,'2027-06-01','children_social_additional').find(period=>period.periodStart==='2027-01-01')
  assert.equal(proposal.suggestedDays,17)
  assert.throws(()=>leave.savePeriods(person.id,[{...current,confirmedDays:10}]),code('CHILD_LEAVE_DURATION_INVALID'))
  const later=new LeaveService({getDatabase:()=>connection.database},()=>false,()=> '2028-06-01')
  later.saveRights(person.id,[{leaveType:'children_social_additional',status:'has_right'}])
  assert.throws(()=>later.savePeriods(person.id,[current]),code('CHILD_LEAVE_PERIOD_NOT_CURRENT'))
  assert.throws(()=>leave.savePeriods(person.id,[{...current,confirmedDays:11}]),code('CHILD_LEAVE_DURATION_INVALID'))
  assert.equal(leave.savePeriods(person.id,[current])[0].confirmedDays,17)
  leave.saveRights(person.id,[{leaveType:'children_social_additional',status:'no_right'}])
  assert.equal(leave.listPeriods(person.id).find(period=>period.periodStart==='2027-01-01').confirmedDays,17)
  assert.equal(leave.savePeriods(person.id,[{...current,confirmedDays:13}])[0].confirmedDays,13)
})

test('next-year proposals preserve anniversary, leap-day clamp and nonannual policies',()=>{
  for(const through of ['2026-12-31','2027-01-01','2027-06-14','2027-06-15','2028-02-29']){
    const proposals=proposedPeriods('annual_main','2023-06-15',through)
    assert.equal(proposals.filter(p=>p.periodStart>through).length,1)
    assert.equal(proposals.length,new Set(proposals.map(p=>p.periodStart)).size)
  }
  const leap=proposedPeriods('annual_main','2024-02-29','2028-02-28')
  assert.equal(leap.at(-1).periodStart,'2029-02-28')
  assert.equal(leap.at(-2).periodStart,'2028-02-28')
  assert.equal(proposedPeriods('annual_main','2024-02-29','2027-02-27').at(-1).periodStart,'2027-02-28')
  assert.deepEqual(proposedPeriods('annual_main','2028-01-01','2027-01-01'),[])
  assert.equal(proposedPeriods('oms_service_additional','2024-02-29','2025-02-28')[0].periodEnd,'2025-02-27')
  assert.equal(proposedPeriods('children_social_additional','2023-06-15','2027-01-01').at(-1).periodStart,'2027-01-01')
})

test('annual proposal horizon advances through successive working years without persisting proposals',async t=>{
  const f=fixture(t),connection=await f.open()
  const {employee:person}=await employee(connection,'2023-06-15')
  const leave=new LeaveService({getDatabase:()=>connection.database},()=>false)
  const proposalAt = date => leave.proposePeriods(person.id,date,'annual_main')
  const first=proposalAt('2027-06-14')
  const second=proposalAt('2027-06-15')
  const third=proposalAt('2028-06-15')
  const nextStarts = periods => periods.filter(period=>period.periodStart>periods.at(-2).periodEnd).map(period=>period.periodStart)
  assert.deepEqual(nextStarts(first),['2027-06-15'])
  assert.deepEqual(nextStarts(second),['2028-06-15'])
  assert.deepEqual(nextStarts(third),['2029-06-15'])
  assert.equal(first.find(period=>period.periodStart==='2027-06-15').suggestedDays,30)
  assert.equal(second.find(period=>period.periodStart==='2028-06-15').suggestedDays,30)
  assert.equal(third.find(period=>period.periodStart==='2029-06-15').suggestedDays,30)
  for(const periods of [first,second,third]) {
    assert.equal(new Set(periods.map(period=>period.periodStart)).size,periods.length)
    assert.equal(periods.filter(period=>period.periodStart>periods.at(-2).periodEnd).length,1)
  }
  assert.deepEqual(leave.listPeriods(person.id),[])
})
