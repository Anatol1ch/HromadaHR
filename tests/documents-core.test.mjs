import test from 'node:test'
import { personnelDocumentKinds } from '../shared/documents.ts'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep, basename } from 'node:path'
import { Storage, openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { DocumentsService } from '../dist-electron/electron/documents/service.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
const error = code => value => value.code === code
const rootDir = () => mkdtempSync(join(tmpdir(),'hr-documents-'))
function clean(root) { assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep) && basename(root).startsWith('hr-documents-')); rmSync(root,{recursive:true,force:true,maxRetries:5}) }
const input = (changes={}) => ({kind:'head_order',customKind:null,number:'0015-к',issuedOn:'2026-11-12',title:'Про кадрові питання',note:null,employeeIds:[],requestId:randomUUID(),...changes})
const fields = ({id,revision,createdAt,updatedAt,...value}) => value
const integrity = db => { assert.deepEqual(db.pragma('foreign_key_check'),[]); assert.equal(db.pragma('integrity_check',{simple:true}),'ok') }
async function employee(personnel,name='Умовний') {
 const suffix=randomUUID(),departmentId=personnel.createDepartment({name:'Синтетичний відділ '+suffix}).id,positionId=personnel.createPosition({name:'Синтетична посада '+suffix}).id
 return personnel.createEmployee({lastName:'Приклад',firstName:name,middleName:null,birthDate:null,employeeType:'official',hireDate:'2020-01-01',positionStartedOn:null,positionCategory:null,departmentId,positionId})
}

test('v27→v28 preserves documents, employee references and leave facts while dropping only series, claims and links',async t=>{
 const root=rootDir(),file=join(root,'data','test.db')
 let connection=await openStorageSafely(file,migrations.slice(0,27)),db=connection.database
 const personnel=new PersonnelService({getDatabase:()=>db},()=>false),leave=new LeaveService({getDatabase:()=>db},()=>false),person=await employee(personnel)
 leave.saveRights(person.id,[{leaveType:'annual_main',status:'has_right'}])
 leave.savePeriods(person.id,[{leaveType:'annual_main',periodStart:'2020-01-01',periodEnd:'2020-12-31',accountingBasis:'initial_balance',confirmedDays:10,referenceEntitlementDays:null}])
 const period=leave.getBalances(person.id)[0]
 const record=leave.registerLeave({requestId:randomUUID(),employeeId:person.id,leaveType:'annual_main',startDate:'2027-01-04',endDate:'2027-01-05',usedDays:2,orderNumber:'0015-к',orderDate:'2026-11-12',durationExplanation:null,allocations:[{periodId:period.id,days:2}]})
 const now=new Date().toISOString(),seriesIds=[randomUUID(),randomUUID()]
 const series=db.prepare('INSERT INTO personnel_document_series(id,kind,code,code_key,name,pattern,min_digits,start_at,active,revision,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,1,0,?,?)')
 series.run(seriesIds[0],'head_order','A','a','Серія A','{N}',1,1,now,now);series.run(seriesIds[1],'head_order','B','b','Серія B','{N}',1,1,now,now)
 const docs=[randomUUID(),randomUUID()]
 const insert=db.prepare('INSERT INTO personnel_documents(id,kind,custom_kind,number,number_key,issued_on,title,note,revision,created_at,updated_at,request_id,request_fingerprint,series_id) VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,?)')
 docs.forEach((id,index)=>insert.run(id,'head_order',null,'0015-к','0015-к','2026-11-12','Документ '+index,null,now,now,randomUUID(),'a'.repeat(64),seriesIds[index]))
 db.prepare('INSERT INTO personnel_document_employees VALUES (?,?)').run(docs[0],person.id)
 db.prepare('INSERT INTO personnel_document_number_claims VALUES (?,?,?,?,?,?)').run(seriesIds[0],2026,15,'0015-к',docs[0],now)
 db.prepare('INSERT INTO personnel_document_number_claims VALUES (?,?,?,?,?,?)').run(seriesIds[1],2026,15,'0015-к',docs[1],now)
 db.prepare('INSERT INTO personnel_document_leave_records VALUES (?,?,?)').run(docs[0],record.id,now)
 const leaveBefore=leave.getRecord(record.id),allocationsBefore=db.prepare('SELECT * FROM leave_allocations').all(),ledger=db.prepare('SELECT * FROM schema_migrations ORDER BY version').all()
 connection.close()
 connection=await openStorageSafely(file);t.after(()=>{connection.close();clean(root)});db=connection.database
 assert.equal(connection.schemaVersion,29);assert.deepEqual(db.prepare('SELECT version,name,checksum FROM schema_migrations WHERE version<=27 ORDER BY version').all(),ledger.map(({version,name,checksum})=>({version,name,checksum})))
 assert.deepEqual(db.prepare('SELECT id,number FROM personnel_documents ORDER BY id').all(),docs.map(id=>({id,number:'0015-к'})).sort((a,b)=>a.id.localeCompare(b.id)))
 assert.equal(db.prepare("SELECT 1 FROM pragma_table_info('personnel_documents') WHERE name='series_id'").get(),undefined)
 assert.equal(db.prepare("SELECT 1 FROM pragma_table_info('personnel_documents') WHERE name='number_key'").get(),undefined)
 assert.deepEqual(db.prepare('SELECT * FROM personnel_document_employees').all().map(row=>[row.document_id,row.employee_id]),[[docs[0],person.id]])
 for(const table of ['personnel_document_series','personnel_document_number_claims','personnel_document_leave_records'])assert.equal(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table),undefined)
 const leaveAfter=new LeaveService({getDatabase:()=>db},()=>false).getRecord(record.id)
 assert.deepEqual(leaveAfter,leaveBefore);assert.deepEqual(db.prepare('SELECT * FROM leave_allocations').all(),allocationsBefore);integrity(db)
})

