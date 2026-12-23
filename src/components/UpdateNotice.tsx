import { ArrowDownToLine, ArrowRight, CircleAlert, CircleArrowUp, CircleCheck, X } from 'lucide-react'
import { ReleaseNotes } from './ReleaseNotes'
import Modal from './Modal'
import ApplyUpdateButton from './ApplyUpdateButton'
import { useUpdateData, useUpdateUi } from '../updates/UpdateContext'

export function UpdateNotice({ onOpenUpdates }: { onOpenUpdates: () => void }) {
  const { status } = useUpdateData()
  const ui = useUpdateUi()
  if (!ui.noticeVisible || !status || !('targetVersion' in status)) return null
  const downloading = status.state === 'downloading'
  const ready = status.state === 'ready'
  const failed = status.state === 'download-error'
  const Icon = failed ? CircleAlert : ready ? CircleCheck : downloading ? ArrowDownToLine : CircleArrowUp
  return <aside className="update-notice" data-state={status.state} data-tone={failed ? 'error' : ready ? 'success' : 'info'} aria-label="Оновлення HromadaHR">
    {status.state === 'available'
      ? <span className="update-notice-icon"><Icon size={19} aria-hidden="true"/></span>
      : <Icon size={20} aria-hidden="true"/>}
    <div className="update-notice-copy" role="status" aria-live="polite">
      <strong>{downloading ? 'Завантаження оновлення ' + status.targetVersion
        : ready ? 'Оновлення ' + status.targetVersion + ' готове до встановлення'
          : failed ? 'Не вдалося завантажити оновлення' : 'Доступна нова версія HromadaHR ' + status.targetVersion}</strong>
      {downloading && <div className="update-progress">
        <progress max={100} value={status.progress} aria-label="Прогрес завантаження"/><span>{status.progress}%</span>
      </div>}
      {failed && status.offline && <small>Перевірте підключення до Інтернету.</small>}
    </div>
    {status.state === 'available' && <button type="button" className="primary-button update-notice-view" tabIndex={-1}
      onClick={() => { ui.markNoticeSeen(); onOpenUpdates() }}>Оновити<ArrowRight size={16} aria-hidden="true"/></button>}
    {(failed || ready) && <button type="button" className="secondary-button" tabIndex={-1}
      onClick={ui.openDetails}>Докладніше</button>}
    {!downloading && <button type="button" className="update-notice-close" aria-label="Приховати повідомлення"
      tabIndex={-1} onClick={ui.dismissNotice}><X size={18} aria-hidden="true"/></button>}
  </aside>
}

export function UpdateDetails() {
  const { status, download } = useUpdateData()
  const ui = useUpdateUi()
  if (!ui.detailsOpen || !status || !('targetVersion' in status)) return null
  const available = status.state === 'available'
  const failed = status.state === 'download-error'
  const ready = status.state === 'ready'
  function start() {
    if (status && (status.state === 'available' || status.state === 'download-error')) {
      ui.closeDetails()
      download(status.confirmationId)
    }
  }
  return <Modal title="Оновлення HromadaHR" headerIcon={<CircleArrowUp size={20} aria-hidden="true"/>}
    onClose={ui.closeDetails} initialFocus="dialog" size="wide"
    footer={<>
      <button type="button" className="secondary-button" onClick={() => { if (available) ui.dismissNotice(); ui.closeDetails() }}>{available ? 'Відкласти' : 'Закрити'}</button>
      {(available || failed) && <button type="button" className="primary-button" onClick={start}>
        <ArrowDownToLine size={17} aria-hidden="true"/>{failed ? 'Спробувати ще раз' : 'Завантажити'}</button>}
      {status.state === 'ready' && <ApplyUpdateButton applyId={status.applyId} onAccepted={ui.closeDetails}/>}
    </>}>
    <div className="update-details">
      <div className="update-version-pair">
        <div><small>Поточна версія</small><strong>{status.currentVersion}</strong></div>
        <div><small>Нова версія</small><strong>{status.targetVersion}</strong></div>
      </div>
      {available && <section><h3>Що змінилося</h3>{status.notes.trim()
        ? <ReleaseNotes notes={status.notes}/> : <p>Опис змін відсутній.</p>}</section>}
      {failed && <p role="status">{status.offline ? 'Немає з’єднання з Інтернетом.' : 'Завантаження не завершено.'} Спробуйте ще раз.</p>}
      {status.state === 'downloading' && <div className="update-progress">
        <progress max={100} value={status.progress} aria-label="Прогрес завантаження"/><span>{status.progress}%</span></div>}
      {ready && <p>Пакет завантажено й готовий до встановлення.</p>}
    </div>
  </Modal>
}
