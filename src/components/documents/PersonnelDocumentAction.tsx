import { useEffect, useRef, useState, type RefObject } from 'react'
import { Trash2, TriangleAlert } from 'lucide-react'
import type { PersonnelDocument } from '../../../shared/documents'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName } from '../../employees/model'
import Alert from '../Alert'
import AsyncActionButton from '../AsyncActionButton'
import DataState from '../DataState'
import InfoSection from '../InfoSection'
import Modal from '../Modal'
import { notifySystemToast } from '../SystemToastHost'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import PersonnelDocumentEditor from './PersonnelDocumentEditor'
import PersonnelDocumentView, { DocumentIdentity } from './PersonnelDocumentView'
import { documentMessage } from './model'
import { documentDeletionOutcome, uncertainDocumentResult } from './mutations'

export type DocumentActionKind = 'view' | 'edit' | 'delete' | 'create'
type Operation = { kind: DocumentActionKind; id?: string; opener: HTMLElement | null; sequence: number }

/** One modal operation per context. The registry/profile stays mounted behind it. */
export function usePersonnelDocumentActions({ navigationGuard, onChanged, fallback }: {
  navigationGuard: RefObject<NavigationGuard>; onChanged: () => void; fallback: RefObject<HTMLElement | null>
}) {
  const [operation, setOperation] = useState<Operation | null>(null)
  const sequence = useRef(0)
  function open(kind: DocumentActionKind, id?: string, opener?: HTMLElement) {
    const target = opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    navigationGuard.current(() => setOperation({ kind, id, opener: target, sequence: ++sequence.current }))
  }
  function close() { setOperation(null) }
  function changed() {
    setOperation(null)
    onChanged()
    // A mutation may remove or replace the opening row.
    requestAnimationFrame(() => {
      const root = fallback.current
      const target = root?.querySelector<HTMLElement>('[data-document-focus-target]') ?? root
      target?.focus({ preventScroll: true })
    })
  }
  const dialog = operation && (operation.kind === 'create' || operation.kind === 'edit'
    ? <PersonnelDocumentEditor key={operation.sequence} id={operation.id} navigationGuard={navigationGuard}
        returnFocus={operation.opener} onClose={close} onSaved={changed}/>
    : <DocumentReadAction key={operation.sequence} id={operation.id!} kind={operation.kind}
        returnFocus={operation.opener} onClose={close} onDeleted={changed}/>)
  return { open, dialog }
}

function DocumentReadAction({ id, kind, returnFocus, onClose, onDeleted }: {
  id: string; kind: 'view' | 'delete'; returnFocus: HTMLElement | null; onClose: () => void; onDeleted: () => void
}) {
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState<{ key: string; record?: PersonnelDocument; people?: EmployeeCard[]; error?: string }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [stale, setStale] = useState(false)
  const pending = useRef(false), alive = useRef(false)
  const key = JSON.stringify([id, retry])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    let active = true
    void Promise.all([window.hromadaHR.documents.getDocument(id), window.hromadaHR.personnel.listEmployees()])
      .then(([record, people]) => {
        if (!active) return
        if (!record.ok) { setState({ key, error: documentMessage(record.error.code) }); return }
        if (!people.ok) { setState({ key, error: 'Не вдалося завантажити відомості працівників.' }); return }
        setState({ key, record: record.data, people: people.data })
      }).catch(() => { if (active) setState({ key, error: 'Не вдалося завантажити документ.' }) })
    return () => { active = false }
  }, [id, key])
  const current = state?.key === key ? state : undefined
  const record = current?.record
  function deleted() {
    onDeleted()
    notifySystemToast('success', 'Запис документа видалено', 'Юридичну чинність документа ця дія не змінює.')
  }
  async function verify() {
    const outcome = await documentDeletionOutcome(window.hromadaHR.documents, id, record!.revision)
    if (!alive.current) return
    if (outcome === 'deleted') { deleted(); return }
    if (outcome === 'unavailable') {
      setUncertain(true); setError('Результат видалення ще не підтверджено. Повторіть перевірку.'); return
    }
    setUncertain(false)
    setStale(outcome === 'stale')
    setError(outcome === 'stale' ? documentMessage('STALE_REVISION') :
      'Запис усе ще існує. Видалення не підтверджено; можна повторити дію.')
  }
  async function remove(checkOnly = false) {
    if (pending.current || !record || (!checkOnly && (uncertain || stale))) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (checkOnly) { await verify(); return }
      const result = await window.hromadaHR.documents.deleteDocument(id, record.revision)
      if (!alive.current) return
      if (result.ok) { deleted(); return }
      if (uncertainDocumentResult(result.error.code) || result.error.code === 'NOT_FOUND') {
        setUncertain(true); await verify(); return
      }
      setError(documentMessage(result.error.code))
      if (result.error.code === 'STALE_REVISION') setStale(true)
    } catch {
      if (alive.current) { setUncertain(true); setError('Результат видалення невизначений. Перевірте фактичний запис перед повтором.') }
    } finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  function reload() { if (!pending.current) { setError(''); setStale(false); setUncertain(false); setRetry(v => v + 1) } }
  const title = kind === 'view' ? 'Перегляд документа' : 'Видалення кадрового документа'
  return <Modal title={title} size={kind === 'view' ? 'wide' : 'compact'} className="personnel-document-dialog"
    initialFocus="dialog" busy={busy} onClose={onClose} returnFocus={returnFocus}
    footer={<div className="leave-dialog-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{kind === 'view' ? 'Закрити' : 'Скасувати'}</button>
      {kind === 'delete' && <AsyncActionButton className="danger-button" icon={<Trash2 size={17} aria-hidden="true"/>}
        label="Видалити запис" pendingLabel="Видаляємо…" pending={busy} disabled={!record || uncertain || stale}
        onClick={() => void remove()}/>}
    </div>}>
    {!current ? <DataState kind="loading" message="Завантаження актуального документа…"/> :
      current.error ? <Alert variant="error" action={<button type="button" onClick={reload}>Повторити</button>}>{current.error}</Alert> :
      record && (kind === 'view' ? <PersonnelDocumentView record={record} people={current.people ?? []}/> :
        <div className="document-delete-content">
          <DocumentIdentity record={record}/>
          <p className="document-delete-person">{record.employeeIds.length
            ? record.employeeIds.map(personId => { const person = current.people?.find(p => p.id === personId); return person ? fullName(person) : 'Працівник недоступний' }).join('; ')
            : 'Загальний документ'}</p>
          <InfoSection className="document-delete-effects" title="Наслідки видалення" icon={<TriangleAlert size={17}/>}>
            <p>{record.employeeIds.length
              ? 'Запис буде видалено з реєстру та особових карток пов’язаних працівників. Юридична чинність документа не зміниться.'
              : 'Запис буде видалено з реєстру. Юридична чинність документа не зміниться.'}</p>
          </InfoSection>
        </div>)}
    {error && <Alert variant="error">{error}</Alert>}
    {uncertain && <button type="button" className="secondary-button" disabled={busy} onClick={() => void remove(true)}>Перевірити фактичний результат</button>}
    {stale && <button type="button" className="secondary-button" disabled={busy} onClick={reload}>Перечитати документ</button>}
  </Modal>
}
