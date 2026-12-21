import { seedDirectories, seedEmployee } from './fixtures/personnel-directory.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { mkdtempSync, rmSync, readFileSync, renameSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import Database from 'better-sqlite3'
import { openStorageSafely, Storage } from '../dist-electron/electron/storage/index.js'
import { applyMigrationsSafely, migrations } from '../dist-electron/electron/storage/migrations.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { inspectDatabase } from '../dist-electron/electron/storage/validation.js'
import { overlapsYear } from '../src/components/leave/presentation.ts'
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

function event(f, type='study_leave', extra={}) {
  return {requestId:randomUUID(),employeeId:f.employee.id,leaveType:type,startDate:'2027-06-01',endDate:'2027-06-14',
    usedDays:14,orderNumber:null,orderDate:null,durationExplanation:null,grantBasis:'Підтвердний документ № 1',allocations:[],...extra}
}
function integrity(db) {
  assert.deepEqual(db.pragma('foreign_key_check'),[])
  assert.deepEqual(db.pragma('integrity_check'),[{integrity_check:'ok'}])
}

test('study events share the journal, allow repeated nonoverlapping events and never change balances',async t=>{
  const f=await fixture(t)
  const [p]=f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  const before=f.service.getBalances(f.employee.id)
  const input=event(f)
  const first=f.service.registerLeave(input)
  assert.deepEqual(first.allocations,[]);assert.equal(first.grantBasis,input.grantBasis)
  assert.deepEqual(f.service.registerLeave(input),first)
  assert.throws(()=>f.service.registerLeave({...input,grantBasis:'Інший документ'}),code('CONFLICT'))
  f.service.registerLeave(event(f,'study_leave',{startDate:'2027-07-01',endDate:'2027-07-31',usedDays:31}))
  assert.equal(f.service.listRecords(null).length,2)
  assert.deepEqual(f.service.getBalances(f.employee.id),before)
  assert.throws(()=>f.service.registerLeave(event(f,'study_leave',{grantBasis:null,startDate:'2027-08-01',endDate:'2027-08-14'})),code('GRANT_BASIS_REQUIRED'))
  assert.throws(()=>f.service.registerLeave(event(f,'study_leave',{grantBasis:'  '})),code('INVALID_ARGUMENTS'))
  assert.throws(()=>f.service.registerLeave(event(f,'study_leave',{allocations:[{periodId:p.id,days:14}]})),code('LEAVE_OVERLAP'))
  assert.throws(()=>f.service.registerLeave(event(f,'study_leave',{startDate:'2027-08-01',endDate:'2027-08-14',allocations:[{periodId:p.id,days:14}]})),code('INVALID_ARGUMENTS'))
  for(const type of ['study_leave','veteran_special_leave','chernobyl_special_leave']) {
    assert.throws(()=>f.service.savePeriods(f.employee.id,[f.period(2024,30,type)]),code('INVALID_ARGUMENTS'))
    assert.throws(()=>f.service.proposePeriods(f.employee.id,'2027-01-01',type),code('INVALID_ARGUMENTS'))
    assert.throws(()=>f.service.proposeAllocation(f.employee.id,type,14,'2027-08-01','2027-08-14'),code('INVALID_ARGUMENTS'))
  }
  integrity(f.connection.database)
})

