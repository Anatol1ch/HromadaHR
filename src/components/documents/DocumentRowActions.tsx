import { Eye, Pencil, Trash2 } from 'lucide-react'
import RegistryActionButton from '../RegistryActionButton'
import type { DocumentActionKind } from './PersonnelDocumentAction'

export default function DocumentRowActions({ id, number, onOpen }: {
  id: string; number: string; onOpen: (kind: DocumentActionKind, id: string) => void
}) {
  return <div className="registry-row-actions document-row-actions">
    <RegistryActionButton label={`Переглянути документ № ${number}`} icon={<Eye size={17} aria-hidden="true"/>} onClick={() => onOpen('view', id)}/>
    <RegistryActionButton label={`Редагувати документ № ${number}`} icon={<Pencil size={17} aria-hidden="true"/>} onClick={() => onOpen('edit', id)}/>
    <RegistryActionButton label={`Видалити запис документа № ${number}`} icon={<Trash2 size={17} aria-hidden="true"/>} destructive onClick={() => onOpen('delete', id)}/>
  </div>
}
