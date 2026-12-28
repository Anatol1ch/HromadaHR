import { withoutReleaseTitle } from '../lib/releaseHistoryData'
import { Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'

function inlineMarkdown(value: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const token = /\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*/g
  let cursor = 0, match: RegExpExecArray | null
  while ((match = token.exec(value))) {
    if (match.index > cursor) nodes.push(value.slice(cursor, match.index))
    if (match[1] !== undefined) nodes.push(<strong key={match.index}>{match[1]}</strong>)
    else if (match[2] !== undefined) nodes.push(<code key={match.index}>{match[2]}</code>)
    else nodes.push(<em key={match.index}>{match[3]}</em>)
    cursor = token.lastIndex
  }
  if (cursor < value.length) nodes.push(value.slice(cursor))
  return nodes
}

// Render the supported release-note syntax as React text nodes.
export function ReleaseNotes({ notes }: { notes: string }) {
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
        block.lines.length > 0 ? <p key={index}>{inlineMarkdown(block.lines.join(' '))}</p> : null)}
  </div>
}

export function UpdateChanges({ notes, installed = false }: { notes?: string; installed?: boolean }) {
  const body = withoutReleaseTitle(notes?.trim() ?? '')
  if (!body && !installed) return null
  return <section className="update-changes">
    <div className="settings-update-notes" role="region" tabIndex={installed ? 0 : -1} aria-label="Опис випуску">
      <h3 className="settings-update-notes-heading"><span className="settings-update-notes-icon"><Sparkles size={18} strokeWidth={1.8} aria-hidden="true"/></span><span>Що нового</span></h3>
      {body ? <ReleaseNotes notes={body}/> : <p>Опис випуску недоступний.</p>}
    </div>
  </section>
}
