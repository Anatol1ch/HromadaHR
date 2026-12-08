import test from 'node:test'
import assert from 'node:assert/strict'
import { documentDraft, documentInput, documentDraftErrors, selectDocumentEmployee, reconcileDocumentEmployees } from '../src/components/documents/model.ts'
import { submitDocument, updateOutcome } from '../src/components/documents/mutations.ts'
const record={id:'d1',kind:'head_order',customKind:null,number:'001-к',issuedOn:'2026-11-12',title:'Про відпустку',note:null,employeeIds:['e1'],revision:0,createdAt:'2026-11-12T10:00:00.000Z',updatedAt:'2026-11-12T10:00:00.000Z'}
const input=()=>documentInput(documentDraft(record))
const payload=()=>({kind:'create',input:{...input(),requestId:'same-draft-request'}})
const attempt=()=>({pending:false,unresolved:null})
const ok=data=>({ok:true,data})
const fail=code=>({ok:false,error:{code}})





test('a pending document mutation admits no second invocation; definitive errors preserve the editable draft',async()=>{
 const state=attempt();let complete,calls=0
 const api={createDocument:()=>{calls++;return new Promise(resolve=>{complete=resolve})}}
 const first=submitDocument(api,state,payload());assert.equal(state.pending,true)
 assert.equal(await submitDocument(api,state,payload()),null);assert.equal(calls,1)
 complete(fail('DOCUMENT_NUMBER_CONFLICT'));assert.equal((await first).error.code,'DOCUMENT_NUMBER_CONFLICT')
 assert.equal(state.pending,false);assert.equal(state.unresolved,null)
})
