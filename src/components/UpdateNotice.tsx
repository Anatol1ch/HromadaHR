import { ArrowRight, CircleArrowUp, X } from 'lucide-react'
import { useUpdateData, useUpdateUi } from '../updates/UpdateContext'

export function UpdateNotice({ onOpenUpdates }: { onOpenUpdates: () => void }) {
  const { status, flow } = useUpdateData()
  const ui = useUpdateUi()
  if (flow || !ui.noticeVisible || status?.state !== 'available') return null
  return <aside className="update-notice" data-state="available" data-tone="info" aria-label="Доступне оновлення HromadaHR">
    <span className="update-notice-icon"><CircleArrowUp size={20} strokeWidth={1.8} aria-hidden="true"/></span>
    <div className="update-notice-copy" role="status" aria-live="polite">
      <strong>Доступне оновлення HromadaHR {status.targetVersion}</strong>
      <small>Перегляньте зміни перед встановленням.</small>
    </div>
    <button type="button" className="primary-button update-notice-view" tabIndex={-1}
      onClick={onOpenUpdates}>Оновити<ArrowRight size={16} strokeWidth={1.8} aria-hidden="true"/></button>
    <button type="button" className="icon-button update-notice-close" aria-label="Приховати повідомлення"
      tabIndex={-1} onClick={ui.dismissNotice}><X size={18} aria-hidden="true"/></button>
  </aside>
}
