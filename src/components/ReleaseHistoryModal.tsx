import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Check, History } from 'lucide-react'
import { formatDate, isIsoCalendarDate } from '../lib/dates'
import { localVersionHistory } from '../lib/releaseHistory'
import Modal from './Modal'

import { ReleaseNotes } from './ReleaseNotes'

// The local catalogue contains stable numeric versions.
const versions = [...localVersionHistory].sort((a, b) => {
  const left = a.version.split('.').map(Number), right = b.version.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const difference = (right[i] ?? 0) - (left[i] ?? 0)
    if (difference) return difference
  }
  return 0
})

export default function ReleaseHistoryModal({ currentVersion, onClose }: { currentVersion: string | null; onClose: () => void }) {
  const [selectedVersion, setSelectedVersion] = useState(() =>
    versions.find(entry => entry.version === currentVersion)?.version ?? versions[0]?.version ?? '')
  const content = useRef<HTMLDivElement>(null)
  const selectionChanged = useRef(false)
  useEffect(() => {
    if (!selectionChanged.current && versions.some(entry => entry.version === currentVersion)) setSelectedVersion(currentVersion!)
  }, [currentVersion])
  const selected = versions.find(entry => entry.version === selectedVersion)
  const date = selected?.publishedAt && isIsoCalendarDate(selected.publishedAt) ? selected.publishedAt : null
  function selectVersion(version: string) {
    selectionChanged.current = true
    setSelectedVersion(version)
    if (content.current) content.current.scrollTop = 0
  }
  return <Modal title="Історія версій" headerIcon={<History size={20} aria-hidden="true"/>}
    size="large" className="release-history-modal" initialFocus="dialog" onClose={onClose}
    footer={<button type="button" className="secondary-button" onClick={onClose}>Закрити</button>}>
    <div className="release-history-layout">
      <nav className="release-history-list" aria-label="Версії">
        {versions.map(entry => <button type="button" key={entry.version}
          className={`release-history-version${selectedVersion === entry.version ? ' is-selected' : ''}`}
          aria-current={selectedVersion === entry.version ? 'true' : undefined} tabIndex={-1} onClick={() => selectVersion(entry.version)}>
          <span className="release-history-version-heading"><strong>{entry.version}</strong>
            {entry.version === currentVersion && <span className="release-history-current"><Check size={12} aria-hidden="true"/>Встановлено</span>}</span>
          <span className="release-history-date"><CalendarDays size={13} aria-hidden="true"/>
            {entry.publishedAt && isIsoCalendarDate(entry.publishedAt) ? formatDate(entry.publishedAt) : 'Дата випуску не підтверджена'}</span>
        </button>)}
      </nav>
      <div className="release-history-content" ref={content} aria-live="polite">
        {selected ? <><header className="release-history-entry-heading"><h3>{selected.name}</h3>
          <span className="release-history-date"><CalendarDays size={14} aria-hidden="true"/>{date ? formatDate(date) : 'Дата випуску не підтверджена'}</span></header>
          <ReleaseNotes notes={selected.notes}/></> : <p>Історія версій поки відсутня.</p>}
      </div>
    </div>
  </Modal>
}
