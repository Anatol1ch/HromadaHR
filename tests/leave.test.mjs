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
