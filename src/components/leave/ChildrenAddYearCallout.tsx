import { CalendarPlus } from 'lucide-react'

export default function ChildrenAddYearCallout({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return <div className="leave-child-year-callout">
    <span className="leave-child-year-callout-icon"><CalendarPlus size={18} aria-hidden="true"/></span>
    <span className="leave-child-year-callout-copy"><strong>Додати календарний рік</strong><small>Внесення залишку за окремий календарний рік</small></span>
    <button type="button" className="secondary-button" disabled={disabled} onClick={onClick} tabIndex={-1}>Додати</button>
  </div>
}