test('manual document CRUD allows duplicate numbers and dates and retains employee delete protection',async t=>{
 const root=rootDir(),storage=new Storage();await storage.initializeSafely(()=>join(root,'data','test.db'));t.after(()=>{storage.close();clean(root)})
 const personnel=new PersonnelService(storage,()=>false),service=new DocumentsService(storage,()=>false),person=await employee(personnel),second=await employee(personnel,'Другий')
 const first=service.createDocument(input({employeeIds:[person.id,second.id]})),duplicate=service.createDocument(input({employeeIds:[person.id,second.id],requestId:randomUUID()}))
 assert.equal(first.number,duplicate.number);assert.equal(first.issuedOn,duplicate.issuedOn);assert.deepEqual(first.employeeIds,[person.id,second.id].sort())
 const requestId=randomUUID(),retry=input({employeeIds:[second.id],requestId}),created=service.createDocument(retry)
 assert.deepEqual(service.createDocument(retry),created)
 assert.throws(()=>service.createDocument({...retry,title:'Different request'}),error('DOCUMENT_REQUEST_CONFLICT'))
 const changed=service.updateDocument({...fields(first),id:first.id,expectedRevision:0,title:'Оновлено',employeeIds:[person.id]})
 assert.equal(changed.revision,1);assert.throws(()=>service.updateDocument({...fields(first),id:first.id,expectedRevision:0}),error('STALE_REVISION'))
 assert.throws(()=>personnel.deleteEmployee(person.id),error('EMPLOYEE_HAS_DOCUMENTS'))
 assert.equal(service.deleteDocument(first.id,1),null);assert.equal(service.listDocuments().length,2)
 for (const kind of personnelDocumentKinds) {
  const value=service.createDocument(input({kind,customKind:kind==='other'?'Інший вид':null,employeeIds:[]}))
  assert.equal(service.getDocument(value.id).kind,kind)
  const linked=service.updateDocument({...fields(value),id:value.id,expectedRevision:value.revision,employeeIds:[second.id]})
  const general=service.updateDocument({...fields(linked),id:value.id,expectedRevision:linked.revision,employeeIds:[]})
  assert.deepEqual(general.employeeIds,[])
  service.deleteDocument(value.id,general.revision)
 }
 assert.deepEqual(storage.getDatabase().pragma('foreign_key_check'),[])
})

