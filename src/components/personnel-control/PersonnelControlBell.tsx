import { useState } from 'react'
import { Bell } from 'lucide-react'
import Modal from '../Modal'
import Alert from '../Alert'
import DataState from '../DataState'
import type { PersonnelIssue } from '../../../shared/personnel-control'
import type { PersonnelControlModel } from './usePersonnelControl'
import { IssueSummary } from './PersonnelControlOverview'
export default function PersonnelControlBell({model,onOpen,onOverview}:{model:PersonnelControlModel;onOpen:(issue:PersonnelIssue,done:()=>void)=>void;onOverview:(done:()=>void)=>void}) {
 const [open,setOpen]=useState(false)
 const items=model.data?.issues.filter(i=>i.state==='active'&&i.category!=='data_incomplete')??[]
 const count=model.data?.activeCount
 const buttonLabel=model.error?'Кадрові нагадування: дані недоступні':`Кадрові нагадування: ${count===undefined?'завантаження':count}`
 return <><button type="button" className="topbar-icon-button control-bell" aria-label={buttonLabel} aria-haspopup="dialog" aria-expanded={open} onClick={()=>{setOpen(true);void model.refresh()}} tabIndex={-1}>
  <Bell size={20} aria-hidden="true"/>{count!==undefined&&count>0&&<span className="control-bell-count" aria-hidden="true">{count>99?'99+':count}</span>}
 </button>
 {open&&<Modal title="Кадрові нагадування" size="compact" onClose={()=>setOpen(false)} footer={<button type="button" className="primary-button" onClick={()=>onOverview(()=>setOpen(false))}>Усі нагадування</button>}>
  {model.error?<Alert variant="error" action={<button type="button" onClick={()=>void model.refresh()} tabIndex={-1}>Повторити</button>}>{model.error}</Alert>:!model.data?<DataState kind="loading" compact message="Оновлення нагадувань…"/>:items.length?<ul className="control-list">{items.slice(0,5).map(issue=><li key={issue.id} className="control-issue"><IssueSummary issue={issue} onOpen={i=>onOpen(i,()=>setOpen(false))}/></li>)}</ul>:<DataState kind="empty" compact message="Актуальних кадрових питань немає."/>}
 </Modal>}
 </>
}
