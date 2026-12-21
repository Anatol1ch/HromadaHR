import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { EmployeeCard as EmployeeData } from '../../../shared/personnel'
import { fullName, personnelMessage } from '../../employees/model'
import Alert from '../Alert'
import DataState from '../DataState'
import Modal from '../Modal'
import ConfirmDialog from '../ConfirmDialog'
import EmployeeForm from './EmployeeForm'
import useUnsavedChanges from './useUnsavedChanges'
import type { NavigationGuard } from './useUnsavedChanges'

export default function EmployeeActionDialog({ id, kind, navigationGuard, onClose, onSaved, onDeleted }: {
  id: string; kind: 'edit' | 'delete'; navigationGuard: RefObject<NavigationGuard>
  onClose: () => void; onSaved: (employee: EmployeeData) => void; onDeleted: (id: string) => void
}) {
  const [data, setData] = useState<EmployeeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const inFlight = useRef(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const owner = useRef<HTMLDivElement>(null)
  const requestClose = useUnsavedChanges(false, inFlight, navigationGuard, owner)
  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    const api = window.hromadaHR.personnel
    void api.getEmployee(id).then(employee => {
      if (!alive) return
      if (!employee.ok) setError(personnelMessage(employee.error.code))
      else setData(employee.data)
    }).catch(() => { if (alive) setError('Не вдалося завантажити актуальні відомості. Повторіть спробу.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [id, retry])
  const close = () => requestClose(onClose)
  async function verifyDeletion() {
    if (inFlight.current) return
    inFlight.current = true; setPending(true)
    try {
      const actual = await window.hromadaHR.personnel.getEmployee(id)
      if (!alive.current) return
      if (!actual.ok && actual.error.code === 'NOT_FOUND') { onDeleted(id); return }
      if (actual.ok) {
        setUnconfirmed(false)
        setError('Працівника не видалено. Можна повторити дію.')
      } else setError('Не вдалося перевірити результат. Повторіть перевірку.')
    } catch { if (alive.current) setError('Не вдалося перевірити результат. Повторіть перевірку.') }
    finally { inFlight.current = false; if (alive.current) setPending(false) }
  }
  if (kind === 'edit' && data && !loading && !error) return <EmployeeForm employee={data} navigationGuard={navigationGuard} onCancel={onClose} onSaved={onSaved}/>
  const content = <div ref={owner}>
    {loading ? <DataState kind="loading" compact message="Завантаження актуальних відомостей…"/> : data && <>
      <p><strong>{fullName(data)}</strong></p>
      <p>Особову картку, підтверджені періоди, зареєстровані відпустки та їхні списання буде видалено незворотно. Посади й підрозділи залишаться у довідниках.</p>
    </>}
    {error && <Alert variant="error" action={!data ? <button type="button" onClick={() => setRetry(value => value + 1)} tabIndex={-1}>Повторити</button> : undefined}>{error}</Alert>}
    {unconfirmed && <button type="button" className="secondary-button" disabled={pending} onClick={() => void verifyDeletion()}>Перевірити фактичний результат</button>}
  </div>
  if (kind === 'edit') return <Modal title="Редагувати працівника" size="large" onClose={close}>{content}</Modal>
  return <ConfirmDialog title="Видалити працівника назавжди?" message={content} confirmLabel="Видалити назавжди" busyLabel="Видалення…"
    confirmDisabled={loading || !data || pending || unconfirmed} onCancel={close} onConfirm={async () => {
      if (!data || loading || inFlight.current || unconfirmed) return
      inFlight.current = true; setPending(true); setError('')
      try {
        const result = await window.hromadaHR.personnel.deleteEmployee(id)
        if (!alive.current) return
        if (!result.ok) {
          if (['UNAVAILABLE', 'INTERNAL_ERROR', 'NOT_FOUND'].includes(result.error.code)) {
            setUnconfirmed(true); setError('Результат видалення не підтверджено. Перевірте фактичний запис.')
          } else setError(personnelMessage(result.error.code))
          return
        }
        onDeleted(id)
      } catch { if (alive.current) { setUnconfirmed(true); setError('Результат видалення не підтверджено. Перевірте фактичний запис.') } }
      finally { inFlight.current = false; if (alive.current) setPending(false) }
    }}/>
}