test('special limits, explanations, annual uniqueness, start-year attribution and cancellation',async t=>{
  const f=await fixture(t)
  for(const [type,limit,month] of [['veteran_special_leave',14,'06'],['chernobyl_special_leave',16,'08']]) {
    assert.throws(()=>f.service.registerLeave(event(f,type,{startDate:`2027-${month}-01`,endDate:`2027-${month}-${limit}`})),code('SPECIAL_RIGHT_REQUIRED'))
    f.service.saveRights(f.employee.id,[{leaveType:type,status:'has_right'}])
    assert.throws(()=>f.service.registerLeave(event(f,type,{startDate:`2027-${month}-01`,endDate:`2027-${month}-20`,usedDays:limit+1,durationExplanation:'Уточнення'})),code('SPECIAL_DURATION'))
    assert.throws(()=>f.service.registerLeave(event(f,type,{startDate:`2027-${month}-01`,endDate:`2027-${month}-10`,usedDays:10})),code('SPECIAL_DURATION'))
    assert.throws(()=>f.service.registerLeave(event(f,type,{startDate:`2027-${month}-01`,endDate:`2027-${month}-${limit+1}`,usedDays:limit})),code('SPECIAL_DURATION'))
    const input=event(f,type,{startDate:`2027-${month}-01`,endDate:`2027-${month}-${limit}`,usedDays:limit})
    const first=f.service.registerLeave(input)
    assert.equal(f.service.registerLeave(input).id,first.id)
    assert.throws(()=>f.connection.database.prepare('UPDATE leave_records SET used_days=? WHERE id=?').run(limit-1,first.id))
    assert.throws(()=>f.service.registerLeave(event(f,type,{startDate:'2027-10-01',endDate:`2027-10-${limit}`,usedDays:limit})),code('SPECIAL_YEAR_CONFLICT'))
    f.service.saveRights(f.employee.id,[{leaveType:type,status:'no_right'}])
    assert.equal(f.service.getRecord(first.id).status,'active')
    const cancelled=f.service.cancelLeave(first.id,first.revision,'Помилкове надання')
    assert.equal(cancelled.status,'cancelled')
    assert.throws(()=>f.service.registerLeave({...input,requestId:randomUUID()}),code('SPECIAL_RIGHT_REQUIRED'))
    f.service.saveRights(f.employee.id,[{leaveType:type,status:'has_right'}])
    const next=f.service.registerLeave(event(f,type,{startDate:'2027-10-01',endDate:`2027-10-${limit}`,usedDays:limit}))
    assert.equal(next.usedDays,limit)
    assert.throws(()=>f.service.restoreLeave(cancelled.id,cancelled.revision),code('SPECIAL_YEAR_CONFLICT'))
    f.service.deleteLeave(next.id,next.revision)
    const historical=new LeaveService({getDatabase:()=>f.connection.database},()=>false,()=> '2030-01-01')
    assert.equal(historical.restoreLeave(cancelled.id,cancelled.revision).status,'active')
  }
  f.service.saveRights(f.employee.id,[{leaveType:'veteran_special_leave',status:'has_right'}])
  const cross=f.service.registerLeave(event(f,'veteran_special_leave',{startDate:'2028-12-25',endDate:'2029-01-07'}))
  assert.equal(cross.startDate.slice(0,4),'2028')
  assert.equal(overlapsYear(cross,'2028'),true);assert.equal(overlapsYear(cross,'2029'),true);assert.equal(overlapsYear(cross,'2027'),false)
  const nextYear=f.service.registerLeave(event(f,'veteran_special_leave',{startDate:'2029-03-01',endDate:'2029-03-14'}))
  assert.throws(()=>f.service.updateLeave(f.update(nextYear,{startDate:'2028-03-01',endDate:'2028-03-14',grantBasis:nextYear.grantBasis})),code('SPECIAL_YEAR_CONFLICT'))
  assert.equal(f.service.getRecord(nextYear.id).revision,1)
  f.service.cancelLeave(cross.id,cross.revision,'Тест переходу календарного року завершено')
  f.service.saveRights(f.employee.id,[{leaveType:'chernobyl_special_leave',status:'has_right'}])
  const chCross=f.service.registerLeave(event(f,'chernobyl_special_leave',{startDate:'2028-12-17',endDate:'2029-01-01',usedDays:16}))
  assert.equal(chCross.startDate.slice(0,4),'2028')
  const chNextYear=f.service.registerLeave(event(f,'chernobyl_special_leave',{startDate:'2029-02-01',endDate:'2029-02-16',usedDays:16}))
  assert.equal(chNextYear.startDate.slice(0,4),'2029')
  assert.deepEqual(f.service.getBalances(f.employee.id),[])
  assert.deepEqual(f.service.listPeriods(f.employee.id),[])
  integrity(f.connection.database)
})

test('concurrent special registrations cannot consume the same employee/type/year twice',async t=>{
  const f=await fixture(t)
  f.service.saveRights(f.employee.id,[{leaveType:'veteran_special_leave',status:'has_right'}])
  const base=event(f,'veteran_special_leave',{startDate:'2027-06-01',endDate:'2027-06-14',usedDays:14})
  const run= input => new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./fixtures/special-leave-registration-worker.mjs',import.meta.url),{workerData:{file:f.file,input}})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code!==0)reject(new Error(`special leave worker exited ${code}`))})
  })
  const results=await Promise.all([run({...base,requestId:randomUUID()}),run({...base,requestId:randomUUID(),startDate:'2027-08-01',endDate:'2027-08-14'})])
  assert.equal(results.filter(result=>result.ok).length,1)
  assert.equal(results.filter(result=>result.code==='SPECIAL_YEAR_CONFLICT').length,1)
  assert.equal(f.connection.database.prepare("SELECT count(*) n FROM leave_records WHERE employee_id=? AND leave_type='veteran_special_leave' AND status='active' AND substr(start_date,1,4)='2027'").get(f.employee.id).n,1)
  integrity(f.connection.database)
})



