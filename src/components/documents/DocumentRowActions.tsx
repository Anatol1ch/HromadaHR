import { Eye, Pencil, Trash2 } from 'lucide-react'
import HelpTip from '../leave/HelpTip'
import type { DocumentActionKind } from './PersonnelDocumentAction'

export default function DocumentRowActions({ id, number, onOpen }: {
  id: string; number: string; onOpen: (kind: DocumentActionKind, id: string) => void
}) {
  return <div className="registry-row-actions document-row-actions">
    <HelpTip label={`Переглянути документ № ${number}`} text="Переглянути" icon={<Eye size={17}/>} onClick={() => onOpen('view', id)}/>
    <HelpTip label={`Редагувати документ № ${number}`} text="Редагувати" icon={<Pencil size={17}/>} onClick={() => onOpen('edit', id)}/>
    <HelpTip label={`Видалити запис документа № ${number}`} text="Видалити запис" icon={<Trash2 size={17}/>} onClick={() => onOpen('delete', id)}/>
  </div>
}
