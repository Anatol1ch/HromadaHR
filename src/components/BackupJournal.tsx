import { useEffect, useMemo, useRef, useState } from 'react'
import { DatabaseBackup, FileUp, FolderOpen, HardDrive, RotateCcw } from 'lucide-react'
import type { AvailableBackups, AvailableBackup, BackupSlot } from '../../shared/backup'
import type { BackupHistory } from '../../shared/backupHistory'
import { backupJournal } from '../../shared/backupJournal'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import AsyncActionButton from './AsyncActionButton'
import DictionaryTable from './DictionaryTable'
import Modal from './Modal'
import RegistryActionButton from './RegistryActionButton'

const operations = { auto: 'Автоматичне', manual: 'Ручне', restore: 'Відновлення', config: 'Налаштування' }
const results = { success: 'Успішно', partial: 'Частково', error: 'Помилка', cancelled: 'Скасовано' }
const readJournal = () => Promise.allSettled([window.hromadaHR.backup.listCopies(), window.hromadaHR.backup.getHistory()])

export default function BackupJournal({ busy, revision, choosing, onSelect, onChoose }: {
  busy: boolean; revision: string; choosing: boolean; onSelect: (copy: AvailableBackup) => void; onChoose: () => void
}) {
  const [catalog, setCatalog] = useState<AvailableBackups | null>(null)
  const [history, setHistory] = useState<BackupHistory | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const [historyError, setHistoryError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [retry, setRetry] = useState(0)
  const [locationChoice, setLocationChoice] = useState<AvailableBackup | null>(null)
  const [locationError, setLocationError] = useState(false)
  const [opening, setOpening] = useState(false)
  const openingRef = useRef(false)
  const pending = useRef<{ key: string; promise: ReturnType<typeof readJournal> } | null>(null)
  useEffect(() => {
    let active = true
    const key = revision + ':' + retry
    let timer: number | undefined
    const refresh = async () => {
      // Share StrictMode replay and wait for an older revision before starting another read.
      while (pending.current && pending.current.key !== key) {
        await pending.current.promise
        if (!active) return
      }
      if (!active) return
      if (!pending.current) {
        const request = { key, promise: readJournal() }
        pending.current = request
        void request.promise.then(() => { if (pending.current === request) pending.current = null })
      }
      setRefreshing(true)
      const [copies, events] = await pending.current.promise
      if (!active) return
      const catalogOk = copies.status === 'fulfilled' && copies.value.ok
      const historyOk = events.status === 'fulfilled' && events.value.ok
      if (copies.status === 'fulfilled' && copies.value.ok) setCatalog(copies.value.data)
      if (events.status === 'fulfilled' && events.value.ok) setHistory(events.value.data)
      setCatalogError(!catalogOk); setHistoryError(!historyOk)
      setLoading(false); setRefreshing(false)
      timer = window.setTimeout(() => void refresh(), catalogOk && historyOk ? 30000 : 5000)
    }
    void refresh()
    return () => { active = false; window.clearTimeout(timer) }
  }, [revision, retry])
  const rows = useMemo(() => backupJournal(history?.events ?? [], catalog?.copies ?? []), [history, catalog])
  async function openLocation(copy: AvailableBackup, slot: BackupSlot) {
    if (openingRef.current || busy || catalogError) return
    openingRef.current = true; setOpening(true); setLocationError(false)
    try {
      const result = await window.hromadaHR.backup.openCopyLocation(copy.id, slot)
      if (!result.ok) { setLocationError(true); setRetry(value => value + 1) }
      else setLocationChoice(null)
    } catch { setLocationError(true); setRetry(value => value + 1) }
    finally { openingRef.current = false; setOpening(false) }
  }
  function chooseLocation(copy: AvailableBackup) {
    if (copy.locations.length === 1) void openLocation(copy, copy.locations[0])
    else { setLocationError(false); setLocationChoice(copy) }
  }
  return <div className="backup-journal">
    <div className="backup-journal-list">
      {refreshing && !loading && <span className="visually-hidden" role="status">Оновлюємо перелік копій…</span>}
      {catalogError && <Alert variant="error">Перелік копій недоступний. Попередні відомості можуть бути застарілими.</Alert>}
      {locationError && !locationChoice && <Alert variant="error">Не вдалося відкрити місце зберігання. Перевірте доступність копії.</Alert>}
      {historyError || (history && !history.available) ? <Alert variant="warning">Історія операцій недоступна або збережена неповністю.</Alert> : null}
      {catalog?.targets.some(target => !target.available) && <Alert variant="warning">Не всі теки налаштовані або доступні. Перелік копій може бути неповним.</Alert>}
      {catalog && !catalogError && !catalog.copies.length && <Alert variant="info">Фізичних резервних копій у доступних місцях немає.</Alert>}
      {catalog?.limited && <Alert variant="info">Перелік обмежено. Іншу копію можна вибрати з файла.</Alert>}
      <DictionaryTable label="Журнал резервування" className="backup-journal-table" loading={loading}
        empty={!rows.length ? 'Записів резервування немає' : undefined}
        columns={[{ label: 'Дата й час', width: '25%', sort: 'descending' }, { label: 'Тип', width: '24%' },
          { label: 'Місця', width: '13%' }, { label: 'Результат', width: '23%' }, { label: 'Дії', width: '15%' }]}>
        {rows.map(row => <tr key={row.key}>
          <td><time dateTime={row.time}>{formatDateTime(row.time)}</time></td>
          <td>{operations[row.operation]}</td>
          <td>{catalogError ? '—' : row.copy ? `${row.copy.locations.length} із 2` : '—'}</td>
          <td>{row.event ? <span className="backup-journal-result" data-result={row.event.result}>{results[row.event.result]}</span> : '—'}</td>
          <td>{row.copy?.available && !catalogError ? <div className="registry-row-actions">
            <RegistryActionButton label="Відкрити місце зберігання" icon={<FolderOpen size={16} aria-hidden="true"/>} tabIndex={-1} disabled={busy || opening} onClick={() => chooseLocation(row.copy!)}/>
            <RegistryActionButton label="Відновити з копії" icon={<RotateCcw size={16} aria-hidden="true"/>}
            tabIndex={-1} disabled={busy || opening} onClick={() => onSelect(row.copy!)}/></div> : '—'}</td>
        </tr>)}
      </DictionaryTable>
    </div>
    {locationChoice && <Modal title="Місце зберігання копії" busy={opening} onClose={() => { if (!opening) { setLocationChoice(null); setLocationError(false) } }}>
      <div className="backup-location-choices">{locationChoice.locations.map(slot => {
        const Icon = slot === 1 ? HardDrive : DatabaseBackup
        return <button key={slot} type="button" className="dashboard-panel backup-location-choice" disabled={opening || busy || catalogError}
          onClick={() => void openLocation(locationChoice, slot)}><Icon size={26} aria-hidden="true"/>
          <strong>{slot === 1 ? 'Головне місце' : 'Резервне місце'}</strong><span>Відкрити теку</span></button>
      })}</div>
      {locationError && <Alert variant="error">Не вдалося відкрити місце зберігання. Перевірте доступність копії.</Alert>}
    </Modal>}
    <div className="backup-journal-file">
      <span className="settings-row-icon"><FolderOpen size={19} aria-hidden="true"/></span>
      <strong>Відновлення з файла</strong>
      <AsyncActionButton className="secondary-button" disabled={busy} pending={choosing} pendingLabel="Вибираємо…"
        label="Вибрати файл" icon={<FileUp size={16} aria-hidden="true"/>} onClick={onChoose}/>
    </div>
  </div>
}