test('type changes atomically release and restore period consumption with immutable creation identity',async t=>{
  const f=await fixture(t)
  const [p]=f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  let record=f.register([{periodId:p.id,days:16}])
  const identity=f.connection.database.prepare('SELECT request_id,request_json,created_at FROM leave_records WHERE id=?').get(record.id)
  record=f.service.updateLeave(f.update(record,{leaveType:'study_leave',allocations:[],grantBasis:'Довідка-виклик'}))
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,30)
  assert.deepEqual(record.allocations,[])
  assert.equal(matchesUpdate(record,f.update({...record,revision:record.revision-1},{grantBasis:'Довідка-виклик'})),true)
  assert.equal(matchesUpdate(record,f.update({...record,revision:record.revision-1},{grantBasis:'Інша'})),false)
  assert.throws(()=>f.service.updateLeave(f.update(record,{leaveType:'annual_main',allocations:[]})),code('INVALID_ARGUMENTS'))
  assert.equal(f.service.getRecord(record.id).leaveType,'study_leave')
  record=f.service.updateLeave(f.update(record,{leaveType:'annual_main',allocations:[{periodId:p.id,days:16}]}))
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,14)
  assert.deepEqual(f.connection.database.prepare('SELECT request_id,request_json,created_at FROM leave_records WHERE id=?').get(record.id),identity)
  const replay=f.service.registerLeave(JSON.parse(identity.request_json))
  assert.equal(replay.revision,record.revision)
  assert.throws(()=>f.service.updateLeave(f.update(record,{leaveType:'study_leave',allocations:[],grantBasis:null})),code('GRANT_BASIS_REQUIRED'))
  f.service.saveRights(f.employee.id,[{leaveType:'chernobyl_special_leave',status:'has_right'}])
  record=f.service.updateLeave(f.update(record,{leaveType:'chernobyl_special_leave',allocations:[],grantBasis:null}))
  f.service.saveRights(f.employee.id,[{leaveType:'veteran_special_leave',status:'has_right'}])
  record=f.service.updateLeave(f.update(record,{leaveType:'veteran_special_leave',startDate:'2027-04-05',endDate:'2027-04-18',usedDays:14,durationExplanation:null,allocations:[],grantBasis:null}))
  assert.equal(record.leaveType,'veteran_special_leave')
  assert.equal(f.service.getBalances(f.employee.id)[0].availableDays,30)
  integrity(f.connection.database)
})





