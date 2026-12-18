import { useEffect,useRef,useState } from 'react'
import { warningHorizons,type ControlSettings } from '../../../shared/personnel-control'
import Select from '../Select'
import { CalendarClock } from 'lucide-react'
import Alert from '../Alert'
import DataState from '../DataState'
import { controlError } from './usePersonnelControl'
export default function PersonnelControlSettings({onBusyChange}:{onBusyChange:(busy:boolean)=>void}) {
 const [value,setValue]=useState<ControlSettings|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false)
 const pending=useRef(false),alive=useRef(false)
 useEffect(()=>{onBusyChange(busy)},[busy,onBusyChange])
 useEffect(()=>{let active=true;alive.current=true;setValue(null);setError('');window.hromadaHR.personnelControl.getSettings().then(r=>{if(active){if(r.ok)setValue(r.data);else setError(controlError(r.error.code))}}).catch(()=>{if(active)setError('Не вдалося отримати налаштування.')});return()=>{active=false;alive.current=false}},[retry])
 async function save(horizonDays:ControlSettings['horizonDays']) {
  if(pending.current)return
  pending.current=true;setBusy(true);setError('')
  try{const r=await window.hromadaHR.personnelControl.saveSettings({horizonDays});if(alive.current){if(r.ok)setValue(r.data);else setError(controlError(r.error.code))}}
  catch{if(alive.current)setError('Не вдалося зберегти налаштування.')}
  finally{pending.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="settings-section-block">
  <h3>Параметри нагадувань</h3>
  {error&&<Alert variant="error" action={<button type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)} tabIndex={-1}>Повторити</button>}>{error}</Alert>}
  {value?<div className="settings-group"><div className="settings-preference-row">
    <span className="settings-row-icon"><CalendarClock size={19} aria-hidden="true"/></span>
    <span className="settings-row-copy"><strong>Горизонт попередження</strong><small>{busy?'Збереження…':'Зберігається після вибору'}</small></span>
    <Select label="Горизонт попередження" value={String(value.horizonDays)} advanceOnSelect={false} disabled={busy} options={warningHorizons.map(n=>({value:String(n),label:`${n} днів`}))} onChange={v=>void save(Number(v) as ControlSettings['horizonDays'])}/>
  </div></div>:!error&&<DataState kind="loading" compact message="Завантаження налаштувань…"/>}
  <p className="settings-local-note">Строки рекомендаційні. Надбавки, ранги, права та підтверджені дні відпусток автоматично не змінюються.</p>
 </section>
}
