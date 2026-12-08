import { Fragment, useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Award, BadgePercent, CalendarClock, CalendarDays, Check, ChevronDown, CircleAlert, ClipboardList, Clock3, Eye, FileQuestion, FilterX, Info, RefreshCw, RotateCcw, Umbrella } from 'lucide-react'
import type { PersonnelIssue, ControlCategory, ControlDirection } from '../../../shared/personnel-control'
import type { PersonnelControlModel } from './usePersonnelControl'
import Select from '../Select'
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
  { value: 'due', title: 'Настав строк', icon: CircleAlert, tone: 'due' },
  { value: 'review_needed', title: 'Потребує звірки', icon: Eye, tone: 'review' },
  { value: 'upcoming', title: 'Наближається перевірка', icon: CalendarClock, tone: 'upcoming' },
  { value: 'data_incomplete', title: 'Неповні відомості', icon: FileQuestion, tone: 'incomplete' },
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
  return <button type="button" className="control-employee-link" tabIndex={-1} onClick={() => onOpen(issue)}>
    {issue.employeeName}<span className="control-sr-only"> — відкрити картку працівника</span>
  </button>
}

function SnoozeMenu({ issue, busy, mutate, onMutationDone }: { issue: PersonnelIssue; busy: boolean; mutate: PersonnelControlModel['mutate']; onMutationDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [opensAbove, setOpensAbove] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const triggerRect = trigger.current?.getBoundingClientRect()
    const menuHeight = menu.current?.scrollHeight ?? 0
    setOpensAbove(Boolean(triggerRect && window.innerHeight - triggerRect.bottom < menuHeight + 8 && triggerRect.top > menuHeight + 8))
    const items = () => Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    items()[0]?.focus({ preventScroll: true })
    const keydown = (event: KeyboardEvent) => {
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
      if (!trigger.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', keydown)
    document.addEventListener('pointerdown', pointerdown)
    return () => { document.removeEventListener('keydown', keydown); document.removeEventListener('pointerdown', pointerdown) }
  }, [open])

  return <div className="control-snooze-wrap">
    <button ref={trigger} type="button" className="control-table-action" aria-label={`Відкласти: ${issue.title}, ${issue.employeeName}`} title="Відкласти" aria-haspopup="menu" aria-expanded={open} aria-controls={id} tabIndex={-1} disabled={busy} onClick={() => setOpen(value => !value)}>
      <Clock3 size={17} aria-hidden="true"/>
    </button>
    {open && <div ref={menu} id={id} className={`control-snooze-menu${opensAbove ? ' is-above' : ''}`} role="menu" aria-label={`Строк відкладення для «${issue.title}»`}>
      {[1, 7, 30].map(days => <button key={days} type="button" role="menuitem" tabIndex={-1} disabled={busy} onClick={() => { setOpen(false); void mutate({ id: issue.id, fingerprint: issue.fingerprint, state: 'snoozed', days: days as 1 | 7 | 30 }).then(() => requestAnimationFrame(onMutationDone)) }}>
        На {days} {days === 1 ? 'день' : 'днів'}
      </button>)}
    </div>}
  </div>
}

function IssueRows({ issue, busy, mutate, onOpen, onMutationDone }: {
  issue: PersonnelIssue; busy: boolean; mutate: PersonnelControlModel['mutate']; onOpen: (issue: PersonnelIssue) => void; onMutationDone: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const DirectionIcon = directions[issue.direction].icon
  const tone = categories.find(item => item.value === issue.category)?.tone ?? 'upcoming'
  const statusLabel = issue.state === 'active' ? categoryLabels[issue.category] : stateLabels[issue.state]

  return <Fragment>
    <tr className={`control-table-row tone-${tone}`}>
      <td data-label="ПІБ"><EmployeeLink issue={issue} onOpen={onOpen}/></td>
      <td data-label="Категорія"><span className="control-table-direction"><DirectionIcon size={16} aria-hidden="true"/>{directions[issue.direction].label}</span></td>
      <td data-label="Що треба перевірити"><span className="control-table-question">{issue.title}</span></td>
      <td data-label="Статус"><span className={`control-issue-badge control-badge-${tone}`}><span className="control-badge-mark" aria-hidden="true"/>{statusLabel}</span>{issue.state !== 'active' && <span className="control-status-reason">{categoryLabels[issue.category]}</span>}</td>
      <td data-label="Прогноз" className="control-table-date">{issue.date ? formatDate(issue.date) : <span aria-label="Немає прогнозної дати">—</span>}</td>
      <td data-label="Дії" className="control-table-actions">
        <button type="button" className="control-table-action" aria-label={`Відкрити картку: ${issue.employeeName}`} title="Відкрити картку" tabIndex={-1} onClick={() => onOpen(issue)}><Eye size={17} aria-hidden="true"/></button>
        {issue.state === 'active' ? <>
          <button type="button" className="control-table-action" aria-label={`Позначити переглянутим: ${issue.title}, ${issue.employeeName}`} title="Позначити переглянутим" tabIndex={-1} disabled={busy} onClick={() => void mutate({ id: issue.id, fingerprint: issue.fingerprint, state: 'reviewed' }).then(() => requestAnimationFrame(onMutationDone))}><Check size={17} aria-hidden="true"/></button>
          <SnoozeMenu issue={issue} busy={busy} mutate={mutate} onMutationDone={onMutationDone}/>
        </> : <button type="button" className="control-table-action" aria-label={`Повернути до актуальних: ${issue.title}, ${issue.employeeName}`} title="Повернути до актуальних" tabIndex={-1} disabled={busy} onClick={() => void mutate({ id: issue.id, fingerprint: issue.fingerprint, state: 'active' }).then(() => requestAnimationFrame(onMutationDone))}><RotateCcw size={17} aria-hidden="true"/></button>}
        <button type="button" className={`control-table-action control-table-expand${expanded ? ' is-expanded' : ''}`} aria-label={`${expanded ? 'Згорнути' : 'Розгорнути'} подробиці: ${issue.title}, ${issue.employeeName}`} title={expanded ? 'Згорнути подробиці' : 'Розгорнути подробиці'} aria-expanded={expanded} aria-controls={detailsId} tabIndex={-1} onClick={() => setExpanded(value => !value)}><ChevronDown size={17} aria-hidden="true"/></button>
      </td>
    </tr>
    <tr className={`control-details-row${expanded ? ' is-open' : ''}`} aria-hidden={!expanded}>
      <td colSpan={6}>
        <div id={detailsId} className="control-details-collapse" inert={!expanded}>
          <div className="control-details-surface">
            <h3>Підстава для перевірки</h3>
            <p>{issue.explanation}</p>
            {issue.dates.length > 0 && <ul>{issue.dates.map(date => <li key={date.source + date.date}><CalendarDays size={15} aria-hidden="true"/><span>Орієнтовний прогноз: <strong>{formatDate(date.date)}</strong></span></li>)}</ul>}
            {issue.state === 'snoozed' && issue.snoozedUntil && <p className="control-issue-state-note">Нагадування відкладено до {formatDate(issue.snoozedUntil)}.</p>}
            {issue.state === 'reviewed' && <p className="control-issue-state-note">Перегляд не підтверджує оформлення кадрового рішення.</p>}
          </div>
        </div>
      </td>
    </tr>
  </Fragment>
}

export default function PersonnelControlOverview({ model, onOpen, navigationGuard }: {
  model: PersonnelControlModel; onOpen: (issue: PersonnelIssue) => void; navigationGuard: RefObject<NavigationGuard>
}) {
  const [direction, setDirection] = useState<ControlDirection | ''>('')
  const [state, setState] = useState<ReminderState>('active')
  const [category, setCategory] = useState<ControlCategory | ''>('')
  const owner = useRef<HTMLDivElement>(null)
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
    active: active.length,
    snoozed: issues.filter(issue => issue.state === 'snoozed').length,
    reviewed: issues.filter(issue => issue.state === 'reviewed').length,
  }
  const items = issues.filter(issue => issue.state === state && (!direction || issue.direction === direction) && (!category || issue.category === category))
  const focusStateTab = () => document.getElementById(`${tabId}-${state}`)?.focus({ preventScroll: true })
  const hasFilters = !!direction || !!category
  const selectCategory = (value: string) => setCategory(value as ControlCategory | '')
  const chooseMetric = (value: ControlCategory) => {
    const selected = state === 'active' && category === value && !direction
    setState('active')
    setCategory(selected ? '' : value)
    setDirection('')
  }
  const clearFilters = () => { setDirection(''); setCategory('') }
  const directionOptions = [{ value: '', label: 'Усі напрями' }, ...Object.entries(directionLabels).map(([value, label]) => ({ value, label }))]
  const categoryOptions = [{ value: '', label: 'Усі категорії' }, ...categories.map(({ value, title }) => ({ value, label: title }))]

  return <div ref={owner} className="employees-workspace page-transition control-overview">
    <header className="page-heading control-overview-heading"><div><h1>Огляд</h1><p className="subtitle">Кадрові питання, що потребують уваги</p></div></header>
    {model.error && <Alert variant="error" action={<button type="button" onClick={() => void model.refresh()} tabIndex={-1}>Повторити</button>}>{model.error}</Alert>}
    {!model.data ? (!model.error ? <DataState kind="loading" message="Формування кадрового огляду…" description="Робочий простір залишається доступним під час оновлення."/> : null) : <>
      <div className="control-metric-grid" role="group" aria-label="Актуальні кадрові питання за категоріями">
        {categories.map(({ value, title, icon: Icon, tone }) => <button key={value} type="button" className={`control-metric-card tone-${tone}${state === 'active' && category === value && !direction ? ' is-selected' : ''}`} aria-pressed={state === 'active' && category === value && !direction} aria-label={`${title}: ${counts[value]}`} tabIndex={-1} onClick={() => chooseMetric(value)}>
          <Icon className="control-metric-icon" size={20} aria-hidden="true"/><strong>{counts[value]}</strong><span>{title}</span>
        </button>)}
      </div>
      <section className="control-register" aria-labelledby={`${panelId}-heading`}>
        <header className="control-register-heading"><div><h2 id={`${panelId}-heading`}><ClipboardList size={19} aria-hidden="true"/>Кадрові питання</h2><span>Горизонт: {model.data.settings.horizonDays} днів</span></div></header>
        <div className="settings-section-nav control-state-tabs" role="tablist" aria-label="Стан нагадувань" onKeyDown={navigateTabs}>
          {(Object.keys(stateLabels) as ReminderState[]).map(value => <button key={value} type="button" id={`${tabId}-${value}`} role="tab" aria-controls={panelId} aria-selected={state === value} tabIndex={state === value ? 0 : -1} className={`settings-section-current control-state-tab${state === value ? ' is-selected' : ''}`} onClick={() => setState(value)}><span>{stateLabels[value]}</span><span className="control-state-count">{stateCounts[value]}</span></button>)}
        </div>
        <div className="control-toolbar">
          <div className="control-toolbar-filters">
            <Select label="Напрям кадрового питання" value={direction} onChange={value => setDirection(value as ControlDirection | '')} options={directionOptions}/>
            <Select label="Категорія кадрового питання" value={category} onChange={selectCategory} options={categoryOptions}/>
          </div>
          <div className="control-toolbar-actions">
            {hasFilters && <button type="button" className="secondary-button control-toolbar-button" onClick={clearFilters} title="Скинути фільтри" tabIndex={-1}><FilterX size={17} aria-hidden="true"/><span>Скинути</span></button>}
            <button type="button" className="secondary-button control-toolbar-button control-refresh" aria-label="Оновити кадрові питання" title="Оновити кадрові питання" tabIndex={-1} disabled={model.busy} onClick={() => void model.refresh()}><RefreshCw size={17} aria-hidden="true"/><span>Оновити</span></button>
          </div>
        </div>
        <div id={panelId} role="tabpanel" aria-labelledby={`${tabId}-${state}`} className="control-register-panel">
          {items.length > 0 ? <div className="dictionary-table-wrap control-table-wrap"><table className="dictionary-table control-table"><caption className="control-sr-only">{stateLabels[state]} кадрові питання</caption><colgroup><col className="control-col-employee"/><col className="control-col-direction"/><col className="control-col-question"/><col className="control-col-status"/><col className="control-col-date"/><col className="control-col-actions"/></colgroup><thead><tr><th scope="col">ПІБ</th><th scope="col">Категорія</th><th scope="col">Що треба перевірити</th><th scope="col">Статус</th><th scope="col">Прогноз</th><th scope="col">Дії</th></tr></thead><tbody>{items.map(issue => <IssueRows key={issue.id} issue={issue} busy={model.busy} mutate={model.mutate} onOpen={onOpen} onMutationDone={focusStateTab}/>)}</tbody></table></div>
            : issues.length === 0 ? <DataState kind="empty" message="Кадрових питань для контролю немає." description="Це не підтверджує повноту або правильність усіх кадрових відомостей."/>
              : hasFilters ? <DataState kind="search" message="За вибраними фільтрами записів немає." description="Скиньте або змініть фільтри, щоб побачити інші питання."/>
                : state === 'active' ? <DataState kind="empty" message="Актуальних кадрових питань немає." description="Це означає лише, що зараз немає активних нагадувань. Перегляньте інші вкладки за потреби."/>
                  : <DataState kind="empty" message={`Немає ${state === 'snoozed' ? 'відкладених' : 'переглянутих'} питань.`} description="У цій вкладці поки немає записів."/>}
        </div>
      </section>
      <Alert variant="info" icon={<Info className="ui-alert-icon" size={19} aria-hidden="true"/>} className="control-overview-note">
        Прогнозні дати є орієнтовними. Перегляд або відкладення нагадування не означає прийняття кадрового рішення. Неповні відомості відображаються в Огляді, але не входять до лічильника дзвінка.
      </Alert>
    </>}
  </div>
}
