import { useState, type ReactNode } from 'react'
import { CalendarRange } from 'lucide-react'
import InfoSection from '../InfoSection'

/** Shared period-accounting composition; each leave type supplies only its controls and data rows. */
export default function LeaveAccountingPeriodsSection({ className = '', editing = false, settings, controls, nextPeriod, children }: {
  className?: string
  editing?: boolean
  settings?: ReactNode
  controls?: ReactNode
  nextPeriod?: ReactNode
  children: (headingActions: HTMLSpanElement | null) => ReactNode
}) {
  const [headingActions, setHeadingActions] = useState<HTMLSpanElement | null>(null)
  return <InfoSection className={`leave-accounting-periods-section${className ? ` ${className}` : ''}`}
    title="Облікові періоди" icon={<CalendarRange size={17} aria-hidden="true"/>}
    action={<div className={'leave-period-tools' + (settings ? ' has-settings' : '')}>
      {settings}
      <span className="leave-period-tools-status" ref={setHeadingActions}>{controls}</span>
    </div>}>
    <div className={'leave-accounting-periods-content' + (editing ? ' is-editing' : '')}>
      {children(headingActions)}
    </div>
    {nextPeriod && <div className="leave-period-next-boundary">
      <hr className="leave-period-divider"/>
      {nextPeriod}
    </div>}
  </InfoSection>
}
