import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Allowance, CurrentRank, SeniorityOverview } from '../../../shared/seniority-ranks'
import { allowancePercentages } from '../../../shared/seniority-ranks'
import InfoSection from '../InfoSection'
import DateField from '../DateField'
import Select from '../Select'
import Alert from '../Alert'
import ConfirmDialog from '../ConfirmDialog'
import Modal from '../Modal'
import ValidatedInput from '../ValidatedInput'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import { Check, X, Trash2, Percent, BadgePercent, FileText, Award } from 'lucide-react'
import { uncertainIndicatorResult } from './profile-indicators'
import { advanceFormFieldOnEnter, focusFirstInvalid } from '../../lib/keyboardNavigation'
import { notifySystemToast } from '../SystemToastHost'
import { parseDateInput, todayIsoDate } from '../../lib/dates'
import { personnelMessage } from '../../employees/model'
import { rankOriginLabels, legacyRankOriginLabels, documentTypeOptions, allowanceHireDateDraft, allowanceInput, canSaveAllowanceDraft, canSaveRankDraft, draftFor, rankInput, validateDraft, type Draft, type Kind } from './model'

type Props = {
 kind: Kind; row: SeniorityOverview; navigationGuard: RefObject<NavigationGuard>
 onClose: () => void; returnFocus?:HTMLElement|null
 onSaved: (kind: Kind, value: Allowance | CurrentRank | null) => void
}
export default function IndicatorEditor({ kind, row, navigationGuard, onClose, onSaved,returnFocus }: Props) {
 const value = kind === 'allowance' ? row.allowance : row.rank
 const employeeId = row.employee.id
 const inFlight = useRef(false)
 const [busy,onBusy] = useState(false)
 const title = kind === 'allowance' ? (value ? 'Редагувати надбавку за вислугу' : 'Внести надбавку за вислугу') : (value ? 'Редагувати поточний ранг' : 'Внести поточний ранг')
 const [initial,setInitial]=useState(()=>draftFor(value))
 const [draft,setDraft]=useState(initial)
 const [dates,setDates]=useState(()=>dateValues(initial))
 const [errors,setErrors]=useState<Partial<Record<keyof Draft,string>>>({})
 const [error,setError]=useState('')
 const [clearing,setClearing]=useState(false)
 const [useHireDate,setUseHireDate]=useState(false)
 const form=useRef<HTMLFormElement>(null), owner=useRef<HTMLDivElement>(null), alive=useRef(true)
 const id=useId()
 const dirty= JSON.stringify(initial)!==JSON.stringify(draft)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 const requestClose=useUnsavedChanges(dirty,inFlight,navigationGuard,owner)
 function dateValues(v: Draft) { return { assignedOn:parseDateInput(v.assignedOn)??'', effectiveOn:parseDateInput(v.effectiveOn)??'', documentDate:parseDateInput(v.documentDate)??'', reviewAnchorOn:parseDateInput(v.reviewAnchorOn)??'' } }
 function reset(next: Allowance | CurrentRank | null) { const v=draftFor(next);setInitial(v);setDraft(v);setDates(dateValues(v));setUseHireDate(false);setErrors({});setError('') }
 function change(key: keyof Draft, text: string) { setDraft(v=>({...v,[key]:text}));setErrors(v=>({...v,[key]:undefined}));if((kind==='allowance'&&key==='effectiveOn')||(kind==='rank'&&key==='assignedOn'))setUseHireDate(false);if(kind==='allowance'&&key==='status'&&text!=='confirmed')setUseHireDate(false) }
 async function mutate(clear=false) {
  if(inFlight.current) return
  if(!clear&&(kind==='allowance'?!canSaveAllowanceDraft(draft,dirty,busy):!canSaveRankDraft(draft,dirty,busy)))return
  if(!clear) {
   const next=validateDraft(kind,draft);setErrors(next)
   if(Object.keys(next).length) {setError('Перевірте позначені поля.');requestAnimationFrame(()=>{if(form.current)focusFirstInvalid(form.current)});return}
   if(!form.current?.checkValidity()) {form.current?.reportValidity();return}
  }
  inFlight.current=true;onBusy(true);setError('')
  try {
   const api=window.hromadaHR.seniorityRanks
   const result=clear ? await (kind==='allowance'?api.clearAllowance(employeeId):api.clearRank(employeeId)) : await (kind==='allowance'?api.saveAllowance(employeeId,allowanceInput(draft)):api.saveRank(employeeId,rankInput(draft)))
   if(!alive.current) return
   if(!result.ok) {setError(uncertainIndicatorResult(result.error.code)?'Не вдалося підтвердити результат операції. Чернетку збережено; перечитайте дані перед повторною спробою.':personnelMessage(result.error.code));return}
   reset(result.data);setClearing(false);onSaved(kind,result.data)
   notifySystemToast('success',clear?'Відомості очищено':'Відомості збережено',title)
  } catch {if(alive.current)setError('Не вдалося підтвердити результат операції. Чернетку збережено; перевірте дані перед повторною спробою.')}
  finally {inFlight.current=false;if(alive.current)onBusy(false)}
 }
 function field(key: keyof Draft, label: string, control: ReactNode, required=false) {
  return <div className="recipient-field employee-field"><label htmlFor={id+key}>{label}{required&&<span aria-hidden="true"> *</span>}</label>{control}</div>
 }
 function date(key: 'assignedOn'|'effectiveOn'|'documentDate'|'reviewAnchorOn',label:string,required=false) {
  return field(key,label,<DateField key={key} id={id+key} value={dates[key]} initialDraft={draft[key]} required={required} disabled={busy}
   max={key==='assignedOn'||key==='effectiveOn'||key==='reviewAnchorOn'?todayIsoDate():undefined} error={errors[key]}
   onDraftChange={v=>change(key,v)} onChange={v=>{setDates(current=>({...current,[key]:v}));if((kind==='allowance'&&key==='effectiveOn')||(kind==='rank'&&key==='assignedOn'))setUseHireDate(false)}}/>,required)
 }
 function text(key: 'documentType'|'documentNumber', label: string, max: number) {
  return field(key,label,<><ValidatedInput id={id+key} value={draft[key]} maxLength={max} disabled={busy}
   aria-invalid={!!errors[key]} aria-describedby={errors[key]?id+key+'-error':undefined} onChange={e=>change(key,e.target.value)}/>
   {errors[key]&&<span className="field-error" id={id+key+'-error'}>{errors[key]}</span>}</>)
 }
 function select(key: 'status'|'percentage'|'rank'|'documentType'|'origin',label:string,options:{value:string;label:string}[],required=false) {
  return <div className="recipient-field employee-field"><span>{label}{required?' *':''}</span>
   <Select label={label} value={draft[key]} options={options} required={required} disabled={busy} onChange={v=>change(key,v)} error={errors[key]}/>
  </div>
 }
 const applicable=kind==='rank'||draft.status==='confirmed'
 const allowanceHireDate=allowanceHireDateDraft(row.employee.hireDate)
 const close=()=>requestClose(onClose)
 const footer=<div className="employee-form-footer">
  {error&&!clearing&&<Alert variant="error">{error}</Alert>}
  <div className="seniority-footer-actions">
   {value&&<button type="button" className="secondary-button danger-action" disabled={busy} onClick={()=>{setError('');setClearing(true)}} tabIndex={-1}><Trash2 size={17} aria-hidden="true"/>Очистити показник</button>}
   <div className="employee-form-actions">
     <button type="button" className="secondary-button" disabled={busy} onClick={()=>requestClose(onClose)} tabIndex={-1}><X size={17} aria-hidden="true"/>Скасувати</button>
     <button type="submit" form={id} className="primary-button" disabled={kind==='allowance'?!canSaveAllowanceDraft(draft,dirty,busy):!canSaveRankDraft(draft,dirty,busy)} aria-busy={busy}><Check size={17} aria-hidden="true"/>{busy?'Збереження…':kind==='allowance'?'Зберегти надбавку':'Зберегти ранг'}</button>
   </div>
  </div>
 </div>
 return <Modal title={title} headerIcon={kind==='allowance'?<Percent size={21} aria-hidden="true"/>:<Award size={21} aria-hidden="true"/>} returnFocus={returnFocus} size="large" className={`employee-form-modal seniority-modal${kind==='allowance'?' allowance-indicator-modal':''}`} busy={busy} onClose={close} footer={footer}>
  <div ref={owner} className="employee-card">
    <form id={id} ref={form} noValidate className="employee-form" aria-busy={busy} onKeyDown={advanceFormFieldOnEnter} onSubmit={e=>{e.preventDefault();void mutate()}}>
     <InfoSection title={kind==='allowance'?'Відомості про надбавку':'Відомості про ранг'} icon={kind==='allowance'?<BadgePercent size={18}/>:<Award size={18}/>}>
      <fieldset className="recipient-fieldset" disabled={busy}><div className={`employee-form-grid${kind==='allowance'?' allowance-fields':' rank-fields'}`}>
       {kind==='allowance'?<>
        {select('status','Статус',[{value:'confirmed',label:'Підтверджено'},{value:'not_applicable',label:'Не застосовується'}])}
        {applicable&&select('percentage','Відсоток',allowancePercentages.map(n=>({value:String(n),label:`${n}%`})),true)}
        {applicable&&date('effectiveOn','Дата початку дії',true)}
       </>:<>
        {select('rank','Номер рангу',Array.from({length:15},(_,i)=>({value:String(i+1),label:`${i+1} ранг`})),true)}
        {date('assignedOn','Дата присвоєння',true)}
        {select('origin','Походження рангу',[...(Object.hasOwn(legacyRankOriginLabels,draft.origin)?[{value:draft.origin,label:`${legacyRankOriginLabels[draft.origin]} — потрібно переглянути`}]:[]),...Object.entries(rankOriginLabels).map(([value,label])=>({value,label}))],true)}
       </>}
      </div></fieldset>
      {kind==='rank'&&<div className="seniority-date-option rank-hire-date-option">
       <button type="button" className="seniority-switch" role="switch" aria-checked={useHireDate} aria-labelledby={id+'-rank-hire-label'} aria-describedby={id+'-rank-hire-hint'} disabled={busy||!allowanceHireDate} onClick={()=>{const next=!useHireDate;setUseHireDate(next);if(next&&allowanceHireDate){setDraft(current=>({...current,assignedOn:allowanceHireDate}));setErrors(current=>({...current,assignedOn:undefined}));setDates(current=>({...current,assignedOn:parseDateInput(allowanceHireDate)??''}))}}}><span aria-hidden="true"/></button>
       <div><span id={id+'-rank-hire-label'}>Підставити дату прийняття як дату присвоєння рангу</span><span className="visually-hidden" id={id+'-rank-hire-hint'}>Перемикач лише заповнює поле; зв’язок між датами не зберігається.</span></div>
      </div>}
      {kind==='rank'&&Object.hasOwn(legacyRankOriginLabels,draft.origin)&&<Alert variant="warning">Збережене походження «{legacyRankOriginLabels[draft.origin]}» потребує перегляду. Виберіть актуальний варіант перед збереженням; запис не перекласифіковано.</Alert>}
      {kind==='rank'&&(draft.origin==='oms_retained'||draft.origin==='civil_service_equivalence')&&<div className="employee-form-grid rank-origin-grid">
       {date('reviewAnchorOn','Опорна дата для контрольного строку')}
      </div>}
      {kind==='allowance'&&applicable&&<div className="seniority-date-option allowance-hire-date-option">
       <button type="button" className="seniority-switch" role="switch" aria-checked={useHireDate} aria-labelledby={id+'-hire-date-label'} aria-describedby={id+'-hire-date-hint'} disabled={busy||!allowanceHireDate} onClick={()=>{const next=!useHireDate;setUseHireDate(next);if(next&&allowanceHireDate){setDraft(current=>({...current,effectiveOn:allowanceHireDate}));setErrors(current=>({...current,effectiveOn:undefined}));setDates(current=>({...current,effectiveOn:parseDateInput(allowanceHireDate)??''}))}}}><span aria-hidden="true"/></button>
       <div><span id={id+'-hire-date-label'}>Підставити дату прийняття як початок дії надбавки</span><span className="visually-hidden" id={id+'-hire-date-hint'}>Перемикач лише заповнює поле; зв’язок між датами не зберігається.</span></div>
      </div>}
     </InfoSection>
     <InfoSection title="Документальна підстава" icon={<FileText size={18}/>}><fieldset className="recipient-fieldset" disabled={busy}><div className="employee-form-grid allowance-document-fields">
      {select('documentType','Тип документа',documentTypeOptions(draft.documentType))}{text('documentNumber','Номер документа',100)}{date('documentDate','Дата документа')}
     </div></fieldset></InfoSection>
    </form>
  </div>
  {clearing&&<ConfirmDialog title={kind==='allowance'?'Очистити надбавку?':'Очистити поточний ранг?'} message="Поточний запис і незбережені зміни цього напряму буде вилучено. Попередня версія не зберігається окремо. Інший показник залишиться без змін." confirmLabel="Очистити" error={error} onCancel={()=>{if(!inFlight.current){setClearing(false);setError('')}}} onConfirm={()=>mutate(true)}/>}
 </Modal>
}
