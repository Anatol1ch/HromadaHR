import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Ban, CircleAlert, Eye, FilterX, ListRestart, Pencil, Plus, SlidersHorizontal } from 'lucide-react'
import type { LeaveRecord } from '../../../shared/leave'
import type { EmployeeCard } from '../../../shared/personnel'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import { formatDate } from '../../lib/dates'
import DictionaryTable from '../DictionaryTable'
import SearchField from '../SearchField'
import Select from '../Select'
import RegistryFilterPanel from '../RegistryFilterPanel'
import HelpTip from './HelpTip'
import LeaveRecordAction from './LeaveRecordAction'
import LeaveStatus from './LeaveStatus'
import { leaveLabels, leaveGroupOptions, leaveOptions, specialOptions } from './presentation'
import { leaveRecordBelongsToEmployee, recordCountLabel, journalRows, emptyLeaveFilters, contextualLeaveFilters, personName, type LeaveFilters, type LeaveJournalContext, type LeaveSortKey, type RegistrationHistory } from './registry'
import { sortedLeaveYears } from './usage'

export default function LeaveJournal({records,employeeRows=[], navigationGuard,onChanged,onRegister, history, context, onResume, employeeId, active=true, contextReturnLabel = 'Повернутися до оформлення', allowContextActions = false, profilePresentation=false, onOpenEmployee}: {
  active?:boolean; employeeId?: string; records:LeaveRecord[]; employeeRows?:EmployeeCard[]; navigationGuard:RefObject<NavigationGuard>; onChanged:()=>void; onRegister?:()=>void;
  history: RegistrationHistory; context: LeaveJournalContext | null; onResume: () => void; contextReturnLabel?: string; allowContextActions?: boolean; profilePresentation?:boolean
  onOpenEmployee?:(employeeId:string)=>void
}) {
  const panelId=useId()
  const [normalFilters,setNormalFilters]=useState(emptyLeaveFilters)
  const [normalOpen,setNormalOpen]=useState(false)
  const [contextView,setContextView]=useState<{ source: LeaveJournalContext; filters: LeaveFilters; open: boolean; previewId?: string }>()
  const view = context && (contextView?.source === context ? contextView : { source: context, filters: contextualLeaveFilters(context), open: true })
  const filters = view ? view.filters : normalFilters
  const open = view ? view.open : normalOpen
  const resumeButton = useRef<HTMLButtonElement>(null)
  const globalJournal = !profilePresentation && !employeeId && !context
  function setFilters(update: (current: LeaveFilters) => LeaveFilters) {
    if (view) setContextView({ ...view, filters: update(view.filters) })
    else setNormalFilters(update)
  }
  useEffect(() => { if (context) resumeButton.current?.focus() }, [context])
  const [sort,setSort]=useState<{key:LeaveSortKey;direction:'asc'|'desc'}>({key:'startDate',direction:'desc'})
  const [action,setAction]=useState<{id:string;kind:'view'|'edit'|'cancel'}|null>(null)
  useEffect(()=>{if(!active){setAction(null);setContextView(undefined)}},[active])
  const scopedRecords = records.filter(record => leaveRecordBelongsToEmployee(record, employeeId))
  const visible=journalRows(scopedRecords,employeeRows,filters,sort.key,sort.direction,!!context || !!employeeId,globalJournal)
  const people=new Map(employeeRows.map(person=>[person.id,person]))
  const count=Object.entries(filters).filter(([key,value])=>key!=='query'&&(!employeeId || !['employee','department','position'].includes(key))&&value).length
  const calendarYears=sortedLeaveYears(context || employeeId
    ? [context?.year ?? '', ...scopedRecords.map(record => record.startDate.slice(0,4))].filter(Boolean)
    : scopedRecords.flatMap(record=>Array.from({length:Number(record.endDate.slice(0,4))-Number(record.startDate.slice(0,4))+1},(_,i)=>String(Number(record.startDate.slice(0,4))+i))))
  const fields: {key:keyof typeof filters;label:string;options:{value:string;label:string}[]}[]=globalJournal ? [
    {key:'employee',label:'Працівник',options:employeeRows.map(person=>({value:person.id,label:personName(person)}))},
    {key:'department',label:'Підрозділ',options:[...new Map(employeeRows.map(person=>[person.department.id,{value:person.department.id,label:person.department.name}])).values()]},
    {key:'type',label:'Вид відпустки',options:leaveOptions},
    {key:'year',label:'Календарний рік',options:calendarYears.map(value=>({value,label:value}))},
    {key:'status',label:'Статус',options:[{value:'active',label:'Зареєстровано'},{value:'cancelled',label:'Скасовано'}]},
  ] : [
    {key:'department',label:'Підрозділ',options:[...new Map(employeeRows.map(person=>[person.department.id,{value:person.department.id,label:person.department.name}])).values()]},
    {key:'position',label:'Посада',options:[...new Map(employeeRows.map(person=>[person.position.id,{value:person.position.id,label:person.position.name}])).values()]},
    {key:'employee',label:'Працівник',options:employeeRows.map(person=>({value:person.id,label:personName(person)}))},
    {key:'type',label:'Вид відпустки',options:context || employeeId ? [...leaveGroupOptions, ...specialOptions] : leaveGroupOptions},
    {key:'year',label:context || employeeId ? 'Рік початку' : 'Календарний рік',options:calendarYears.map(value=>({value,label:value}))},
    {key:'status',label:'Статус',options:[{value:'active',label:'Зареєстровано'},{value:'cancelled',label:'Скасовано'}]},
  ]
  const allColumns:{key:LeaveSortKey;label:string}[]=[{key:'name',label:'Працівник'},{key:'department',label:'Підрозділ'},{key:'position',label:'Посада'},{key:'type',label:'Вид відпустки'},{key:'startDate',label:'Початок'},{key:'endDate',label:'Завершення'},{key:'days',label:'Днів'}]
  const columns = employeeId ? allColumns.filter(column => !['name','department','position'].includes(column.key)) : allColumns
  const visibleFields = employeeId ? fields.filter(field => !['employee','department','position'].includes(field.key)) : fields
  const filtered=!!count||!!filters.query.trim()
  const countLabel=recordCountLabel(visible.length,scopedRecords.length,filtered)
  function sortable(key:LeaveSortKey,label:string){return {sort:sort.key===key?(sort.direction==='asc'?'ascending' as const:'descending' as const):undefined,label:<button type="button" className="registry-sort-button" onClick={()=>setSort({key,direction:sort.key===key&&sort.direction==='asc'?'desc':'asc'})} tabIndex={-1}><span>{label}</span><span aria-hidden="true">{sort.key===key?(sort.direction==='asc'?'↑':'↓'):'↕'}</span></button>}}
  const actionColumn={label:'Дії',className:'employee-actions-heading'}
  const tableColumns=globalJournal ? [
    {...sortable('name','Працівник'),width:'190px',className:'leave-global-person'},
    {...sortable('type','Вид відпустки'),width:'190px',className:'leave-global-type'},
    {...sortable('startDate','Період'),width:'218px',className:'leave-journal-period'},
    {...sortable('days','Днів'),width:'66px',className:'leave-journal-days'},
    {label:'Номер розпорядження',width:'150px',className:'leave-global-order-number'},
    {label:'Дата розпорядження',width:'134px',className:'leave-global-order-date'},
    {...sortable('status','Статус'),width:'126px',className:'leave-journal-status'},
    {...actionColumn,width:'116px'},
  ] : [
    ...columns.map(column=>({...sortable(column.key,column.label),className:column.key==='type'?'leave-journal-type':column.key==='startDate'||column.key==='endDate'?'leave-journal-date':column.key==='days'?'leave-journal-days':undefined})),
    {label:'Розпорядження',className:'leave-journal-order'},
    {...sortable('status','Статус'),className:'leave-journal-status'},
    actionColumn,
  ]
  const tableRows=visible.map(record=>{
    const person=people.get(record.employeeId)
    const fullPersonName=person?personName(person):'Працівник недоступний'
    const controls=<div className="registry-row-actions">
      <HelpTip label="Переглянути відпустку" text="Переглянути" icon={<Eye size={17}/>} onClick={()=>view ? setContextView({ ...view, previewId: record.id }) : setAction({id:record.id,kind:'view'})}/>
      {(!context||allowContextActions)&&record.status==='active'&&<><HelpTip label="Редагувати відпустку" text="Редагувати" icon={<Pencil size={16}/>} onClick={()=>setAction({id:record.id,kind:'edit'})}/><HelpTip label="Скасувати реєстрацію" text="Скасувати реєстрацію" icon={<Ban size={16}/>} onClick={()=>setAction({id:record.id,kind:'cancel'})}/></>}
    </div>
    if(globalJournal) return <tr key={record.id} className={record.status==='cancelled'?'leave-cancelled-row':''}>
      <td className="leave-global-person" title={fullPersonName}>{person&&onOpenEmployee
        ? <button type="button" className="leave-journal-person-link" title={`Відкрити відпустки працівника ${fullPersonName}`} onClick={()=>onOpenEmployee(person.id)} tabIndex={-1}>{fullPersonName}</button>
        : fullPersonName}</td>
      <td className="leave-global-type" title={leaveLabels[record.leaveType]}><span className="leave-global-type-label">{leaveLabels[record.leaveType]}</span>{record.allocationWarning&&<span className="leave-journal-warning" aria-label="Розподіл потребує перевірки" title="Розподіл потребує перевірки"><CircleAlert size={15} aria-hidden="true"/></span>}</td>
      <td className="leave-journal-period">{formatDate(record.startDate)} – {formatDate(record.endDate)}</td>
      <td className="leave-journal-days">{record.usedDays}</td>
      <td className="leave-global-order-number" title={record.orderNumber??undefined}>{record.orderNumber||'—'}</td>
      <td className="leave-global-order-date">{record.orderDate?formatDate(record.orderDate):'—'}</td>
      <td className="leave-journal-status"><LeaveStatus status={record.status}/></td>
      <td className="employee-actions-cell">{controls}</td>
    </tr>
    return <tr key={record.id} className={record.status==='cancelled'?'leave-cancelled-row':''}>
      {!employeeId && <><td><strong className="employee-name">{person?personName(person):'Не зазначено'}</strong></td><td>{person?.department.name??'Не зазначено'}</td><td>{person?.position.name??'Не зазначено'}</td></>}
      <td className="leave-journal-type">{leaveLabels[record.leaveType]}{record.allocationWarning&&<small role="status">Розподіл потребує перевірки</small>}</td><td className="leave-journal-date">{formatDate(record.startDate)}</td><td className="leave-journal-date">{formatDate(record.endDate)}</td><td className="leave-journal-days">{record.usedDays}</td><td className="leave-journal-order">{record.orderNumber??'Не зазначено'}{record.orderDate&&<small>{formatDate(record.orderDate)}</small>}</td><td className="leave-journal-status">{record.status==='active'?'Зареєстровано':'Скасовано'}</td>
      <td className="employee-actions-cell">{controls}</td>
    </tr>
  })
  const tableEmpty=globalJournal?(filtered?'За обраними умовами відпусток не знайдено.':'Відпусток ще не зареєстровано.'):'Зареєстрованих відпусток не знайдено.'
  const table=<DictionaryTable label={employeeId ? 'Історія відпусток' : 'Журнал відпусток'} className={`hr-employee-table leave-register-table${globalJournal?' leave-global-table':''}`}
    filtered={filtered} columns={tableColumns} empty={globalJournal&&history.loading?'Завантаження журналу…':visible.length?undefined:tableEmpty}
    loading={globalJournal&&history.loading} error={globalJournal?history.error||undefined:undefined} onRetry={globalJournal?history.retry:undefined}>
    {tableRows}
  </DictionaryTable>
  const filterPanel=<RegistryFilterPanel id={panelId} open={open} animated={profilePresentation||globalJournal}>
    <div className={`aid-filter-grid${profilePresentation||globalJournal?' registry-filter-grid':''}`}>
      {visibleFields.map(field=><div key={field.key} className="employee-field"><span>{field.label}</span><Select label={field.label} searchable={field.key==='employee'} value={filters[field.key]} options={[{value:'',label:'Усі'},...field.options]} advanceOnSelect={false} onChange={value=>setFilters(current=>({...current,[field.key]:value}))}/></div>)}
    </div>
  </RegistryFilterPanel>
  const toolbar=<div className={`aid-toolbar${profilePresentation||globalJournal ? ' registry-tools-toolbar' : ''}`}>
    <SearchField label={employeeId ? 'Пошук за розпорядженням' : 'Пошук за ПІБ або розпорядженням'} placeholder={employeeId ? 'Номер розпорядження' : 'ПІБ або номер розпорядження'} value={filters.query} onChange={query=>setFilters(current=>({...current,query}))}/>
    <button type="button" className={`secondary-button aid-filter-toggle${open?' expanded':''}`} aria-expanded={open} aria-controls={panelId} onClick={()=>view ? setContextView({ ...view, open: !open }) : setNormalOpen(!open)} tabIndex={-1}><SlidersHorizontal size={18}/>Фільтри{count>0&&<span className="aid-filter-count">{count}</span>}</button>
    <button type="button" className="secondary-button aid-filter-reset" disabled={!count&&!filters.query} onClick={()=>setFilters(() => emptyLeaveFilters)} tabIndex={-1}><FilterX size={17}/>Очистити фільтри</button>
    <button type="button" className="secondary-button aid-sort-reset" disabled={sort.key==='startDate'&&sort.direction==='desc'} onClick={()=>setSort({key:'startDate',direction:'desc'})} tabIndex={-1}><ListRestart size={17}/>Скинути сортування</button>
    {context ? <button ref={resumeButton} type="button" className="primary-button" onClick={onResume} tabIndex={-1}>{contextReturnLabel}</button>
      : onRegister&&<button type="button" className="primary-button" onClick={onRegister} tabIndex={-1}><Plus size={18}/>Зареєструвати відпустку</button>}
  </div>
  const actionOverlays=<>
    {active&&action&&<LeaveRecordAction key={action.id+action.kind} {...action} expectedEmployeeId={employeeId} navigationGuard={navigationGuard} onClose={()=>setAction(null)} onChanged={onChanged} history={history}/>}
    {active&&view?.previewId && <LeaveRecordAction key={view.previewId + '-context'} id={view.previewId} kind="view" expectedEmployeeId={employeeId} navigationGuard={navigationGuard}
      onClose={() => setContextView({ ...view, previewId: undefined })} onChanged={onChanged} history={history}/>}
  </>
  if(globalJournal) return <section className="leave-registry leave-registry-global">
    <section className="dashboard-panel employee-register-panel employee-registry-tools leave-global-panel" aria-label="Журнал відпусток">
      <header className="employee-group-heading journal-registry-heading"><h2>Журнал відпусток</h2><span>{history.error?'Дані недоступні':history.loading?'Завантаження…':countLabel}</span></header>
      {toolbar}
      {filterPanel}
      {table}
    </section>
    {actionOverlays}
  </section>
  return <section className={`leave-registry${profilePresentation?' leave-registry-profile':''}`}>
    <div className={profilePresentation?'dashboard-panel leave-history-workspace':'leave-journal-layout'}>
      <section className={`dashboard-panel aid-registry-panel employee-registry-tools${profilePresentation?' leave-history-combined':''}`}>
        {profilePresentation&&!history.error&&!history.loading&&<header className="employee-group-heading"><h2>Історія відпусток</h2><span>{countLabel}</span></header>}
        {toolbar}{filterPanel}
      </section>
      {!history.error && !history.loading && <section className={`${profilePresentation?'leave-history-records':'dashboard-panel employee-register-panel'}`} aria-busy={history.loading || undefined}>
        {!profilePresentation&&<header className="employee-group-heading"><h2>{employeeId ? 'Історія відпусток' : 'Журнал відпусток'}</h2><span>{countLabel}</span></header>}
        {table}
      </section>}
    </div>
    {actionOverlays}
  </section>
}
