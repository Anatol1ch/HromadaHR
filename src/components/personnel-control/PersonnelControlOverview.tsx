import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Award, BadgePercent, CalendarClock, CalendarDays, Check, ChevronDown, CircleAlert, ClipboardList, Ellipsis, Eye, FileQuestion, Info, RefreshCw, RotateCcw, Umbrella, X } from 'lucide-react'
import type { PersonnelIssue, ControlCategory, ControlDirection } from '../../../shared/personnel-control'
import type { PersonnelControlModel } from './usePersonnelControl'
import Select from '../Select'
import InfoSection from '../InfoSection'
import Alert from '../Alert'
import DataState from '../DataState'
import { formatDate } from '../../lib/dates'
import { navigateTabs } from '../../lib/tabNavigation'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'

export const directionLabels: Record<ControlDirection, string> = {
  allowance: 'Надбавки', rank: 'Ранги', service_leave: 'Додаткові відпустки',
}

const categoryLabels: Record<ControlCategory, string> = {
  due: 'Настав строк', review_needed: 'Потребує звірки', upcoming: 'Наближається перевірка', data_incomplete: 'Неповні відомості',
}
const summaryCategoryLabels: Record<ControlCategory, string> = {
  due: 'Настав строк перевірки', review_needed: 'Потребує звірки', upcoming: 'Наближається перевірка', data_incomplete: 'Неповні дані',
}

const categories: { value: ControlCategory; title: string; icon: typeof CircleAlert; tone: string }[] = [
  { value: 'due', title: 'Настав строк перевірки', icon: CircleAlert, tone: 'due' },
  { value: 'review_needed', title: 'Потребує звірки', icon: Eye, tone: 'review' },
  { value: 'upcoming', title: 'Наближається перевірка', icon: CalendarClock, tone: 'upcoming' },
  { value: 'data_incomplete', title: 'Неповні кадрові відомості', icon: FileQuestion, tone: 'incomplete' },
]

const directions: Record<ControlDirection, { icon: typeof Award; label: string }> = {
  allowance: { icon: BadgePercent, label: directionLabels.allowance },
  rank: { icon: Award, label: directionLabels.rank },
  service_leave: { icon: Umbrella, label: directionLabels.service_leave },
}

const stateLabels = { active: 'Актуальні', snoozed: 'Відкладені', reviewed: 'Переглянуті' } as const
type ReminderState = keyof typeof stateLabels

export function IssueSummary({ issue, onOpen }: { issue: PersonnelIssue; onOpen: (issue: PersonnelIssue) => void }) {
  return <><div className="control-issue-heading"><strong>{issue.title}</strong><span>{summaryCategoryLabels[issue.category]}</span></div>
    <p>{issue.employeeName} · {directionLabels[issue.direction]}</p><p className="employee-hint">{issue.explanation}</p>
    {issue.dates.length > 0 && <ul className="control-dates">{issue.dates.map(date => <li key={date.source + date.date}>Орієнтовний прогноз: {formatDate(date.date)}</li>)}</ul>}
    {issue.state === 'snoozed' && issue.snoozedUntil && <p className="employee-hint">Відкладено до {formatDate(issue.snoozedUntil)}</p>}
    {issue.state === 'reviewed' && <p className="employee-hint">Переглянуто. Це не підтверджує оформлення кадрового рішення.</p>}
    <button type="button" className="secondary-button" onClick={() => onOpen(issue)} tabIndex={-1}>Відкрити картку</button>
  </>
}

function EmployeeLink({ issue, onOpen }: { issue: PersonnelIssue; onOpen: (issue: PersonnelIssue) => void }) {
  return <button type="button" className="control-employee-link" onClick={() => onOpen(issue)} tabIndex={-1}>
    {issue.employeeName}<span className="control-sr-only"> — відкрити картку працівника</span>
  </button>
}

