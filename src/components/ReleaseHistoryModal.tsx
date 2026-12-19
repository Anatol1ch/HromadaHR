import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Check, History } from 'lucide-react'
import { formatDate, isIsoCalendarDate } from '../lib/dates'
import { localVersionHistory } from '../lib/releaseHistory'
import Modal from './Modal'

// Render the supported release-note syntax as React text nodes.
function ReleaseNotes({ notes }: { notes: string }) {
  const blocks: { kind: 'heading' | 'paragraph' | 'list'; lines: string[] }[] = []
  for (const line of notes.split(/\r?\n/)) {
    const heading = /^#{1,4}\s+(.+)$/.exec(line.trim())
    const bullet = /^[-*+]\s+(.+)$/.exec(line.trim())
    const previous = blocks.at(-1)
    if (heading) blocks.push({ kind: 'heading', lines: [heading[1]] })
    else if (bullet) {
      if (previous?.kind === 'list') previous.lines.push(bullet[1])
      else blocks.push({ kind: 'list', lines: [bullet[1]] })
    } else if (line.trim()) {
      if (previous?.kind === 'paragraph') previous.lines.push(line.trim())
      else blocks.push({ kind: 'paragraph', lines: [line.trim()] })
    } else if (previous?.kind === 'paragraph') {
      // A blank line separates paragraphs.
      blocks.push({ kind: 'paragraph', lines: [] })
    } else if (previous?.kind === 'list') {
      blocks.push({ kind: 'paragraph', lines: [] })
    }
  }
  return <div className="release-notes">
    {blocks.map((block, index) => block.kind === 'heading' ? <h4 key={index}>{block.lines[0]}</h4> :
      block.kind === 'list' ? <ul key={index}>{block.lines.map((line, item) => <li key={item}>{line}</li>)}</ul> :
        block.lines.length > 0 ? <p key={index}>{block.lines.join(' ')}</p> : null)}
  </div>
}

export default function ReleaseHistoryModal({ currentVersion, onClose }: { currentVersion: string | null; onClose: () => void }) {
  const [selectedVersion, setSelectedVersion] = useState(() =>
    localVersionHistory.find(entry => entry.version === currentVersion)?.version ?? localVersionHistory[0]?.version ?? '')
  const content = useRef<HTMLDivElement>(null)
  const selectionChanged = useRef(false)
  useEffect(() => {
    if (!selectionChanged.current && localVersionHistory.some(entry => entry.version === currentVersion)) setSelectedVersion(currentVersion!)
  }, [currentVersion])
  const selected = localVersionHistory.find(entry => entry.version === selectedVersion)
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
        {localVersionHistory.map(entry => <button type="button" key={entry.version}
          className={`release-history-version${selectedVersion === entry.version ? ' is-selected' : ''}`}
          aria-current={selectedVersion === entry.version ? 'true' : undefined} tabIndex={-1} onClick={() => selectVersion(entry.version)}>
          <span className="release-history-version-heading"><strong>{entry.version}</strong>
            {entry.version === currentVersion && <span className="release-history-current"><Check size={12} aria-hidden="true"/>Поточна версія</span>}</span>
          {entry.publishedAt && isIsoCalendarDate(entry.publishedAt) && <span className="release-history-date"><CalendarDays size={13} aria-hidden="true"/>{formatDate(entry.publishedAt)}</span>}
        </button>)}
      </nav>
      <div className="release-history-content" ref={content} aria-live="polite">
        {selected ? <><header className="release-history-entry-heading"><h3>{selected.name}</h3>
          {date && <span className="release-history-date"><CalendarDays size={14} aria-hidden="true"/>{formatDate(date)}</span>}</header>
          <ReleaseNotes notes={selected.notes}/></> : <p>Історія версій поки відсутня.</p>}
      </div>
    </div>
  </Modal>
}
