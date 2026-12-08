import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash,randomUUID } from 'node:crypto'
import { mkdtempSync,rmSync,mkdirSync,readdirSync,readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve,sep,basename } from 'node:path'
import { runInNewContext } from 'node:vm'
import { Storage,openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { DocumentsService } from '../dist-electron/electron/documents/service.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { SeniorityRanksService } from '../dist-electron/electron/seniority-ranks/service.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { registerIpcHandlers } from '../dist-electron/electron/ipc.js'
import { ipcChannels } from '../dist-electron/shared/ipc.js'
const error=code=>value=>value.code===code
const docInput=(employeeIds,change={})=>({requestId:randomUUID(),kind:'head_order',customKind:null,number:'0015-К',issuedOn:'2026-11-12',title:'Про відпустку',note:null,employeeIds,...change})
const docFields=({id,revision,createdAt,updatedAt,...fields})=>fields
const pair=(d,r)=>({documentId:d.id,leaveRecordId:r.id,expectedDocumentRevision:d.revision,expectedLeaveRevision:r.revision})
const update=r=>({id:r.id,expectedRevision:r.revision,leaveType:r.leaveType,startDate:r.startDate,endDate:r.endDate,usedDays:r.usedDays,orderNumber:r.orderNumber,orderDate:r.orderDate,durationExplanation:r.durationExplanation,grantBasis:r.grantBasis,allocations:r.allocations})
const integrity=db=>{assert.deepEqual(db.pragma('foreign_key_check'),[]);assert.equal(db.pragma('integrity_check',{simple:true}),'ok')}
function clean(root){assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&basename(root).startsWith('hr-doc-links-'));rmSync(root,{recursive:true,force:true,maxRetries:5})}
async function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'hr-doc-links-')),storage=new Storage();await storage.initializeSafely(()=>join(root,'data','test.db'))
 t.after(()=>{storage.close();clean(root)})
 const personnel=new PersonnelService(storage,()=>false),docs=new DocumentsService(storage,()=>false),leave=new LeaveService(storage,()=>false),ranks=new SeniorityRanksService(storage,()=>false)
 const departmentId=personnel.createDepartment({name:'Умовний відділ'}).id,positionId=personnel.createPosition({name:'Умовна посада'}).id
 const values={departmentId,positionId,lastName:'Синтетичний',firstName:'Приклад',middleName:null,birthDate:null,employeeType:'official',hireDate:'2020-01-01',positionStartedOn:null,positionCategory:null}
 const a=personnel.createEmployee(values),b=personnel.createEmployee({...values,firstName:'Другий'})
 for(const person of [a,b]){leave.saveRights(person.id,[{leaveType:'annual_main',status:'has_right'}]);leave.savePeriods(person.id,[{leaveType:'annual_main',periodStart:'2020-01-01',periodEnd:'2020-12-31',accountingBasis:'initial_balance',confirmedDays:30,referenceEntitlementDays:null}])}
 let day=0
 const record=(employeeId=a.id,change={})=>{
   const date='2027-01-'+String(++day).padStart(2,'0'),period=leave.getBalances(employeeId).find(p=>p.leaveType==='annual_main')
   return leave.registerLeave({requestId:randomUUID(),employeeId,leaveType:'annual_main',startDate:date,endDate:date,usedDays:1,orderNumber:'№ 0015-к',orderDate:'2026-11-12',durationExplanation:null,allocations:[{periodId:period.id,days:1}],...change})
 }
 return {root,storage,personnel,docs,leave,ranks,a,b,record,get db(){return storage.getDatabase()}}
}



test('one document links several leaves of its worker; normalized requisites and factual no-op retries preserve all accounting facts',async t=>{
 const f=await fixture(t),d=f.docs.createDocument(docInput([f.a.id])),r=f.record(),r2=f.record()
 f.ranks.saveServiceAccounting(f.a.id,{mode:'snapshot',years:4,months:0,days:0,asOfDate:'2020-01-01'})
 f.ranks.saveRank(f.a.id,{rank:6,assignedOn:'2020-01-01',origin:'oms_assigned',reviewAnchorOn:null,documentType:null,documentNumber:null,documentDate:null})
 f.ranks.saveAllowance(f.a.id,{status:'confirmed',percentage:10,effectiveOn:'2020-01-01',documentType:null,documentNumber:null,documentDate:null})
 const tables=['employees','leave_records','leave_allocations','leave_period_balances','employee_leave_rights','employee_service_leave_start','employee_service_records','employee_service_periods','employee_seniority_allowances','employee_current_ranks']
 const snapshot=()=>Object.fromEntries(tables.map(table=>[table,f.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()]))
 const before=snapshot();assert.equal(f.docs.getLeaveDocument(r.id),null)
 const linked=f.docs.linkLeaveRecord(pair(d,r));assert.equal(linked.document.revision,1);assert.equal(linked.links.length,1)
 assert.equal(f.docs.getLeaveDocument(r.id).document.id,d.id);assert.equal(linked.links[0].orderNumber,'№ 0015-к')
 const changes=f.db.prepare('SELECT total_changes() AS n').get().n
 assert.deepEqual(f.docs.linkLeaveRecord(pair(d,r)),linked);assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,changes)
 const second=f.docs.linkLeaveRecord(pair(linked.document,r2));assert.equal(second.links.length,2);assert.equal(second.document.revision,2)
 assert.deepEqual(snapshot(),before)
 f.db.pragma('query_only=ON');assert.equal(f.docs.listLeaveLinks(d.id).links.length,2);assert.equal(f.docs.getLeaveDocument(r.id).document.revision,2);f.db.pragma('query_only=OFF')
 const unlinked=f.docs.unlinkLeaveRecord(pair(second.document,r));assert.equal(unlinked.document.revision,3);assert.equal(unlinked.links.length,1)
 const count=f.db.prepare('SELECT total_changes() AS n').get().n
 assert.deepEqual(f.docs.unlinkLeaveRecord(pair(second.document,r)),unlinked);assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,count)
 assert.deepEqual(snapshot(),before);assert.equal(f.docs.getLeaveDocument(r.id),null);integrity(f.db)
})