function IssueActions({ issue, busy, mutate, onOpen, focusList }: {
  issue: PersonnelIssue; busy: boolean; mutate: PersonnelControlModel['mutate']
  onOpen: (issue: PersonnelIssue) => void; focusList: () => void
}) {
  const [open, setOpen] = useState(false)
  const [opensAbove, setOpensAbove] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const element = menu.current
    const triggerRect = trigger.current?.getBoundingClientRect()
    const menuHeight = element?.scrollHeight ?? 0
    setOpensAbove(Boolean(triggerRect && window.innerHeight - triggerRect.bottom < menuHeight + 8 && triggerRect.top > menuHeight + 8))
    const items = () => Array.from(element?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    items()[0]?.focus({ preventScroll: true })
    const keydown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus({ preventScroll: true }); return
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
      const controls = items()
      if (!controls.length) return
      event.preventDefault()
      const current = controls.indexOf(document.activeElement as HTMLButtonElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + controls.length) % controls.length
      controls[next]?.focus({ preventScroll: true })
    }
    const pointerdown = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !element?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', keydown)
    document.addEventListener('pointerdown', pointerdown)
    return () => { document.removeEventListener('keydown', keydown); document.removeEventListener('pointerdown', pointerdown) }
  }, [open])

  const changeState = async (state: 'active' | 'reviewed' | 'snoozed', days?: 1 | 7 | 30) => {
    setOpen(false)
    const input = state === 'snoozed'
      ? { id: issue.id, fingerprint: issue.fingerprint, state, days: days ?? 1 }
      : { id: issue.id, fingerprint: issue.fingerprint, state }
    await mutate(input)
    requestAnimationFrame(focusList)
  }

  const openEmployee = () => { setOpen(false); onOpen(issue) }
  return <div className="control-row-actions">
    <button ref={trigger} type="button" className="control-row-menu-trigger" aria-label={`Дії: ${issue.title}, ${issue.employeeName}`} aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} disabled={busy} onClick={() => setOpen(value => !value)} tabIndex={-1}>
      <Ellipsis size={18} aria-hidden="true"/>
    </button>
    {open && <div ref={menu} id={menuId} className={`control-row-menu${opensAbove ? ' is-above' : ''}`} role="menu" aria-label={`Дії для питання «${issue.title}»`}>
      <button type="button" role="menuitem" disabled={busy} onClick={openEmployee} tabIndex={-1}><span><Eye size={15} aria-hidden="true"/>Відкрити картку</span></button>
      {issue.state === 'active' ? <>
        <button type="button" role="menuitem" disabled={busy} onClick={() => void changeState('reviewed')} tabIndex={-1}><span><Check size={15} aria-hidden="true"/>Позначити переглянутим</span></button>
        <div className="control-menu-divider" role="separator"/>
        <span className="control-menu-label">Відкласти</span>
        {[1, 7, 30].map(days => <button key={days} type="button" role="menuitem" disabled={busy} onClick={() => void changeState('snoozed', days as 1 | 7 | 30)} tabIndex={-1}><span><CalendarDays size={15} aria-hidden="true"/>На {days} {days === 1 ? 'день' : 'днів'}</span></button>)}
      </> : <button type="button" role="menuitem" disabled={busy} onClick={() => void changeState('active')} tabIndex={-1}><span><RotateCcw size={15} aria-hidden="true"/>Повернути до актуальних</span></button>}
      <button type="button" className="control-menu-close" aria-label="Закрити меню дій" onClick={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }} tabIndex={-1}><X size={14} aria-hidden="true"/></button>
    </div>}
  </div>
}

