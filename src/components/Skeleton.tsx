import type { CSSProperties } from 'react'

export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <span className={`ui-skeleton ${className}`.trim()} style={style} aria-hidden="true" />
}

export function TableSkeleton({ columns = 6, rows = 6, label = 'Завантажуємо записи…' }: { columns?: number; rows?: number; label?: string }) {
  const columnsStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }
  return <div className="ui-skeleton-table" role="status" aria-live="polite" aria-label={label}>
    <div className="ui-skeleton-table-head" style={columnsStyle}>{Array.from({ length: columns }, (_, index) => <Skeleton key={index} />)}</div>
    {Array.from({ length: rows }, (_, rowIndex) => <div className="ui-skeleton-table-row" style={columnsStyle} key={rowIndex}>
      {Array.from({ length: columns }, (_, columnIndex) => <Skeleton key={columnIndex} className={columnIndex === 0 ? 'ui-skeleton-text-wide' : ''} />)}
    </div>)}
  </div>
}
