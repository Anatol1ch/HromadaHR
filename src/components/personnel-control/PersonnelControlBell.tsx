import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Award, BadgePercent, Bell, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, Umbrella, X } from 'lucide-react'
import type { ControlCategory, ControlDirection, PersonnelIssue } from '../../../shared/personnel-control'
import { formatDate } from '../../lib/dates'
import Alert from '../Alert'
import DataState from '../DataState'
import { overviewIssueTitle } from './PersonnelControlOverview'
import type { PersonnelControlModel } from './usePersonnelControl'

const categories: Record<ControlCategory, { label: string; tone: string }> = {
  due: { label: 'Час перевірити', tone: 'due' },
  review_needed: { label: 'Потребує уточнення', tone: 'review' },
  upcoming: { label: 'Незабаром', tone: 'upcoming' },
  data_incomplete: { label: 'Неповні відомості', tone: 'incomplete' },
}
const directionIcons: Record<ControlDirection, typeof Award> = {
  allowance: BadgePercent, rank: Award, service_leave: Umbrella,
}
const plural = new Intl.PluralRules('uk-UA')
function notificationWord(count: number) {
  const form = plural.select(count)
  return form === 'one' ? 'сповіщення' : form === 'few' ? 'сповіщення' : 'сповіщень'
}

function NotificationItem({ issue, onOpen }: { issue: PersonnelIssue; onOpen: () => void }) {
  const Icon = directionIcons[issue.direction]
  const category = categories[issue.category]
  return <button type="button" className={`control-notification-item tone-${category.tone}`} tabIndex={-1} onClick={onOpen}>
    <span className="control-notification-item-main">
      <span className="control-notification-icon"><Icon size={20} aria-hidden="true"/></span>
      <span className="control-notification-copy"><strong>{issue.employeeName}</strong><span>{overviewIssueTitle(issue)}</span></span>
      <ChevronRight className="control-notification-chevron" size={17} aria-hidden="true"/>
    </span>
    <span className="control-notification-item-meta">
      <span className={`control-issue-badge control-badge-${category.tone}`}><span className="control-badge-mark" aria-hidden="true"/>{category.label}</span>
      {issue.date && <span className="control-notification-date"><CalendarDays size={15} aria-hidden="true"/>{formatDate(issue.date)}</span>}
    </span>
  </button>
}

export default function PersonnelControlBell({ model, onOpen, onOverview }: {
  model: PersonnelControlModel
  onOpen: (issue: PersonnelIssue, done: () => void) => void
  onOverview: (done: () => void) => void
}) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()
  const titleId = useId()
  const items = model.data?.issues.filter(issue => issue.state === 'active' && issue.category !== 'data_incomplete') ?? []
  const count = model.data?.activeCount
  const buttonLabel = model.error ? 'Кадрові нагадування: дані недоступні' : `Кадрові нагадування: ${count === undefined ? 'завантаження' : count}`

  function placePanel() {
    const rect = trigger.current?.getBoundingClientRect()
    if (!rect) return
    const width = Math.min(460, Math.max(0, window.innerWidth - 24))
    const top = rect.bottom + 8
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
    setPosition(previous => previous?.top === top && previous.left === left ? previous : { top, left })
  }
  useLayoutEffect(() => {
    if (open) placePanel()
  }, [open])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('.modal-backdrop')) {
        event.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('resize', placePanel)
    document.addEventListener('scroll', placePanel, true)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('resize', placePanel)
      document.removeEventListener('scroll', placePanel, true)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const close = () => setOpen(false)
  return <>
    <button ref={trigger} type="button" className={`topbar-icon-button control-bell${open ? ' is-open' : ''}`}
      aria-label={buttonLabel} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined}
      onClick={() => { if (open) close(); else { placePanel(); setOpen(true); model.ensureFresh() } }} tabIndex={-1}>
      <Bell size={20} aria-hidden="true"/>
      {count !== undefined && count > 0 && <span key={count} className="control-bell-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </button>
    {position && createPortal(<section ref={panel} id={panelId} role="dialog" aria-labelledby={titleId}
      aria-hidden={!open} inert={!open} className={`control-notification-panel${open ? ' is-open' : ''}`}
      style={{ top: position.top, left: position.left, maxHeight: `calc(100dvh - ${position.top + 12}px)` }}>
      <header className="control-notification-header">
        <span className="control-notification-header-icon"><Bell size={20} aria-hidden="true"/></span>
        <div><h2 id={titleId}>Сповіщення</h2><p>{count === undefined ? 'Кадрові нагадування' : `${count} ${notificationWord(count)}`}</p></div>
        <button type="button" className="icon-button control-notification-close" aria-label="Закрити сповіщення" tabIndex={-1} onClick={close}><X size={18} aria-hidden="true"/></button>
      </header>
      <div className="control-notification-body">
        {model.error ? <Alert variant="error" className="control-notification-error"
          action={<button type="button" tabIndex={-1} onClick={() => void model.refresh()}>Повторити</button>}>
          Не вдалося завантажити сповіщення.
        </Alert> : !model.data ? <DataState kind="loading" compact message="Завантаження сповіщень…"/>
          : items.length ? <>
            <ul className="control-notification-list">{items.slice(0, 5).map(issue => <li key={issue.id}>
              <NotificationItem issue={issue} onOpen={() => onOpen(issue, close)}/>
            </li>)}</ul>
            {items.length > 5 && <p className="control-notification-more">Показано 5 із {items.length} {notificationWord(items.length)}</p>}
          </> : <DataState kind="empty" className="control-notification-empty" message="Усе гаразд"
            description="Немає актуальних кадрових нагадувань" icon={<span className="control-notification-empty-icon"><CheckCircle2 size={22} aria-hidden="true"/></span>}/>}
      </div>
      <footer className="control-notification-footer">
        <button type="button" className="control-notification-overview" tabIndex={-1} onClick={() => onOverview(close)}>
          <ClipboardList size={18} aria-hidden="true"/><span>Перейти до Огляду</span><ArrowRight size={17} aria-hidden="true"/>
        </button>
      </footer>
    </section>, document.body)}
  </>
}