function IssueRow({ issue, busy, mutate, onOpen, focusList }: {
  issue: PersonnelIssue; busy: boolean; mutate: PersonnelControlModel['mutate']
  onOpen: (issue: PersonnelIssue) => void; focusList: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const DirectionIcon = directions[issue.direction].icon
  const tone = categories.find(item => item.value === issue.category)?.tone ?? 'upcoming'
  const statusLabel = issue.state === 'active' ? categoryLabels[issue.category] : stateLabels[issue.state]

  return <li className={`control-issue-row tone-${tone}`}>
    <span className="control-issue-icon" aria-hidden="true"><DirectionIcon size={18}/></span>
    <div className="control-issue-main">
      <div className="control-issue-title-line"><strong>{issue.title}</strong><span className={`control-issue-badge control-badge-${tone}`}><span className="control-badge-mark" aria-hidden="true"/>{statusLabel}</span></div>
      <div className="control-issue-meta"><EmployeeLink issue={issue} onOpen={onOpen}/><span className="control-issue-direction">{directions[issue.direction].label}</span>
        {issue.date && <span className="control-issue-date"><CalendarDays size={14} aria-hidden="true"/>Прогноз · {formatDate(issue.date)}</span>}
        {issue.state === 'snoozed' && issue.snoozedUntil && <span className="control-issue-date">До {formatDate(issue.snoozedUntil)}</span>}
      </div>
    </div>
    <div className="control-issue-tools">
      <IssueActions issue={issue} busy={busy} mutate={mutate} onOpen={onOpen} focusList={focusList}/>
      <button type="button" className={`control-issue-expand${expanded ? ' is-expanded' : ''}`} aria-label={`${expanded ? 'Згорнути' : 'Розгорнути'} подробиці: ${issue.title}, ${issue.employeeName}`} aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded(value => !value)} tabIndex={-1}>
        <ChevronDown size={17} aria-hidden="true"/>
      </button>
    </div>
    <div id={detailsId} className={`control-issue-disclosure${expanded ? ' is-open' : ''}`} aria-hidden={!expanded} inert={!expanded}>
      <div className="control-issue-disclosure-clip"><div className="control-issue-details">
        <p>{issue.explanation}</p>
        {issue.dates.length > 0 && <ul>{issue.dates.map(date => <li key={date.source + date.date}><CalendarDays size={14} aria-hidden="true"/><span>Орієнтовний прогноз: <strong>{formatDate(date.date)}</strong></span></li>)}</ul>}
        {issue.state === 'snoozed' && issue.snoozedUntil && <p className="control-issue-state-note">Нагадування відкладено до {formatDate(issue.snoozedUntil)}.</p>}
        {issue.state === 'reviewed' && <p className="control-issue-state-note">Перегляд не підтверджує оформлення кадрового рішення.</p>}
      </div></div>
    </div>
  </li>
}

