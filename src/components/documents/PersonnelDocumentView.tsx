import { CalendarDays, FileText, History, MessageSquareText, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PersonnelDocumentSummary } from '../../../shared/documents'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName } from '../../employees/model'
import { formatDate, formatDateTime } from '../../lib/dates'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import { kindLabel } from './model'

function DocumentMetric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <div className="document-view-metric"><Icon size={18} aria-hidden="true"/><dl><InfoItem label={label} value={value}/></dl></div>
}

export function DocumentIdentity({ record }: { record: PersonnelDocumentSummary }) {
  return <InfoSection className="document-view-section" title={kindLabel(record)} icon={<FileText size={17}/>}>
    <div className="document-view-title"><dl><InfoItem label="Назва документа" value={record.title}/></dl></div>
    <div className="document-view-metrics">
      <DocumentMetric icon={FileText} label="Номер документа" value={record.number}/>
      <DocumentMetric icon={CalendarDays} label="Дата документа" value={formatDate(record.issuedOn)}/>
    </div>
  </InfoSection>
}

export default function PersonnelDocumentView({ record, people }: { record: PersonnelDocumentSummary & { note?: string | null }; people: EmployeeCard[] }) {
  return <div className="personnel-document-card">
    <DocumentIdentity record={record}/>
    <InfoSection className="document-view-section" title="Працівник" icon={<UserRound size={17}/>}>
      {record.employeeIds.length ? <>
        {record.employeeIds.map(id => {
          const person = people.find(item => item.id === id)
          return <div className="document-view-employee" key={id}>
            <dl><InfoItem label="Працівник" value={person ? fullName(person) : 'Працівник недоступний'}/></dl>
            {person && <dl className="document-view-employee-details">
              <InfoItem label="Підрозділ" value={person.department.name}/><InfoItem label="Посада" value={person.position.name}/>
            </dl>}
          </div>
        })}
        <p className="document-view-hint">Посада та підрозділ за поточними кадровими відомостями.</p>
      </> : <div className="document-view-title"><strong>Загальний документ</strong><p>Не прив'язаний до конкретного працівника.</p></div>}
    </InfoSection>
    {record.note && <InfoSection className="document-view-section" title="Примітка" icon={<MessageSquareText size={17}/>}>
      <p className="document-view-note">{record.note}</p>
    </InfoSection>}
    <InfoSection className="document-view-section" title="Відомості реєстру" icon={<History size={17}/>}>
      <div className="document-view-metrics">
        <DocumentMetric icon={CalendarDays} label="Створено" value={formatDateTime(record.createdAt)}/>
        <DocumentMetric icon={History} label="Остання зміна" value={formatDateTime(record.updatedAt)}/>
      </div>
    </InfoSection>
  </div>
}
