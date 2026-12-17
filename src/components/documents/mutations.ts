import type { DocumentsApi, PersonnelDocument, PersonnelDocumentCreateInput, PersonnelDocumentUpdateInput } from '../../../shared/documents.ts'
export type SavePayload = {kind:'create';input:PersonnelDocumentCreateInput}|{kind:'edit';input:PersonnelDocumentUpdateInput}
export interface DocumentAttempt { pending:boolean; unresolved:SavePayload|null }
export async function submitDocument(api:DocumentsApi,state:DocumentAttempt,payload:SavePayload) {
  if(state.pending)return {ok:false as const,error:{code:'BUSY' as const}}
  const stable=structuredClone(payload);state.pending=true
  try {
    const result=stable.kind==='create'?await api.createDocument(stable.input):await api.updateDocument(stable.input)
    if(result.ok||result.error.code==='DOCUMENT_REQUEST_CONFLICT')state.unresolved=null
    else if(['UNAVAILABLE','INTERNAL_ERROR'].includes(result.error.code))state.unresolved=stable
    return result
  } catch {state.unresolved=stable;return {ok:false as const,error:{code:'UNAVAILABLE' as const}}}
  finally {state.pending=false}
}
export function updateOutcome(actual:PersonnelDocument,expected:PersonnelDocumentUpdateInput):'saved'|'unchanged'|'stale' {
  const comparable=(input:typeof expected)=>JSON.stringify([input.kind,input.customKind,input.number,input.issuedOn,input.title,input.note,[...input.employeeIds].sort()])
  return actual.revision===expected.expectedRevision+1&&comparable({...actual,expectedRevision:expected.expectedRevision})===comparable(expected)?'saved':actual.revision===expected.expectedRevision?'unchanged':'stale'
}
export function uncertainDocumentResult(code:string){return code==='UNAVAILABLE'||code==='INTERNAL_ERROR'}

/** Resolve an uncertain delete without issuing another mutation. */
export async function documentDeletionOutcome(api: Pick<DocumentsApi, 'getDocument'>, id: string, revision: number) {
  const actual = await api.getDocument(id)
  if (!actual.ok) return actual.error.code === 'NOT_FOUND' ? 'deleted' : 'unavailable'
  return actual.data.revision === revision ? 'unchanged' : 'stale'
}
