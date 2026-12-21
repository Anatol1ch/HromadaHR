import { Skeleton } from '../Skeleton'
import { useEffect, useId, useState } from 'react'
import { FilterX, Plus, SlidersHorizontal } from 'lucide-react'
import type { PersonnelDocumentSummary } from '../../../shared/documents'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName } from '../../employees/model'
import { formatDate } from '../../lib/dates'
import Alert from '../Alert'
import DictionaryTable from '../DictionaryTable'
import SearchField from '../SearchField'
import Select from '../Select'
import RegistryFilterPanel from '../RegistryFilterPanel'
import DocumentRowActions from './DocumentRowActions'
import type { DocumentActionKind } from './PersonnelDocumentAction'
import { documentKindOptions, documentMessage, documentRows, emptyDocumentFilters, type DocumentSort } from './model'

const compactKindLabels: Record<'head_order'|'employer_order'|'executive_decision'|'council_decision',string> = {
  head_order:'Розпорядження', employer_order:'Наказ', executive_decision:'Рішення виконкому', council_decision:'Рішення ради',
}
function documentCountLabel(found:number,total:number,filtered:boolean) {
  if(filtered)return `Знайдено: ${found} із ${total}`
  const form=new Intl.PluralRules('uk-UA').select(found)
  return `${found} ${form==='one'?'документ':form==='few'?'документи':'документів'}`
}
export default function PersonnelDocumentsRegistry({active,revision,onOpen,onCreate}:{active:boolean;revision:number;onOpen:(kind:DocumentActionKind,id:string)=>void;onCreate:()=>void}) {
  const [filters,setFilters]=useState(emptyDocumentFilters),[open,setOpen]=useState(false)
  const [sort,setSort]=useState<DocumentSort>({key:'issuedOn',direction:'desc'})
  const [retry,setRetry]=useState(0)
  const [state,setState]=useState<{key:string;rows?:PersonnelDocumentSummary[];people?:EmployeeCard[];error?:string}>()
  const key=JSON.stringify([revision,retry]),panelId=useId()
  useEffect(()=>{
    if(!active)return
    let alive=true
    setState(undefined)
    void Promise.all([window.hromadaHR.documents.listDocuments(),window.hromadaHR.personnel.listEmployees()]).then(([documents,people])=>{
      if(!alive)return
      if(!documents.ok){setState({key,error:documentMessage(documents.error.code)});return}
      if(!people.ok){setState({key,error:'Не вдалося завантажити працівників. Зв’язки документів недоступні для перегляду.'});return}
      setState({key,rows:documents.data,people:people.data})
    }).catch(()=>{if(alive)setState({key,error:'Не вдалося завантажити реєстр документів.'})})
    return()=>{alive=false}
  },[active,key])
  const current=state?.key===key?state:undefined
  const people=current?.people??[],names=new Map(people.map(person=>[person.id,fullName(person)]))
  const rows=current?.rows,visible=documentRows(rows??[],people,filters,sort)
  const count=Object.entries(filters).filter(([field,value])=>field!=='query'&&value).length
  const filtered=!!count||!!filters.query.trim()
  const years=[...new Set(rows?.map(row=>row.issuedOn.slice(0,4)))].sort().reverse()
  const reset=()=>setFilters(emptyDocumentFilters)
  function sortable(sortKey:DocumentSort['key'],label:string){return {label:<button type="button" className="registry-sort-button" onClick={()=>setSort({key:sortKey,direction:sort.key===sortKey&&sort.direction==='asc'?'desc':'asc'})} tabIndex={-1}><span>{label}</span><span aria-hidden="true">{sort.key===sortKey?(sort.direction==='asc'?'↑':'↓'):'↕'}</span></button>,sort:sort.key===sortKey?(sort.direction==='asc'?'ascending' as const:'descending' as const):undefined}}
  const countLabel=current?.error?'Дані недоступні':!rows?'Завантаження…':documentCountLabel(visible.length,rows.length,filtered)
  const tableEmpty=rows?.length?'Документів за обраними умовами не знайдено.':'Документів ще не зареєстровано.'
  const missingLinks=rows?.some(row=>row.employeeIds.some(id=>!names.has(id)))
  const employeeOptions=people.map(person=>({value:person.id,label:fullName(person)}))
  return <section className="dashboard-panel employee-register-panel employee-registry-tools personnel-documents-registry" aria-label="Реєстр кадрових документів">
    <header className="employee-group-heading journal-registry-heading"><h2>Реєстр кадрових документів</h2><span>{!rows && !current?.error ? <Skeleton className="skeleton-line-caption"/> : countLabel}</span></header>
    <div className="aid-toolbar registry-tools-toolbar">
      <SearchField label="Пошук кадрових документів" placeholder="Номер, назва або працівник" value={filters.query} onChange={query=>setFilters(value=>({...value,query}))}/>
      <button type="button" className={`secondary-button aid-filter-toggle${open?' expanded':''}`} aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(value=>!value)} tabIndex={-1}><SlidersHorizontal size={18} aria-hidden="true"/>Фільтри{count>0&&<span className="aid-filter-count">{count}</span>}</button>
      <button type="button" className="secondary-button aid-filter-reset" disabled={!filtered} onClick={reset} tabIndex={-1}><FilterX size={17} aria-hidden="true"/>Очистити фільтри</button>
      <button type="button" className="primary-button" data-document-focus-target onClick={onCreate} tabIndex={-1}><Plus size={17} aria-hidden="true"/>Додати документ</button>
    </div>
    <RegistryFilterPanel id={panelId} open={open} animated>
      <div className="aid-filter-grid registry-filter-grid">
        {([{key:'kind',label:'Вид документа',options:documentKindOptions},{key:'year',label:'Календарний рік',options:years.map(value=>({value,label:value}))},
          {key:'employee',label:'Працівник',options:employeeOptions}] as const).map(field=><div className="employee-field" key={field.key}><span>{field.label}</span><Select label={field.label} value={filters[field.key]} options={[{value:'',label:'Усі'},...field.options]} searchable={field.key==='employee'} advanceOnSelect={false} onChange={value=>setFilters(current=>({...current,[field.key]:value}))}/></div>)}
      </div>
    </RegistryFilterPanel>
    {missingLinks&&<Alert variant="warning" action={<button type="button" onClick={()=>setRetry(value=>value+1)} tabIndex={-1}>Оновити відомості</button>}>Відомості про окремих пов’язаних працівників недоступні. Зв’язки не видалено.</Alert>}
    <DictionaryTable label="Кадрові документи" className="personnel-documents-table journal-documents-table" filtered={filtered}
      columns={[{...sortable('issuedOn','Дата'),width:'9.5%',className:'document-date'},{...sortable('number','Номер'),width:'10.5%',className:'document-number'},
        {...sortable('kind','Вид документа'),width:'14.5%',className:'document-kind'},{...sortable('title','Назва документа'),width:'38%',className:'document-title'},
        {label:'Працівник',width:'22%',className:'document-person'},{label:'Дії',width:'120px',className:'employee-actions-heading'}]}
      loading={!rows&&!current?.error} empty={!visible.length?tableEmpty:undefined} error={current?.error} onRetry={()=>setRetry(value=>value+1)}>
      {visible.map(row=>{
        const linkedNames=row.employeeIds.map(id=>names.get(id)??'Працівник недоступний')
        const employeeLabel=linkedNames.length>1?'Кілька працівників':linkedNames[0]??'Загальний документ'
        const fullKind=row.kind==='other'?row.customKind||'Інший документ':compactKindLabels[row.kind]
        return <tr key={row.id}>
          <td className="document-date">{formatDate(row.issuedOn)}</td>
          <td className="document-number" title={row.number}>{row.number}</td>
          <td className="document-kind" title={fullKind}>{fullKind}</td>
          <td className="document-title" title={row.title}>{row.title}</td>
          <td className="document-person" title={linkedNames.length>1?linkedNames.join(', '):employeeLabel}>{employeeLabel}</td>
          <td className="employee-actions-cell"><DocumentRowActions id={row.id} number={row.number} onOpen={onOpen}/></td>
        </tr>
      })}
    </DictionaryTable>
  </section>
}