export default function PersonnelControlOverview({ model, onOpen, navigationGuard }: {
  model: PersonnelControlModel; onOpen: (issue: PersonnelIssue) => void; navigationGuard: RefObject<NavigationGuard>
}) {
  const [direction, setDirection] = useState('')
  const [state, setState] = useState<ReminderState>('active')
  const [category, setCategory] = useState<ControlCategory | ''>('')
  const owner = useRef<HTMLDivElement>(null)
  const listHeading = useRef<HTMLHeadingElement>(null)
  const tabId = useId()
  const panelId = useId()
  useUnsavedChanges(false, model.pending, navigationGuard, owner)

  const issues = model.data?.issues ?? []
  const active = issues.filter(issue => issue.state === 'active')
  const counts: Record<ControlCategory, number> = {
    due: active.filter(issue => issue.category === 'due').length,
    review_needed: active.filter(issue => issue.category === 'review_needed').length,
    upcoming: active.filter(issue => issue.category === 'upcoming').length,
    data_incomplete: active.filter(issue => issue.category === 'data_incomplete').length,
  }
  const stateCounts: Record<ReminderState, number> = {
    active: model.data?.activeCount ?? 0,
    snoozed: issues.filter(issue => issue.state === 'snoozed').length,
    reviewed: issues.filter(issue => issue.state === 'reviewed').length,
  }
  const items = issues.filter(issue => issue.state === state && (!direction || issue.direction === direction) && (!category || issue.category === category))
  const focusList = () => listHeading.current?.focus({ preventScroll: true })
  const selectCategory = (value: string) => {
    setCategory(value as ControlCategory | '')
    if (value) setState('active')
  }
  const chooseMetric = (value: ControlCategory) => {
    const selected = state === 'active' && category === value
    setState('active')
    setCategory(selected ? '' : value)
  }
  const directionOptions = [{ value: '', label: 'Усі напрями' }, ...Object.entries(directionLabels).map(([value, label]) => ({ value, label }))]
  const categoryOptions = [{ value: '', label: 'Усі категорії' }, ...categories.map(({ value, title }) => ({ value, label: title }))]

  return <div ref={owner} className="employees-workspace page-transition control-overview">
    <header className="page-heading control-overview-heading"><div><h1>Огляд</h1><p className="subtitle">Кадрові питання, що потребують уваги</p></div></header>
    {model.error && <Alert variant="error" action={<button type="button" onClick={() => void model.refresh()} tabIndex={-1}>Повторити</button>}>{model.error}</Alert>}
    {!model.data ? (!model.error ? <DataState kind="loading" message="Формування кадрового огляду…" description="Робочий простір залишається доступним під час оновлення."/> : null) : <>
      <div className="control-metric-grid" role="group" aria-label="Актуальні кадрові питання за категоріями">
        {categories.map(({ value, title, icon: Icon, tone }) => <button key={value} type="button" className={`control-metric-card tone-${tone}${state === 'active' && category === value ? ' is-selected' : ''}`} aria-pressed={state === 'active' && category === value} aria-label={`${title}: ${counts[value]}`} onClick={() => chooseMetric(value)} tabIndex={-1}>
          <span className="control-metric-icon"><Icon size={18} aria-hidden="true"/></span><span className="control-metric-copy"><span>{title}</span><strong>{counts[value]}</strong></span>
        </button>)}
      </div>
      <InfoSection title="Кадрові питання" icon={<ClipboardList size={18}/>} className="control-register" action={<button className="secondary-button control-refresh" type="button" disabled={model.busy} onClick={() => void model.refresh()} tabIndex={-1}><RefreshCw size={15} aria-hidden="true"/><span>Оновити</span></button>}>
        <div className="settings-section-nav control-state-tabs" role="tablist" aria-label="Стан нагадувань" onKeyDown={navigateTabs}>
          {(Object.keys(stateLabels) as ReminderState[]).map(value => <button key={value} type="button" id={`${tabId}-${value}`} role="tab" aria-controls={panelId} aria-selected={state === value} tabIndex={state === value ? 0 : -1} className={`settings-section-current control-state-tab${state === value ? ' is-selected' : ''}`} onClick={() => setState(value)}><span>{stateLabels[value]}</span><span className="control-state-count">{stateCounts[value]}</span></button>)}
        </div>
        <div className="control-register-tools">
          <Select label="Напрям кадрового питання" value={direction} onChange={setDirection} options={directionOptions}/>
          <Select label="Категорія кадрового питання" value={category} onChange={selectCategory} options={categoryOptions}/>
        </div>
        <div id={panelId} role="tabpanel" aria-labelledby={`${tabId}-${state}`} className="control-register-panel" tabIndex={-1}>
          <h2 ref={listHeading} className="control-sr-only" tabIndex={-1}>{stateLabels[state]} кадрові питання</h2>
          {items.length > 0 ? <ul className="control-issue-list">{items.map(issue => <IssueRow key={issue.id} issue={issue} busy={model.busy} mutate={model.mutate} onOpen={onOpen} focusList={focusList}/>)}</ul> : issues.length === 0 ? <DataState kind="empty" message="Поки немає кадрових питань для контролю." description="Кадрові питання з’являться тут, коли для цього будуть відповідні відомості."/> : state === 'active' && active.length === 0 && !category && !direction ? <DataState kind="empty" message="Актуальних кадрових питань немає." description="Перегляньте відкладені або вже переглянуті питання за потреби."/> : <DataState kind="search" message="За вибраними фільтрами записів немає." description="Змініть стан, напрям або категорію."/>}
        </div>
      </InfoSection>
      <Alert variant="info" icon={<Info className="ui-alert-icon" size={19} aria-hidden="true"/>} className="control-overview-note">
        Прогнозні дати є орієнтовними. Перегляд або відкладення нагадування не означає прийняття кадрового рішення.
      </Alert>
    </>}
  </div>
}
