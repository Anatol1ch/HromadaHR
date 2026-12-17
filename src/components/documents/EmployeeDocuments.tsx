import { useEffect, useRef, useState, type RefObject } from 'react'
import { FileText } from 'lucide-react'
import type { PersonnelDocumentSummary } from '../../../shared/documents'
import InfoSection from '../InfoSection'
import DictionaryTable from '../DictionaryTable'
import Alert from '../Alert'
import DataState from '../DataState'
import { formatDate } from '../../lib/dates'
import { kindLabel } from './model'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import DocumentRowActions from './DocumentRowActions'
import { usePersonnelDocumentActions } from './PersonnelDocumentAction'
export default function EmployeeDocuments({employeeId,navigationGuard}:{employeeId:string;navigationGuard:RefObject<NavigationGuard>}) {
  const [retry,setRetry]=useState(0)
  const root=useRef<HTMLDivElement>(null)
  const {open,dialog}=usePersonnelDocumentActions({navigationGuard,fallback:root,onChanged:()=>setRetry(v=>v+1)})
  const [state,setState]=useState<{key:string;rows?:PersonnelDocumentSummary[];error?:string}>()
  const key=JSON.stringify([employeeId,retry])
  useEffect(()=>{
    let active=true
    void window.hromadaHR.documents.listDocuments().then(documents=>{
      if(!active)return
      if(!documents.ok){setState({key,error:'Не вдалося завантажити документи працівника.'});return}
      setState({key,rows:documents.data.filter(row=>row.employeeIds.includes(employeeId))})
    })
      .catch(()=>{if(active)setState({key,error:'Документи працівника тимчасово недоступні.'})})
    return()=>{active=false}
  },[employeeId,key])
  const current=state?.key===key?state:undefined
  return <div ref={root} tabIndex={-1} role="region" aria-label="Кадрові документи працівника"><InfoSection title="Кадрові документи" icon={<FileText size={17}/>}>
    {current?.error?<Alert variant="error" action={<button type="button" onClick={()=>setRetry(v=>v+1)} tabIndex={-1}>Повторити</button>}>{current.error}</Alert>:!current?.rows?<DataState kind="loading" compact message="Завантаження документів…"/>:
      <DictionaryTable label="Документи працівника" className="employee-documents-table" empty={!current.rows.length?'Пов’язаних кадрових документів немає.':undefined} columns={[{label:'Вид',width:'32%'},{label:'Дата',width:'14%'},{label:'Номер',width:'14%'},{label:'Назва',width:'32%'},{label:'Дії',width:'112px'}]}>
        {current.rows.map(row=><tr key={row.id}><td>{kindLabel(row)}</td><td>{formatDate(row.issuedOn)}</td><td>{row.number}</td><td>{row.title}</td><td><DocumentRowActions id={row.id} number={row.number} onOpen={open}/></td></tr>)}
      </DictionaryTable>}
  </InfoSection>{dialog}</div>
}