async function legacyV8(t,version=8) {
  const f=await fixture(t,migrations.slice(0,version))
  const [p]=f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  const input={requestId:randomUUID(),employeeId:f.employee.id,leaveType:'annual_main',startDate:'2027-04-05',endDate:'2027-04-20',
    usedDays:16,orderNumber:'42',orderDate:'2027-04-01',durationExplanation:null,allocations:[{periodId:p.id,days:16}]}
  const db=f.connection.database
  const activeId=randomUUID(),cancelledId=randomUUID()
  const insert=db.prepare(`INSERT INTO leave_records(id,request_id,request_json,employee_id,leave_type,start_date,end_date,
    used_days,order_number,order_date,duration_explanation,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
  insert.run(activeId,input.requestId,JSON.stringify(input),input.employeeId,input.leaveType,input.startDate,input.endDate,
    input.usedDays,input.orderNumber,input.orderDate,null,'2026-11-07T00:00:00.000Z')
  db.prepare('INSERT INTO leave_allocations VALUES (?,?,?)').run(activeId,p.id,16)
  const cancelledInput={...input,requestId:randomUUID(),startDate:'2027-05-01',endDate:'2027-05-02',usedDays:2,orderNumber:null,orderDate:null,allocations:[{periodId:p.id,days:2}]}
  insert.run(cancelledId,cancelledInput.requestId,JSON.stringify(cancelledInput),input.employeeId,'annual_main','2027-05-01','2027-05-02',2,null,null,null,'2026-11-07T00:00:00.000Z')
  db.prepare('INSERT INTO leave_allocations VALUES (?,?,?)').run(cancelledId,p.id,2)
  if(version===8) {
    db.prepare('UPDATE leave_records SET revision=4 WHERE id=?').run(activeId)
    db.prepare("UPDATE leave_records SET status='cancelled',revision=5,cancelled_at=?,cancel_reason=? WHERE id=?")
      .run('2026-11-07T01:00:00.000Z','Помилково',cancelledId)
  } else db.prepare("UPDATE leave_records SET status='cancelled' WHERE id=?").run(cancelledId)
  const rows=db.prepare('SELECT * FROM leave_records ORDER BY id').all()
  const allocations=db.prepare('SELECT * FROM leave_allocations ORDER BY record_id').all()
  const periods=db.prepare('SELECT * FROM leave_period_balances').all()
  f.connection.close()
  return {...f,p,input,cancelledInput,activeId,cancelledId,rows,allocations,periods}
}

test('v28 restore migrates special bases without losing legacy records, allocations or guards', async t => {
  const f=await fixture(t,migrations.slice(0,24)), db=f.connection.database
  const legacyId=randomUUID(), legacyRequest=randomUUID()
  db.prepare(`INSERT INTO leave_records(id,request_id,request_json,employee_id,leave_type,start_date,end_date,
    used_days,duration_explanation,created_at,grant_basis) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(legacyId,legacyRequest,'{"legacy":true}',f.employee.id,'veteran_special_leave','2027-06-01','2027-06-10',
      10,'Історична тривалість','2026-11-07T00:00:00.000Z','Історична підстава')
  await applyMigrationsSafely(db,migrations.slice(0,28),async()=>{})
  const [period]=f.service.savePeriods(f.employee.id,[f.period(2024,30)])
  const annual=f.register([{periodId:period.id,days:16}])
  const study=f.service.registerLeave(event(f,'study_leave',{startDate:'2027-09-01',endDate:'2027-09-14'}))
  const records=db.prepare('SELECT * FROM leave_records ORDER BY id').all()
  const allocations=db.prepare('SELECT * FROM leave_allocations ORDER BY record_id,period_id').all()
  const ledger=db.prepare('SELECT version,name,checksum FROM schema_migrations ORDER BY version').all()
  f.connection.close()
  const storage=new Storage(); await storage.initializeSafely(()=>join(f.root,'restored','app.db'))
  const backup=new BackupService(storage)
  try {
    const selection=await backup.chooseRestore(async()=>f.file)
    assert.equal(selection.schemaVersion,28)
    assert.deepEqual(await backup.confirmRestore(selection.token,async()=>true),{restored:true})
    const current=storage.getDatabase()
    assert.equal(storage.getStatus().schemaVersion,30)
    assert.deepEqual(current.prepare('SELECT * FROM leave_records ORDER BY id').all(),records)
    assert.deepEqual(current.prepare('SELECT * FROM leave_allocations ORDER BY record_id,period_id').all(),allocations)
    assert.deepEqual(current.prepare('SELECT version,name,checksum FROM schema_migrations WHERE version<=28 ORDER BY version').all(),ledger)
    assert.equal(current.prepare('SELECT grant_basis FROM leave_records WHERE id=?').get(legacyId).grant_basis,'Історична підстава')
    assert.throws(()=>current.prepare('UPDATE leave_records SET grant_basis=NULL WHERE id=?').run(study.id))
    assert.throws(()=>current.prepare('UPDATE leave_period_balances SET confirmed_days=0 WHERE id=?').run(period.id))
    const service=new LeaveService({getDatabase:()=>current},()=>false)
    service.updateLeave({id:legacyId,expectedRevision:1,leaveType:'veteran_special_leave',startDate:'2027-06-01',
      endDate:'2027-06-10',usedDays:10,durationExplanation:'Історична тривалість',grantBasis:'Історична підстава',allocations:[],orderNumber:'1',orderDate:null})
    for(const [type,days,month] of [['veteran_special_leave',14,'10'],['chernobyl_special_leave',16,'11']]) {
      service.saveRights(f.employee.id,[{leaveType:type,status:'has_right'}])
      const input=event(f,type,{grantBasis:null,startDate:`2028-${month}-01`,endDate:`2028-${month}-${days}`,usedDays:days})
      const saved=service.registerLeave(input)
      assert.equal(saved.grantBasis,null)
      assert.equal(service.registerLeave(input).id,saved.id)
      assert.throws(()=>service.registerLeave({...input,requestId:randomUUID(),startDate:`2028-12-01`,endDate:`2028-12-${days}`}),code('SPECIAL_YEAR_CONFLICT'))
      service.cancelLeave(saved.id,saved.revision,'Скасовано')
      assert.equal(service.registerLeave({...input,requestId:randomUUID()}).grantBasis,null)
    }
    assert.equal(service.getRecord(annual.id).allocations[0].days,16)
    integrity(current)
    assert.ok(readdirSync(join(f.root,'restored','protection')).some(name=>name.includes('protect-migration-v29')))
    assert.ok(readdirSync(join(f.root,'restored','protection')).some(name=>name.includes('protect-migration-v30')))
  } finally { backup.stop(); storage.close() }
})
