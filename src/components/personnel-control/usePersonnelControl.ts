import { createControlRequests } from './requests'
import type { IpcErrorCode } from '../../../shared/ipc'
import { useCallback,useEffect,useRef,useState } from 'react'
import type { ControlOverview,ReminderStateInput } from '../../../shared/personnel-control'
import { todayIsoDate } from '../../lib/dates'
import { personnelMessage } from '../../employees/model'
export function controlError(code:IpcErrorCode) {return code==='STALE_REMINDER'?'Кадрові відомості змінилися. Оновіть огляд і перевірте актуальне питання.':personnelMessage(code)}
/** One renderer snapshot for bell and overview, event invalidation only; late reads cannot overwrite newer ones. */
export default function usePersonnelControl(enabled:boolean) {
 const [data,setData]=useState<ControlOverview|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [requests]=useState(createControlRequests)
 const pending=requests.pending,day=useRef(todayIsoDate()),fresh=useRef(false)
 const refresh=useCallback(async()=>{
  if(!enabled)return
  await requests.read(async(request,lifetime)=>{
   try {
    const result=await window.hromadaHR.personnelControl.getOverview()
    if(!requests.current(request)||!requests.currentLifetime(lifetime))return
    if(result.ok){setData(result.data);setError('');day.current=result.data.calculatedOn;fresh.current=true}
    else {setData(null);setError(controlError(result.error.code));fresh.current=false}
   }catch{if(requests.current(request)&&requests.currentLifetime(lifetime)){setData(null);setError('Не вдалося завантажити кадрові нагадування.');fresh.current=false}}
  })
 },[enabled,requests])
 const ensureFresh=useCallback(()=>{
  if(!fresh.current||day.current!==todayIsoDate()||error)void refresh()
 },[error,refresh])
 useEffect(()=>{
  requests.activate()
  if(!enabled){fresh.current=false;setData(null);return()=>{requests.stop()}}
  // The overview only feeds secondary reminders. Let the workspace paint and
  // keep navigation responsive before issuing this initial read.
  let timer: number | undefined
  const frame = window.requestAnimationFrame(() => {
   timer = window.setTimeout(() => { void refresh() }, 0)
  })
  const invalidate=()=>{fresh.current=false;requests.invalidate();void refresh()}
  const unsubscribe=window.hromadaHR.personnelControl.onChanged(invalidate)
  const checkDay=()=>{if(document.visibilityState!=='hidden'&&day.current!==todayIsoDate())invalidate()}
  window.addEventListener('focus',checkDay);document.addEventListener('visibilitychange',checkDay)
  return()=>{window.cancelAnimationFrame(frame);if(timer!==undefined)window.clearTimeout(timer);requests.stop();unsubscribe();window.removeEventListener('focus',checkDay);document.removeEventListener('visibilitychange',checkDay)}
 },[enabled,refresh,requests])
 const mutate=async(input:ReminderStateInput)=>{
  const revision=requests.beginMutation()
  if(revision===null)return
  const lifetime=requests.lifetime()
  setBusy(true)
  try {
   const result=await window.hromadaHR.personnelControl.setReminderState(input)
   if(!requests.currentLifetime(lifetime))return
   if(!result.ok){setError(controlError(result.error.code));fresh.current=false;requests.invalidate();void refresh();return}
   if(requests.current(revision)){
    requests.acceptMutation();setData(result.data);setError('');day.current=result.data.calculatedOn;fresh.current=true
   }else if(!fresh.current)void refresh()
  }catch{if(requests.currentLifetime(lifetime)){setError('Не вдалося змінити стан нагадування.');fresh.current=false;requests.invalidate();void refresh()}}
  finally{requests.endMutation();if(requests.mounted())setBusy(false)}
 }
 return {data,error,busy,pending,refresh,ensureFresh,mutate}
}
export type PersonnelControlModel=ReturnType<typeof usePersonnelControl>
