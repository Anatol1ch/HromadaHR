import { seedDirectories, seedEmployee } from './fixtures/personnel-directory.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, readFileSync, renameSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import Database from 'better-sqlite3'
import { openStorageSafely, Storage } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { inspectDatabase } from '../dist-electron/electron/storage/validation.js'
import { matchesUpdate } from '../src/components/leave/corrections.ts'
const code = value => error => error.code === value
async function fixture(t, manifest=migrations) {
  const root=mkdtempSync(join(tmpdir(),'hr-corrections-'))
  const file=join(root,'data','app.db')
  const connection=await openStorageSafely(file,manifest)
  const handles=[connection]
  t.after(()=>{
    for(const h of handles.reverse()) h.close()
    assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep))
    rmSync(root,{recursive:true,force:true,maxRetries:5})
  })
  const storage={getDatabase:()=>connection.database}
  const personnel=new PersonnelService(storage,()=>false)
  const { department, position } = seedDirectories(connection, personnel, 'Відділ', 'Посада')
  const details={lastName:'Тест',firstName:'Приклад',middleName:null,birthDate:null,employeeType:'official',
    positionStartedOn: null, positionCategory: null, hireDate:'2024-01-01',departmentId:department.id,positionId:position.id}
  const employee=seedEmployee(connection, personnel, details)
  const service=new LeaveService(storage,()=>false)
  const period=(year,days,type='annual_main')=>({leaveType:type,periodStart:year+'-01-01',periodEnd:year+'-12-31',
    accountingBasis:year<2027?'initial_balance':'confirmed_entitlement',confirmedDays:days,referenceEntitlementDays:null})
  const register=(allocations,extra={})=>service.registerLeave({
    requestId:randomUUID(),employeeId:employee.id,leaveType:'annual_main',startDate:'2027-04-05',endDate:'2027-04-20',
    usedDays:16,orderNumber:'123',orderDate:'2027-04-01',durationExplanation:null,allocations,...extra,
  })
  const update=(record,extra={})=>({id:record.id,expectedRevision:record.revision,leaveType:record.leaveType,
    startDate:record.startDate,endDate:record.endDate,usedDays:record.usedDays,allocations:record.allocations,
    orderNumber:record.orderNumber,orderDate:record.orderDate,durationExplanation:record.durationExplanation,...extra})
  return {root,file,connection,handles,personnel,details,employee,service,period,register,update}
}

