import { useState } from 'react'
import ConfirmDialog from './ConfirmDialog'
import { useUpdateData } from '../updates/UpdateContext'

export default function ApplyUpdateButton({ applyId, onAccepted }: { applyId: string; onAccepted?: () => void }) {
  const { apply } = useUpdateData()
  const [confirm, setConfirm] = useState(false)
  return <>
    <button type="button" className="primary-button" tabIndex={-1} onClick={() => setConfirm(true)}>
      Встановити й перезапустити
    </button>
    {confirm && <ConfirmDialog title="Встановити оновлення?" variant="primary" layout="footer"
      confirmLabel="Встановити й перезапустити" cancelLabel="Відкласти"
      message="HromadaHR завершить роботу, створить резервні копії та перезапуститься. Збережіть відкриті зміни."
      onCancel={() => setConfirm(false)} onConfirm={async () => {
        if (!await apply(applyId)) throw new Error('apply')
        setConfirm(false)
        onAccepted?.()
      }}/>}
  </>
}
