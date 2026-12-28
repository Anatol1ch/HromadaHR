import Alert from './Alert'
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CircleArrowUp, AlertTriangle, Check, CircleCheck, Undo2, X } from 'lucide-react'
import Modal from './Modal'
import AsyncActionButton from './AsyncActionButton'
import { finishCloseConfirmation, getCloseConfirmation, subscribeCloseConfirmation } from './closeConfirmation'

type ConfirmDialogProps = {
  title: string
  description?: string
  message: ReactNode
  children?: ReactNode
  variant?: 'danger' | 'warning' | 'primary'
  confirmLabel: string
  cancelLabel?: string
  confirmIcon?: ReactNode
  cancelIcon?: ReactNode
  busyLabel?: string
  asyncFeedback?: boolean
  confirmDisabled?: boolean
  error?: string
  layout?: 'summary' | 'footer'
  presentation?: 'update' | 'leave-summary' | 'unsaved' | 'dictionary-delete'
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export default function ConfirmDialog({ title, description, message, children, variant = 'danger', confirmLabel, cancelLabel = 'Скасувати', confirmIcon, cancelIcon, busyLabel = 'Виконуємо…', asyncFeedback = false, confirmDisabled = false, error, layout, presentation, onConfirm, onCancel }: ConfirmDialogProps) {
  const messageId = useId()
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const [operationError, setOperationError] = useState('')
  const cancel = () => { if (!inFlight.current) onCancel() }
  const confirmAction = async () => {
    if (inFlight.current || confirmDisabled) return
    inFlight.current = true; setBusy(true); setOperationError('')
    try { await onConfirm() }
    catch { setOperationError('Не вдалося виконати дію. Повторіть спробу або скасуйте її.') }
    finally { inFlight.current = false; setBusy(false) }
  }
  const HeaderIcon = presentation === 'update' ? CircleArrowUp : variant === 'primary' ? CircleCheck : AlertTriangle
  const actions = <div className="confirm-dialog-actions">
    <button type="button" className="secondary-button" data-modal-autofocus disabled={busy} onClick={cancel}>{cancelIcon}{cancelLabel}</button>
    {asyncFeedback
      ? <AsyncActionButton type="button" className="confirm-dialog-confirm" disabled={confirmDisabled} pending={busy}
        icon={confirmIcon ?? <Check size={17} aria-hidden="true"/>} label={confirmLabel} pendingLabel={busyLabel}
        onClick={() => void confirmAction()}/>
      : <button type="button" className="confirm-dialog-confirm" disabled={busy || confirmDisabled} onClick={() => void confirmAction()} tabIndex={0}>
        {confirmIcon ?? <Check size={17} aria-hidden="true"/>}{busy ? busyLabel : confirmLabel}
      </button>}
  </div>
  return <Modal title={title} description={description} onClose={cancel} busy={busy}
    role={variant === 'primary' ? 'dialog' : 'alertdialog'} className={`confirm-dialog confirm-dialog-${variant}${layout ? ' confirm-dialog-with-footer' : ''}${presentation ? ' confirm-dialog-' + presentation : ''}`}
    describedBy={layout === 'summary' ? undefined : messageId} headerIcon={presentation === 'leave-summary' ? undefined : <HeaderIcon size={23} aria-hidden="true"/>}
    footer={layout ? actions : undefined}>
    <div className="confirm-dialog-message" id={messageId}>{message}</div>
    {children}
    {(error || operationError) && <Alert variant="error">{error || operationError}</Alert>}
    {!layout && actions}
  </Modal>
}

/** Existing unsaved-change callbacks share the same dialog as other actions. */
export function UnsavedChangesConfirmation() {
  const request = useSyncExternalStore(subscribeCloseConfirmation, getCloseConfirmation)
  if (!request) return null
  return <ConfirmDialog title="Незбережені зміни" variant="danger" layout="footer" presentation="unsaved"
    message={<span className="confirm-dialog-unsaved-message">{request.message ?? 'Якщо закрити вікно зараз, усі незбережені зміни буде втрачено.'}</span>}
    cancelLabel="Продовжити редагування" confirmLabel={request.confirmLabel ?? 'Закрити без збереження'}
    cancelIcon={<Undo2 size={17} aria-hidden="true"/>} confirmIcon={<X size={17} aria-hidden="true"/>}
    onCancel={() => finishCloseConfirmation(request, false)} onConfirm={() => finishCloseConfirmation(request, true)}/>
}
