import { ArrowRight, CircleArrowUp } from 'lucide-react'
import { useUpdateData } from '../updates/UpdateContext'

export function UpdateNotice({ onOpenUpdates }: { onOpenUpdates: () => void }) {
  const { status, flow } = useUpdateData()
  if (flow || status?.state !== 'available') return null
  return <aside className="update-notice" data-state="available" data-tone="info" aria-label="Доступне оновлення HromadaHR">
    <span className="update-notice-icon"><CircleArrowUp size={20} strokeWidth={1.8} aria-hidden="true"/></span>
    <div className="update-notice-copy" role="status" aria-live="polite">
      <strong>Доступне оновлення</strong>
      <small className="update-notice-versions">
        <span>HromadaHR</span>
        <span className="update-notice-current-version">{status.currentVersion}</span>
        <span className="update-notice-version-arrow" aria-hidden="true">→</span>
        <span className="update-notice-target-version">{status.targetVersion}</span>
      </small>
    </div>
    <button type="button" className="primary-button update-notice-view" tabIndex={-1}
      onClick={onOpenUpdates}>Оновити<ArrowRight size={16} strokeWidth={1.8} aria-hidden="true"/></button>
  </aside>
}
