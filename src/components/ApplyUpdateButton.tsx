import { useState } from 'react'
import { LockKeyhole, RotateCw } from 'lucide-react'
import ConfirmDialog from './ConfirmDialog'
import UpdateVersions from './UpdateVersions'
import { useUpdateData, type UpdateStartAction } from '../updates/UpdateContext'

type Props = {
  action: UpdateStartAction
  label?: string
  confirmBeforeStart?: boolean
}

export default function ApplyUpdateButton({ action, label = 'Оновити', confirmBeforeStart = true }: Props) {
  const { startUpdate } = useUpdateData()
  const [confirm, setConfirm] = useState(false)
  function start() {
    if (confirmBeforeStart) { setConfirm(true); return }
    startUpdate(action)
  }
  return <>
    <button type="button" className="primary-button" tabIndex={-1} onClick={start}>{label}</button>
    {confirm && <ConfirmDialog title="Встановити оновлення?" variant="primary" layout="footer" presentation="update"
      confirmLabel="Оновити" cancelLabel="Скасувати"
      message={<UpdateVersions {...action}/>}
      onCancel={() => setConfirm(false)} onConfirm={() => {
        if (!startUpdate(action)) throw new Error('update')
        setConfirm(false)
      }}>
      <div className="update-confirm-assurances">
        <section className="update-confirm-assurance update-confirm-assurance-warning">
          <LockKeyhole size={22} aria-hidden="true"/>
          <h3>Під час оновлення</h3>
          <p>Робота з програмою буде тимчасово недоступною</p>
        </section>
        <section className="update-confirm-assurance update-confirm-assurance-info">
          <RotateCw size={22} aria-hidden="true"/>
          <h3>Після встановлення</h3>
          <p>Програма автоматично перезапуститься</p>
        </section>
      </div>
    </ConfirmDialog>}
  </>
}
