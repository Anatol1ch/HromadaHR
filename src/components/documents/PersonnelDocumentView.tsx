import { CalendarDays, FileText, MessageSquareText, UserRound, UsersRound } from 'lucide-react'
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { PersonnelDocumentSummary } from '../../../shared/documents'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName } from '../../employees/model'
import { formatDate } from '../../lib/dates'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import { kindLabel } from './model'

function DocumentMetric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <div className="document-view-metric"><Icon size={18} aria-hidden="true"/><dl><InfoItem label={label} value={value}/></dl></div>
}

export function DocumentIdentity({ record, children }: { record: PersonnelDocumentSummary; children?: ReactNode }) {
  return <InfoSection className="document-view-section" title={kindLabel(record)} icon={<FileText size={17}/>}>
    <div className="document-view-title"><dl><InfoItem label="Назва документа" value={record.title}/></dl></div>
    <div className="document-view-metrics">
      <DocumentMetric icon={FileText} label="Номер документа" value={record.number}/>
      <DocumentMetric icon={CalendarDays} label="Дата документа" value={formatDate(record.issuedOn)}/>
    </div>
    {children}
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
              <InfoItem label="Поточний підрозділ" value={person.department.name}/><InfoItem label="Поточна посада" value={person.position.name}/>
            </dl>}
          </div>
        })}
      </> : <GeneralDocument/>}
    </InfoSection>
    {record.note && <InfoSection className="document-view-section" title="Примітка" icon={<MessageSquareText size={17}/>}>
      <p className="document-view-note">{record.note}</p>
    </InfoSection>}
  </div>
}

function GeneralDocument({ compact = false }: { compact?: boolean }) {
  return <div className="document-view-general">
    <span className="document-general-icon"><UsersRound size={19} aria-hidden="true"/></span>
    <strong>Загальний документ</strong>
    {!compact && <span>Без прив’язки до конкретного працівника</span>}
  </div>
}

/** Compact association for identifying a record before deletion. */
export function DocumentAssociation({ record, people }: { record: PersonnelDocumentSummary; people: EmployeeCard[] }) {
  if (!record.employeeIds.length) return <GeneralDocument compact/>
  return <div className="document-view-association">
    <UserRound size={18} aria-hidden="true"/>
    <span>Працівник</span>
    {record.employeeIds.map(id => {
      const person = people.find(item => item.id === id)
      return <strong key={id}>{person ? fullName(person) : 'Працівник недоступний'}</strong>
    })}
  </div>
}