test('editing leave order details is independent of document register',async t=>{
 const root=rootDir(),storage=new Storage();await storage.initializeSafely(()=>join(root,'data','test.db'));t.after(()=>{storage.close();clean(root)})
 const personnel=new PersonnelService(storage,()=>false),leave=new LeaveService(storage,()=>false),person=await employee(personnel)
 leave.saveRights(person.id,[{leaveType:'annual_main',status:'has_right'}]);leave.savePeriods(person.id,[{leaveType:'annual_main',periodStart:'2020-01-01',periodEnd:'2020-12-31',accountingBasis:'initial_balance',confirmedDays:10,referenceEntitlementDays:null}])
 const balance=leave.getBalances(person.id)[0],registered=leave.registerLeave({requestId:randomUUID(),employeeId:person.id,leaveType:'annual_main',startDate:'2027-01-04',endDate:'2027-01-05',usedDays:2,orderNumber:'A-1',orderDate:'2026-11-12',durationExplanation:null,allocations:[{periodId:balance.id,days:2}]})
 const updated=leave.updateLeave({id:registered.id,expectedRevision:registered.revision,leaveType:registered.leaveType,startDate:registered.startDate,endDate:registered.endDate,usedDays:2,orderNumber:'A-2',orderDate:'2026-11-13',durationExplanation:null,grantBasis:null,allocations:registered.allocations})
 assert.equal(updated.orderNumber,'A-2');assert.equal(updated.orderDate,'2026-11-13');assert.equal(updated.revision,registered.revision+1)
 assert.equal(storage.getDatabase().prepare('SELECT count(*) n FROM personnel_documents').get().n,0)
})

test('restoring a v27 database runs the protected v28 migration and keeps its manual documents',async t=>{
 const root=rootDir(),oldFile=join(root,'old','backup.db'),activeFile=join(root,'active','app.db')
 let old=await openStorageSafely(oldFile,migrations.slice(0,27)),db=old.database
 const personnel=new PersonnelService({getDatabase:()=>db},()=>false),person=await employee(personnel)
 const now=new Date().toISOString(),id=randomUUID()
 db.prepare('INSERT INTO personnel_documents(id,kind,custom_kind,number,number_key,issued_on,title,note,revision,created_at,updated_at,request_id,request_fingerprint,series_id) VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,NULL)')
  .run(id,'head_order',null,'№ 4-к','4-к','2026-11-12','Відновлений документ',null,now,now,randomUUID(),'a'.repeat(64))
 db.prepare('INSERT INTO personnel_document_employees VALUES (?,?)').run(id,person.id)
 old.close()
 const storage=new Storage();await storage.initializeSafely(()=>activeFile);const backup=new BackupService(storage)
 t.after(()=>{backup.stop();storage.close();clean(root)})
 const selection=await backup.chooseRestore(async()=>oldFile)
 assert.ok(selection);assert.equal(selection.schemaVersion,27)
 assert.deepEqual(await backup.confirmRestore(selection.token,async()=>true),{restored:true})
 assert.equal(storage.getStatus().schemaVersion,29)
 assert.deepEqual(storage.getDatabase().prepare('SELECT id,number,title FROM personnel_documents').all(),[{id,number:'№ 4-к',title:'Відновлений документ'}])
 assert.deepEqual(storage.getDatabase().prepare('SELECT document_id,employee_id FROM personnel_document_employees').all(),[{document_id:id,employee_id:person.id}])
 assert.equal(storage.getDatabase().prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='personnel_document_number_claims'").get(),undefined)
 assert.ok(readdirSync(join(root,'active','protection')).some(name=>name.includes('protect-migration-v28')))
 integrity(storage.getDatabase())
})