test('missing entities, ownership, missing/mismatched requisites, stale revisions and other document conflicts are controlled',async t=>{
 const f=await fixture(t),d=f.docs.createDocument(docInput([f.a.id])),r=f.record()
 for(const input of [{...pair(d,r),documentId:randomUUID()},{...pair(d,r),leaveRecordId:randomUUID()}])assert.throws(()=>f.docs.linkLeaveRecord(input),error('NOT_FOUND'))
 for(const ids of [[],[f.a.id,f.b.id]]){const other=f.docs.createDocument(docInput(ids,{number:randomUUID()}));assert.throws(()=>f.docs.linkLeaveRecord(pair(other,r)),error('DOCUMENT_EMPLOYEE_REQUIRED'))}
 const wrong=f.docs.createDocument(docInput([f.b.id],{kind:'employer_order'}));assert.throws(()=>f.docs.linkLeaveRecord(pair(wrong,r)),error('DOCUMENT_EMPLOYEE_MISMATCH'))
 for(const change of [{orderNumber:null},{orderDate:null},{orderNumber:'№'}])assert.throws(()=>f.docs.linkLeaveRecord(pair(d,f.record(f.a.id,change))),error('DOCUMENT_REQUISITES_MISSING'))
 for(const change of [{orderNumber:'15-к'},{orderDate:'2026-11-11'}])assert.throws(()=>f.docs.linkLeaveRecord(pair(d,f.record(f.a.id,change))),error('DOCUMENT_REQUISITES_MISMATCH'))
 for(const change of [{expectedDocumentRevision:10},{expectedLeaveRevision:10}])assert.throws(()=>f.docs.linkLeaveRecord({...pair(d,r),...change}),error('STALE_REVISION'))
 const linked=f.docs.linkLeaveRecord(pair(d,r)),other=f.docs.createDocument(docInput([f.a.id],{kind:'executive_decision'}))
 assert.throws(()=>f.docs.linkLeaveRecord(pair(other,r)),error('DOCUMENT_LEAVE_CONFLICT'));assert.throws(()=>f.docs.unlinkLeaveRecord(pair(other,r)),error('DOCUMENT_LEAVE_CONFLICT'))
 assert.throws(()=>f.docs.unlinkLeaveRecord(pair(d,r)),error('STALE_REVISION'))
 assert.throws(()=>f.db.prepare('INSERT INTO personnel_document_leave_records VALUES (?,?,?)').run(other.id,r.id,new Date().toISOString()))
 assert.equal(f.docs.listLeaveLinks(d.id).document.revision,linked.document.revision);integrity(f.db)
})



test('link/unlink and document revision bump roll back together on SQL failure',async t=>{
 const f=await fixture(t),d=f.docs.createDocument(docInput([f.a.id])),r=f.record()
 f.db.exec("CREATE TRIGGER fail_revision BEFORE UPDATE ON personnel_documents BEGIN SELECT RAISE(ABORT,'test failure'); END")
 assert.throws(()=>f.docs.linkLeaveRecord(pair(d,r)),error('CONFLICT'));assert.equal(f.docs.getLeaveDocument(r.id),null);assert.equal(f.docs.getDocument(d.id).revision,0)
 f.db.exec('DROP TRIGGER fail_revision');const linked=f.docs.linkLeaveRecord(pair(d,r))
 f.db.exec("CREATE TRIGGER fail_revision BEFORE UPDATE ON personnel_documents BEGIN SELECT RAISE(ABORT,'test failure'); END")
 assert.throws(()=>f.docs.unlinkLeaveRecord(pair(linked.document,r)),error('CONFLICT'));assert.deepEqual(f.docs.listLeaveLinks(d.id),linked);integrity(f.db)
})
