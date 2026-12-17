import type { DocumentNavigationIntent } from './navigation'
import { useEffect, useId, useState, type RefObject } from 'react'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import { navigateTabs } from '../../lib/tabNavigation'
import { CalendarDays, FileText } from 'lucide-react'
import LeaveDocumentsJournal from './LeaveDocumentsJournal'
import PersonnelDocumentsPanel from './PersonnelDocumentsPanel'

export default function DocumentsWorkspace({navigationGuard,initialIntent,onOpenEmployeeLeave}:{navigationGuard:RefObject<NavigationGuard>;initialIntent?:DocumentNavigationIntent;onOpenEmployeeLeave:(employeeId:string)=>void}) {
  const [view,setView]=useState<'documents'|'leave'>('leave')
  const id=useId()
  useEffect(()=>{if(initialIntent)setView('documents')},[initialIntent])
  return <div className="page-transition documents-workspace">
    <header className="page-heading"><div><h1 tabIndex={-1}>Журнали</h1></div></header>
    <nav className="settings-section-nav" role="tablist" aria-label="Журнали" onKeyDown={navigateTabs}>
      {([{value:'leave',label:'Відпустки',icon:CalendarDays},{value:'documents',label:'Кадрові документи',icon:FileText}] as const).map(tab=>{const Icon=tab.icon;return <button type="button" key={tab.value} role="tab" id={id+tab.value}
        aria-selected={view===tab.value} tabIndex={-1} aria-controls={id+tab.value+'-panel'} className={'settings-section-current'+(view===tab.value?' is-selected':'')}
        onClick={()=>{if(view!==tab.value)navigationGuard.current(()=>setView(tab.value))}}><Icon size={17} aria-hidden="true"/><span>{tab.label}</span></button>})}
    </nav>
    <div role="tabpanel" id={id+'documents-panel'} aria-labelledby={id+'documents'} hidden={view!=='documents'} inert={view!=='documents'}>
      <PersonnelDocumentsPanel initialIntent={initialIntent} active={view==='documents'} navigationGuard={navigationGuard}/>
    </div>
    <div role="tabpanel" id={id+'leave-panel'} aria-labelledby={id+'leave'} hidden={view!=='leave'} inert={view!=='leave'}>
      <LeaveDocumentsJournal active={view==='leave'} navigationGuard={navigationGuard} onOpenEmployeeLeave={onOpenEmployeeLeave}/>
    </div>
  </div>
}
