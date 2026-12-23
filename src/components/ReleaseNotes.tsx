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
        block.lines.length > 0 ? <p key={index}>{block.lines.join(' ')}</p> : null)}
  </div>
}