test('edits exclude own consumption, respect others, redistribute and can change type',async t=>{
  const f=await fixture(t)
  const [p,q,social]=f.service.savePeriods(f.employee.id,[f.period(2024,30),f.period(2025,20),f.period(2024,30,'children_social_additional')])
  let record=f.register([{periodId:p.id,days:16}])
  const other=f.register([{periodId:p.id,days:10}],{startDate:'2027-05-01',endDate:'2027-05-10',usedDays:10})
  const proposal=f.service.proposeEditAllocation(record.id,1,'annual_main',16,record.startDate,record.endDate)
  assert.equal(proposal.balances.find(x=>x.id===p.id).availableDays,20)
  assert.equal(f.service.getBalances(f.employee.id).find(x=>x.id===p.id).availableDays,4)
  assert.throws(()=>f.service.updateLeave(f.update(record,{usedDays:22,endDate:'2027-04-26',allocations:[{periodId:p.id,days:22}]})),code('INSUFFICIENT_DAYS'))
  assert.throws(()=>f.service.updateLeave(f.update(record,{startDate:'2027-05-01',endDate:'2027-05-16'})),code('LEAVE_OVERLAP'))
  record=f.service.updateLeave(f.update(record,{allocations:[{periodId:p.id,days:6},{periodId:q.id,days:10}]}))
  assert.deepEqual(f.service.getBalances(f.employee.id).filter(x=>x.leaveType==='annual_main').map(x=>x.usedDays),[16,10])
  record=f.service.updateLeave(f.update(record,{leaveType:'children_social_additional',allocations:[{periodId:social.id,days:16}]}))
  assert.equal(f.service.getBalances(f.employee.id).find(x=>x.id===p.id).usedDays,10)
  assert.equal(f.service.getBalances(f.employee.id).find(x=>x.id===q.id).usedDays,0)
  assert.equal(f.service.getBalances(f.employee.id).find(x=>x.id===social.id).usedDays,16)
  assert.deepEqual(f.service.getRecord(other.id),other)
  assert.throws(()=>f.service.updateLeave({...f.update(record),employeeId:randomUUID()}),code('INVALID_ARGUMENTS'))
  assert.throws(()=>f.service.updateLeave(f.update(record,{allocations:[{periodId:randomUUID(),days:16}]})),code('INVALID_ARGUMENTS'))
})
test('failed editing rolls back removed allocations, fields and revision',async t=>{
  const f=await fixture(t)
  const [p,q]=f.service.savePeriods(f.employee.id,[f.period(2024,30),f.period(2025,20)])
  const record=f.register([{periodId:p.id,days:16}])
  const balances=f.service.getBalances(f.employee.id)
  f.connection.database.exec(`CREATE TRIGGER fail_edit BEFORE INSERT ON leave_allocations
    WHEN NEW.period_id='${q.id}' BEGIN SELECT RAISE(ABORT,'fail'); END`)
  assert.throws(()=>f.service.updateLeave(f.update(record,{orderNumber:'changed',allocations:[{periodId:p.id,days:6},{periodId:q.id,days:10}]})))
  assert.deepEqual(f.service.getRecord(record.id),record)
  assert.deepEqual(f.service.getBalances(f.employee.id),balances)
})
test('cancellation is revision guarded, retains allocations and releases days once',async t=>{
  const f=await fixture(t)
  const [p]=f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  const record=f.register([{periodId:p.id,days:16}])
  const corrected=f.service.updateLeave(f.update(record))
  assert.throws(()=>f.service.updateLeave(f.update(record)),code('STALE_REVISION'))
  assert.throws(()=>f.service.cancelLeave(record.id,1,'Застаріле'),code('STALE_REVISION'))
  assert.throws(()=>f.service.proposeEditAllocation(record.id,1,'annual_main',16,record.startDate,record.endDate),code('STALE_REVISION'))
  f.connection.database.exec("CREATE TRIGGER fail_cancel BEFORE UPDATE ON leave_records WHEN NEW.status='cancelled' BEGIN SELECT RAISE(ABORT,'fail'); END")
  assert.throws(()=>f.service.cancelLeave(record.id,corrected.revision,'Відмова'))
  assert.deepEqual(f.service.getRecord(record.id),corrected)
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,14)
  f.connection.database.exec('DROP TRIGGER fail_cancel')
  const cancelled=f.service.cancelLeave(record.id,corrected.revision,'Виправлення кадрового рішення')
  assert.equal(cancelled.status,'cancelled'); assert.equal(cancelled.revision,3); assert.ok(cancelled.cancelledAt)
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,30)
  assert.deepEqual(cancelled.allocations,record.allocations)
  assert.deepEqual(f.service.cancelLeave(record.id,2,'Повтор'),cancelled)
  assert.throws(()=>f.service.updateLeave(f.update(cancelled)),code('LEAVE_CANCELLED'))
  assert.throws(()=>f.service.proposeEditAllocation(record.id,3,'annual_main',16,record.startDate,record.endDate),code('LEAVE_CANCELLED'))
  assert.throws(()=>f.service.deletePeriod(p.id),code('PERIOD_IN_USE'))
  f.service.savePeriods(f.employee.id,[f.period(2024,0)])
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,0)
  f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  const replacement=f.register([{periodId:p.id,days:16}])
  assert.equal(replacement.status,'active')
  assert.throws(()=>f.service.restoreLeave(cancelled.id,cancelled.revision),code('LEAVE_OVERLAP'))
  f.service.deleteLeave(replacement.id,replacement.revision)
  f.service.savePeriods(f.employee.id,[f.period(2024,10)])
  assert.throws(()=>f.service.restoreLeave(cancelled.id,cancelled.revision),code('INSUFFICIENT_DAYS'))
  assert.equal(f.service.getRecord(cancelled.id).status,'cancelled')
  assert.throws(()=>f.connection.database.prepare("UPDATE leave_records SET status='active',revision=revision+1,cancelled_at=NULL,cancel_reason=NULL WHERE id=?").run(cancelled.id),/invalid restored leave allocation/)
  f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  assert.throws(()=>f.connection.database.prepare("UPDATE leave_records SET status='active',revision=revision+1,cancelled_at=NULL,cancel_reason=NULL,order_number='changed' WHERE id=?").run(cancelled.id),/immutable leave identity/)
  const restored=f.service.restoreLeave(cancelled.id,cancelled.revision)
  assert.deepEqual(restored.allocations,cancelled.allocations)
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,14)
  const again=f.service.cancelLeave(restored.id,restored.revision,'Тест')
  f.service.deleteLeave(again.id,again.revision)
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,30)
  assert.throws(()=>f.service.getRecord(again.id),code('NOT_FOUND'))
})
