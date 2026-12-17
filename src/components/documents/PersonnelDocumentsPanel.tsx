import { useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import PersonnelDocumentsRegistry from './PersonnelDocumentsRegistry'
import { usePersonnelDocumentActions } from './PersonnelDocumentAction'

export default function PersonnelDocumentsPanel({ active, navigationGuard }: {
  active: boolean; navigationGuard: RefObject<NavigationGuard>
}) {
  const [revision, setRevision] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const { open, dialog } = usePersonnelDocumentActions({
    navigationGuard, fallback: root, onChanged: () => setRevision(v => v + 1),
  })
  return <div ref={root} className="personnel-documents-panel" tabIndex={-1}>
    <PersonnelDocumentsRegistry active={active} revision={revision} onOpen={open} onCreate={() => open('create')}/>
    {active && dialog}
  </div>
}
