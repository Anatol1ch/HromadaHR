import { useEffect, useRef, useState } from 'react'
import { FolderOpen, RefreshCw, RotateCcw } from 'lucide-react'
import type { IpcResult } from '../../shared/ipc'
import type { AvailableBackups } from '../../shared/backup'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import DictionaryTable from './DictionaryTable'
import AsyncActionButton from './AsyncActionButton'

export default function BackupCopies({ busy, revision, onSelect, onChoose, choosing }: {
  busy: boolean; revision: number; choosing: boolean; onSelect: (id: string) => void; onChoose: () => void
}) {
  const [data, setData] = useState<AvailableBackups | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(false)
  const request = useRef(0)
  const pending = useRef<{ revision: number; refresh: number; result: Promise<IpcResult<AvailableBackups>> } | null>(null)
  useEffect(() => {
    const generation = ++request.current
    setLoading(true)
    // StrictMode may replay the effect while the service owns the read lock.
    if (!pending.current || pending.current.revision !== revision || pending.current.refresh !== refresh) {
      pending.current = { revision, refresh, result: window.hromadaHR.backup.listCopies() }
    }
    void pending.current.result.then(result => {
      if (generation !== request.current) return
      if (result.ok) { setData(result.data); setError('') }
      else setError(result.error.code === 'BUSY' ? 'Інша операція виконується. Оновіть перелік після її завершення.' : 'Не вдалося отримати перелік копій.')
    }).catch(() => {
      if (generation === request.current) setError('Перелік копій недоступний. Спробуйте оновити його.')
    }).finally(() => { if (generation === request.current) setLoading(false) })
    return () => { request.current++ }
  }, [revision, refresh])
  return <div className="backup-detail-content" aria-busy={loading}>
    <h3 className="backup-detail-heading">Наявні копії</h3>
    <div className="backup-detail-toolbar">
      <button type="button" className="secondary-button" disabled={busy || loading} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} aria-hidden="true"/>Оновити</button>
      <AsyncActionButton className="secondary-button" disabled={busy} pending={choosing} pendingLabel="Вибираємо…" label="Вибрати файл…" icon={<FolderOpen size={16} aria-hidden="true"/>} onClick={onChoose}/>
    </div>
    {error && <Alert variant="error">{error}{data && ' Показано останній отриманий перелік.'}</Alert>}
    {loading && <p className="backup-detail-note" role="status">Завантаження копій…</p>}
    {data?.targets.some(target => !target.available) && <Alert variant="warning">Не всі теки налаштовані або доступні. Перелік може бути неповним.</Alert>}
    {data?.limited && <Alert variant="info">Показано до 100 копій із кожної теки. Іншу копію можна вибрати з файла.</Alert>}
    {!loading && !error && data && !data.copies.length && <p className="backup-detail-note">Наявних копій у доступних активних теках немає.</p>}
    {!!data?.copies.length && <div className="backup-copies-scroll"><DictionaryTable label="Резервні копії" className="backup-history-table"
      columns={[{ label: 'Дата й час', width: '30%' }, { label: 'Тип', width: '22%' }, { label: 'Зберігання', width: '25%' }, { label: 'Дії', width: '23%' }]}>
      {data.copies.map(copy => <tr key={copy.id}><td><time dateTime={copy.time}>{formatDateTime(copy.time)}</time></td><td>{copy.kind === 'auto' ? 'Автоматична' : 'Ручна'}</td>
        <td>{copy.available ? (copy.locations.length === 2 ? 'Обидва місця' : copy.locations[0] === 1 ? 'Основне місце' : 'Додаткове місце') : 'Недоступна'}</td>
        <td><button type="button" className="secondary-button" disabled={busy || loading || !copy.available || !!error} onClick={() => onSelect(copy.id)} tabIndex={-1}><RotateCcw size={16} aria-hidden="true"/>Відновити</button></td></tr>)}
    </DictionaryTable></div>}
    <p className="backup-detail-note">Повна перевірка копії виконується перед відновленням.</p>
  </div>
}
