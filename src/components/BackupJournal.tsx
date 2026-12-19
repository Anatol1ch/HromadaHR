import { useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, FolderOpen, RotateCcw } from 'lucide-react'
import type { AvailableBackups } from '../../shared/backup'
import type { BackupHistory } from '../../shared/backupHistory'
import { backupJournal } from '../../shared/backupJournal'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import AsyncActionButton from './AsyncActionButton'
import DictionaryTable from './DictionaryTable'
import RegistryActionButton from './RegistryActionButton'

const operations = { auto: 'Автоматичне', manual: 'Ручне', restore: 'Відновлення', config: 'Налаштування' }
const results = { success: 'Успішно', partial: 'Частково', error: 'Помилка', cancelled: 'Скасовано' }

export default function BackupJournal({ busy, revision, choosing, onSelect, onChoose }: {
  busy: boolean; revision: string; choosing: boolean; onSelect: (id: string) => void; onChoose: () => void
}) {
  const [catalog, setCatalog] = useState<AvailableBackups | null>(null)
  const [history, setHistory] = useState<BackupHistory | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const [historyError, setHistoryError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const pending = useRef<{ key: string; catalog: ReturnType<typeof window.hromadaHR.backup.listCopies>; history: ReturnType<typeof window.hromadaHR.backup.getHistory> } | null>(null)
  useEffect(() => {
    let active = true
    const key = revision + ':' + retry
    setLoading(true); setCatalog(null); setHistory(null); setCatalogError(false); setHistoryError(false)
    // Reuse the same request during StrictMode effect replay.
    if (pending.current?.key !== key) pending.current = {
      key, catalog: window.hromadaHR.backup.listCopies(), history: window.hromadaHR.backup.getHistory()
    }
    const request = pending.current
    let failed = false
    const catalogRead = request.catalog.then(result => {
      if (!active) return
      if (result.ok) setCatalog(result.data)
      else { failed = true; setCatalogError(true) }
    }).catch(() => { if (active) { failed = true; setCatalogError(true) } })
    const historyRead = request.history.then(result => {
      if (!active) return
      if (result.ok) setHistory(result.data)
      else { failed = true; setHistoryError(true) }
    }).catch(() => { if (active) { failed = true; setHistoryError(true) } })
    let timer: number | undefined
    void Promise.all([catalogRead, historyRead]).then(() => {
      if (!active) return
      setLoading(false)
      if (failed) timer = window.setTimeout(() => setRetry(value => value + 1), 5000)
    })
    return () => { active = false; window.clearTimeout(timer) }
  }, [revision, retry])
  const rows = useMemo(() => backupJournal(history?.events ?? [], catalog?.copies ?? []), [history, catalog])
  return <div className="backup-journal">
    <div className="backup-journal-list">
      {catalogError && <Alert variant="error">Перелік копій недоступний.</Alert>}
      {historyError || (history && !history.available) ? <Alert variant="warning">Історія операцій недоступна або збережена неповністю.</Alert> : null}
      {catalog?.targets.some(target => !target.available) && <Alert variant="warning">Не всі теки налаштовані або доступні. Перелік копій може бути неповним.</Alert>}
      {catalog?.limited && <Alert variant="info">Перелік обмежено. Іншу копію можна вибрати з файла.</Alert>}
      <DictionaryTable label="Журнал резервування" className="backup-journal-table" loading={loading}
        empty={!rows.length ? 'Записів резервування немає' : undefined}
        columns={[{ label: 'Дата й час', width: '28%', sort: 'descending' }, { label: 'Тип', width: '25%' },
          { label: 'Місця', width: '14%' }, { label: 'Результат', width: '23%' }, { label: 'Дії', width: '10%' }]}>
        {rows.map(row => <tr key={row.key}>
          <td><time dateTime={row.time}>{formatDateTime(row.time)}</time></td>
          <td>{operations[row.operation]}</td>
          <td>{row.copy ? `${row.copy.locations.length} із 2` : row.event?.locations ? `${row.event.locations.filter(location => location.result === 'success').length} із 2` : '—'}</td>
          <td>{row.event ? <span className="backup-journal-result" data-result={row.event.result}>{results[row.event.result]}</span> : '—'}</td>
          <td>{row.copy?.available ? <span title="Відновити з копії"><RegistryActionButton label="Відновити з копії" icon={<RotateCcw size={16} aria-hidden="true"/>}
            tabIndex={-1} disabled={busy || loading} onClick={() => onSelect(row.copy!.id)}/></span> : '—'}</td>
        </tr>)}
      </DictionaryTable>
    </div>
    <div className="backup-journal-file">
      <span className="settings-row-icon"><FolderOpen size={19} aria-hidden="true"/></span>
      <strong>Відновлення з файла</strong>
      <AsyncActionButton className="secondary-button" disabled={busy} pending={choosing} pendingLabel="Вибираємо…"
        label="Вибрати файл" icon={<FileUp size={16} aria-hidden="true"/>} onClick={onChoose}/>
    </div>
  </div>
}
