import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Award, ArrowRight, BadgePercent, Calculator, CalendarClock, CalendarDays, Check, CheckCheck, ChevronDown, CircleAlert, Clock3, Eye, FileQuestion, FilterX, History, Inbox, RefreshCw, RotateCcw, SlidersHorizontal, TrendingUp, Umbrella } from 'lucide-react'
import type { PersonnelIssue, ControlCategory, ControlDirection } from '../../../shared/personnel-control'
import type { PersonnelControlModel } from './usePersonnelControl'
import Select from '../Select'
import SearchField from '../SearchField'
import RegistryFilterPanel from '../RegistryFilterPanel'
import Alert from '../Alert'
import DataState from '../DataState'
import { formatDate } from '../../lib/dates'
import { navigateTabs } from '../../lib/tabNavigation'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'

export const directionLabels: Record<ControlDirection, string> = {
  allowance: 'Надбавки', rank: 'Ранги', service_leave: 'Додаткові відпустки',
}

const categoryLabels: Record<ControlCategory, string> = {
  due: 'Час перевірити', review_needed: 'Потребує уточнення', upcoming: 'Незабаром', data_incomplete: 'Неповні відомості',
}
const summaryCategoryLabels: Record<ControlCategory, string> = {
  due: 'Настав строк перевірки', review_needed: 'Потребує звірки', upcoming: 'Наближається перевірка', data_incomplete: 'Неповні дані',
}

const categories: { value: ControlCategory; title: string; icon: typeof CircleAlert; tone: string }[] = [
  { value: 'due', title: 'Час перевірити', icon: CircleAlert, tone: 'due' },
  { value: 'review_needed', title: 'Потребує уточнення', icon: Eye, tone: 'review' },
  { value: 'upcoming', title: 'Незабаром', icon: CalendarClock, tone: 'upcoming' },
  { value: 'data_incomplete', title: 'Неповні відомості', icon: FileQuestion, tone: 'incomplete' },
]

const directions: Record<ControlDirection, { icon: typeof Award; label: string }> = {
  allowance: { icon: BadgePercent, label: directionLabels.allowance },
  rank: { icon: Award, label: directionLabels.rank },
  service_leave: { icon: Umbrella, label: directionLabels.service_leave },
}

const stateLabels = { active: 'Актуальні', snoozed: 'Відкладені', reviewed: 'Переглянуті' } as const
type ReminderState = keyof typeof stateLabels
const stateIcons = { active: Inbox, snoozed: Clock3, reviewed: CheckCheck } as const
function metricValue(issue: PersonnelIssue, label: string, value: string) {
  if (issue.direction === 'rank' && (label === 'Поточний ранг' || label === 'Можливий наступний ранг')) return value.replace(/^№\s*/, '')
  if (issue.direction === 'service_leave' && label.includes('тривалість')) return value.replace(/ к\. дн\.$/, ' днів')
  return value
}

function overviewIssueTitle(issue: PersonnelIssue) {
  if (issue.category === 'data_incomplete') {
    const missing = issue.metrics?.find(metric => metric.kind === 'incomplete')
    if (missing?.label === 'Поточний ранг' && missing.value === 'Не внесено') return 'Не внесено поточний ранг'
    if (missing?.label === 'Підтверджена надбавка' && missing.value === 'Не внесена') return 'Не внесено розмір надбавки'
    if (issue.direction === 'allowance' && issue.title === 'Уточнити опорний стаж') return 'Уточнити облік стажу'
    return issue.direction === 'rank' ? 'Уточнити відомості про ранг' : 'Уточнити кадрові відомості'
  }
  if (issue.direction === 'allowance') return 'Надбавка за вислугу років'
  if (issue.direction === 'service_leave') return 'Додаткова відпустка за стаж ОМС'
  if (issue.title.startsWith('Перевірити можливість присвоєння ')) return issue.title.replace('Перевірити можливість присвоєння ', 'Можливе присвоєння ')
  return 'Відомості про ранг'
}

function incompleteDetail(issue: PersonnelIssue) {
  const incompleteMetrics = (issue.metrics ?? []).filter(metric => metric.kind === 'incomplete')
  const details = incompleteMetrics.map(metric => {
    if (metric.label === 'Поточний ранг' && metric.value === 'Не внесено') return 'ранг'
    if (metric.label === 'Підтверджена надбавка' && metric.value === 'Не внесена') return 'розмір встановленої надбавки'
    if (metric.label === 'Категорія посади' && metric.value === 'Не внесена') return 'категорію посади'
    if (metric.label === 'Дата призначення' && metric.value === 'Не внесена') return 'дату призначення'
    if (metric.label === 'Походження рангу') return 'походження рангу'
    return metric.label === 'Для прогнозу бракує' ? metric.value : metric.label.toLocaleLowerCase('uk')
  })
  if (issue.direction === 'allowance' && details.includes('розмір встановленої надбавки')) return 'Внесіть розмір встановленої надбавки в картці працівника.'
  if (incompleteMetrics.some(metric => metric.label === 'Для прогнозу бракує' && metric.value === 'Підтвердженого обліку стажу')) return 'Внесіть підтверджений облік стажу в картці працівника.'
  if (incompleteMetrics.some(metric => metric.label === 'Для прогнозу бракує')) return 'Перевірте вихідні відомості стажу в картці працівника.'
  if (!details.length) return 'Перевірте відомості в картці працівника.'
  return `Заповніть у картці працівника: ${[...new Set(details)].join(', ')}.`
}

function overviewAlert(issue: PersonnelIssue) {
  if (issue.category === 'data_incomplete') return { title: 'Бракує кадрових відомостей', text: incompleteDetail(issue) }
  if (issue.direction === 'allowance') {
    const text = issue.category === 'review_needed'
      ? 'Встановлена надбавка відрізняється від розрахункової.'
      : issue.category === 'upcoming'
        ? 'Наближається дата досягнення наступного порогу стажу.'
        : 'Досягнуто чергового розрахункового порогу стажу. Перевірте розмір надбавки.'
    return { title: 'Надбавка за вислугу', text }
  }
  if (issue.direction === 'rank') return {
    title: 'Черговий ранг',
    text: issue.category === 'upcoming' ? 'Наближається розрахунковий строк присвоєння чергового рангу.' : 'Настав розрахунковий строк присвоєння чергового рангу.',
  }
  if (issue.category === 'upcoming') return { title: 'Додаткова відпустка', text: 'Наближається дата збільшення розрахункової тривалості додаткової відпустки.' }
  if (issue.category === 'due') return { title: 'Додаткова відпустка', text: 'Досягнуто порогу додаткової відпустки. Перевірте право та її тривалість.' }
  return {
    title: 'Додаткова відпустка',
    text: 'Перевірте право на додаткову відпустку та її тривалість.',
  }
}

function durationValue(value: string) { return value.replace(/ к\. дн\.$/, ' днів') }

function DetailSide({ title, value, icon: Icon, note, noteIcon: NoteIcon, date, className = '' }: {
  title: string; value: string; icon: typeof Award; note?: string; noteIcon?: typeof Award; date?: string; className?: string
}) {
  const detailClasses = [className, note || NoteIcon ? 'has-note' : '', date ? 'has-date' : ''].filter(Boolean).join(' ')
  return <div className={`control-detail-side${detailClasses ? ` ${detailClasses}` : ''}`}>
    <span className="control-detail-metric-icon"><Icon size={20} aria-hidden="true"/></span>
    <strong className={`control-detail-side-value${value === 'Не внесено' ? ' is-missing' : ''}`}>{value}</strong>
    <span className="control-detail-side-title">{title}</span>
    {(note || NoteIcon) && <span className="control-detail-side-note">{NoteIcon && <NoteIcon size={15} aria-hidden="true"/>}{note}</span>}
    {date && <span className="control-detail-side-date"><CalendarDays size={16} aria-hidden="true"/>{formatDate(date)}</span>}
  </div>
}

function DetailDate({ value }: { value: string }) {
  return <DetailSide title="Орієнтовна дата" value={formatDate(value)} icon={CalendarDays}/>
}

function DetailArrow() {
  return <span className="control-detail-arrow" aria-hidden="true"><span className="control-detail-arrow-segment"/><span className="control-detail-arrow-icon"><ArrowRight size={18}/></span><span className="control-detail-arrow-segment"/></span>
}

type DetailSideData = { title: string; value: string; icon: typeof Award; note?: string; noteIcon?: typeof Award; date?: string; className?: string }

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
  return <button type="button" className="control-employee-link employee-name" tabIndex={-1} onClick={() => onOpen(issue)}>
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
    <button ref={trigger} type="button" className="table-action control-table-action" aria-label={`Відкласти: ${issue.title}, ${issue.employeeName}`} title="Відкласти" aria-haspopup="menu" aria-expanded={open} aria-controls={id} tabIndex={-1} disabled={busy} onClick={() => setOpen(value => !value)}>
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
  const category = categories.find(item => item.value === issue.category)
  const tone = category?.tone ?? 'upcoming'
  const CategoryIcon = category?.icon ?? FileQuestion
  const statusLabel = issue.state === 'active' ? categoryLabels[issue.category] : stateLabels[issue.state]
  const hasSnoozeDate = issue.state === 'snoozed' && !!issue.snoozedUntil
  const sourceMetrics = issue.metrics ?? []
  const confirmed = sourceMetrics.filter(metric => metric.kind === 'confirmed')
  const calculated = sourceMetrics.filter(metric => metric.kind === 'calculated')
  const incomplete = sourceMetrics.filter(metric => metric.kind === 'incomplete')
  const hasUsefulMetrics = sourceMetrics.some(metric => metric.kind !== 'incomplete')
  let leftSide: DetailSideData | undefined
  let rightSide: DetailSideData | undefined
  let dateSide: string | undefined
  const extraDetails: string[] = []

  if (issue.direction === 'allowance') {
    const currentMetric = confirmed.find(metric => metric.label === 'Підтверджена надбавка')
    const calculatedMetric = calculated.find(metric => metric.label === 'Розрахункова надбавка')
    const missingCurrent = incomplete.find(metric => metric.label === 'Підтверджена надбавка')
    const thresholds = sourceMetrics.filter(metric => metric.kind === 'forecast' && metric.label.startsWith('Поріг надбавки · '))
    const currentThreshold = thresholds.find(metric => metric.relatedDate === issue.date) ?? thresholds[0]
    const otherThresholds = thresholds.filter(metric => metric !== currentThreshold)
    const thresholdText = currentThreshold?.label.slice('Поріг надбавки · '.length)
    const thresholdRateDiffers = !!currentThreshold && currentThreshold.value !== calculatedMetric?.value
    const calcNote = thresholdText ? `${thresholdText.charAt(0).toUpperCase()}${thresholdText.slice(1)} стажу${thresholdRateDiffers ? ` · поріг ${currentThreshold.value}` : ''}` : undefined
    if (currentMetric && calculatedMetric && currentMetric.value === calculatedMetric.value) {
      leftSide = { title: 'Встановлена й розрахункова надбавка', value: currentMetric.value, icon: BadgePercent, note: calcNote }
    } else {
      if (currentMetric || missingCurrent || calculatedMetric) leftSide = {
        title: 'Встановлена надбавка', value: currentMetric?.value ?? 'Не внесено', icon: BadgePercent, note: !calculatedMetric ? calcNote : undefined,
      }
      if (calculatedMetric) rightSide = { title: 'Розрахункова надбавка', value: calculatedMetric.value, icon: Calculator, note: calcNote }
    }
    if (!leftSide && !rightSide && currentThreshold) leftSide = { title: 'Порогова надбавка', value: currentThreshold.value, icon: BadgePercent, note: calcNote }
    dateSide = currentThreshold?.relatedDate ?? issue.date ?? undefined
    for (const metric of otherThresholds) {
      const threshold = metric.label.slice('Поріг надбавки · '.length)
      extraDetails.push(`Наступний поріг: ${threshold} стажу · ${metric.value} — орієнтовно ${formatDate(metric.relatedDate!)}`)
    }
  } else if (issue.direction === 'rank') {
    const currentRank = confirmed.find(metric => metric.label === 'Поточний ранг')
    const nextRank = sourceMetrics.find(metric => metric.kind === 'forecast' && metric.label === 'Можливий наступний ранг')
    if (currentRank) leftSide = { title: 'Внесений ранг', value: metricValue(issue, currentRank.label, currentRank.value), icon: Award }
    if (nextRank) rightSide = { title: 'Можливий черговий ранг', value: metricValue(issue, nextRank.label, nextRank.value), icon: TrendingUp }
    if (!leftSide && rightSide) { leftSide = rightSide; rightSide = undefined }
    dateSide = nextRank?.relatedDate ?? issue.date ?? undefined
  } else {
    const calculatedLeave = calculated.find(metric => metric.label === 'Розрахункова тривалість')
    const confirmedLeave = confirmed.filter(metric => metric.label === 'Підтверджена тривалість')
    const thresholds = sourceMetrics.filter(metric => metric.kind === 'forecast' && metric.label.startsWith('Поріг відпустки · '))
    const currentThreshold = thresholds.find(metric => metric.relatedDate === issue.date) ?? thresholds[0]
    const nextThresholds = thresholds.filter(metric => metric !== currentThreshold)
    const thresholdText = currentThreshold?.label.slice('Поріг відпустки · '.length)
    let currentNote = thresholdText ? `${thresholdText.charAt(0).toUpperCase()}${thresholdText.slice(1)} стажу` : undefined
    if (currentThreshold && calculatedLeave && currentThreshold.value !== calculatedLeave.value) currentNote = `${currentNote} · порогова тривалість ${durationValue(currentThreshold.value)}`
    if (calculatedLeave) leftSide = { title: currentThreshold ? 'Поточний розрахунок' : 'Розрахункова тривалість', value: durationValue(calculatedLeave.value), icon: Umbrella, note: currentNote, noteIcon: currentThreshold ? History : undefined, date: currentThreshold?.relatedDate, className: currentThreshold ? 'is-leave-side' : 'is-leave-side is-leave-single' }
    else if (currentThreshold) leftSide = { title: 'Поточний поріг', value: durationValue(currentThreshold.value), icon: Umbrella, note: currentNote, noteIcon: History, date: currentThreshold.relatedDate, className: 'is-leave-side' }
    else if (confirmedLeave[0]) leftSide = { title: 'Підтверджена тривалість', value: durationValue(confirmedLeave[0].value), icon: Umbrella, note: 'Календарні дні', className: 'is-leave-side' }
    for (const metric of nextThresholds) {
      const threshold = metric.label.slice('Поріг відпустки · '.length)
      const side: DetailSideData = { title: 'Наступний поріг', value: durationValue(metric.value), icon: Umbrella, note: `${threshold.charAt(0).toUpperCase()}${threshold.slice(1)} стажу`, noteIcon: History, date: metric.relatedDate, className: 'is-leave-side' }
      if (!rightSide) rightSide = side
      else extraDetails.push(`${side.title}: ${side.note} · ${side.value} — орієнтовно ${formatDate(side.date!)}`)
    }
    for (const metric of (calculatedLeave || currentThreshold ? confirmedLeave : confirmedLeave.slice(1))) extraDetails.push(`Підтверджена тривалість: ${durationValue(metric.value)} (календарні дні)`)
  }
  if (incomplete.length && hasUsefulMetrics) {
    for (const metric of incomplete) {
      const label = metric.label === 'Підтверджена надбавка' ? 'Надбавку' : metric.label
      if (metric.label !== 'Поточний ранг' && metric.label !== 'Розрахункова тривалість' && !(metric.label === 'Підтверджена надбавка' && metric.value === 'Не внесена')) extraDetails.push(`${label}: ${metric.value}`)
    }
  }
  const alertVariant = issue.category === 'due' ? 'error' : issue.category === 'review_needed' || issue.category === 'data_incomplete' ? 'warning' : 'info'
  const issueTitle = overviewIssueTitle(issue)
  const alertCopy = overviewAlert(issue)
  const alertText = `${alertCopy.text}${hasSnoozeDate && issue.snoozedUntil ? ` Відкладено до ${formatDate(issue.snoozedUntil)}.` : ''}`

  return <div className={`control-record tone-${tone}`} role="presentation" data-expanded={expanded}>
    <div className="control-table-row" role="row" data-expanded={expanded} onClick={event => {
      const target = event.target
      if (target instanceof Element && target.closest('button, a, input, select, [role="menu"], [role="menuitem"]')) return
      setExpanded(value => !value)
    }}>
      <div role="cell" data-label="ПІБ"><EmployeeLink issue={issue} onOpen={onOpen}/></div>
      <div role="cell" data-label="Категорія" className="control-table-centered"><span className="control-table-direction"><span className={`control-direction-icon tone-${tone}`}><DirectionIcon size={16} aria-hidden="true"/></span><span>{directions[issue.direction].label}</span></span></div>
      <div role="cell" data-label="Кадрове питання"><span className="control-table-question">{issueTitle}</span></div>
      <div role="cell" data-label="Статус" className="control-table-centered"><span className={`control-issue-badge control-badge-${tone}`}><span className="control-badge-mark" aria-hidden="true"/>{statusLabel}</span>{issue.state !== 'active' && <span className="control-status-reason">{categoryLabels[issue.category]}</span>}</div>
      <div role="cell" data-label="Орієнтовна дата" className="control-table-centered control-table-date">{issue.date ? formatDate(issue.date) : <span aria-label="Немає прогнозної дати">—</span>}</div>
      <div role="cell" data-label="Дії" className="control-table-centered control-table-actions">
        <div className="registry-row-actions">
        <button type="button" className="table-action control-table-action" aria-label={`Відкрити картку: ${issue.employeeName}`} title="Відкрити картку" tabIndex={-1} onClick={() => onOpen(issue)}><Eye size={17} aria-hidden="true"/></button>
        {issue.state === 'active' ? <>
          <button type="button" className="table-action control-table-action" aria-label={`Позначити переглянутим: ${issue.title}, ${issue.employeeName}`} title="Позначити переглянутим" tabIndex={-1} disabled={busy} onClick={() => void mutate({ id: issue.id, fingerprint: issue.fingerprint, state: 'reviewed' }).then(() => requestAnimationFrame(onMutationDone))}><Check size={17} aria-hidden="true"/></button>
          <SnoozeMenu issue={issue} busy={busy} mutate={mutate} onMutationDone={onMutationDone}/>
        </> : <button type="button" className="table-action control-table-action" aria-label={`Повернути до актуальних: ${issue.title}, ${issue.employeeName}`} title="Повернути до актуальних" tabIndex={-1} disabled={busy} onClick={() => void mutate({ id: issue.id, fingerprint: issue.fingerprint, state: 'active' }).then(() => requestAnimationFrame(onMutationDone))}><RotateCcw size={17} aria-hidden="true"/></button>}
        <button type="button" className={`table-action control-table-action control-table-expand${expanded ? ' is-expanded' : ''}`} aria-label={`${expanded ? 'Згорнути' : 'Розгорнути'} подробиці: ${issue.title}, ${issue.employeeName}`} title={expanded ? 'Згорнути подробиці' : 'Розгорнути подробиці'} aria-expanded={expanded} aria-controls={detailsId} tabIndex={-1} onClick={() => setExpanded(value => !value)}><ChevronDown size={17} aria-hidden="true"/></button>
        </div>
      </div>
    </div>
    <div className={`control-details-row${expanded ? ' is-open' : ''}`} role="row" aria-hidden={!expanded}>
      <div role="cell" aria-colspan={6} className="control-details-cell">
        <div id={detailsId} className="control-details-collapse" inert={!expanded}>
          <div className="control-details-surface">
            <Alert variant={alertVariant} role="status" className="control-details-alert" icon={<CategoryIcon className="ui-alert-icon" size={18} aria-hidden="true"/>}>
              <strong>{alertCopy.title}</strong>
              <span>{alertText}</span>
            </Alert>
            {hasUsefulMetrics && (leftSide || rightSide) && <div className="control-details-metrics" aria-label="Кадрові показники">
              <div className={`control-detail-comparison${leftSide && rightSide ? dateSide ? ' is-three-part' : ' is-pair' : dateSide ? ' is-date-pair' : ' is-single'}${issue.direction === 'service_leave' ? ' is-leave-comparison' : ''}`}>
                {leftSide && <DetailSide {...leftSide}/>}
                {leftSide && rightSide && <DetailArrow/>}
                {rightSide && <DetailSide {...rightSide}/>}
                {dateSide && <><span className="control-detail-separator"/><DetailDate value={dateSide}/></>}
              </div>
              {extraDetails.length > 0 && <div className="control-detail-facts">{extraDetails.map((detail, index) => <span key={`${index}-${detail}`}>{detail}</span>)}</div>}
            </div>}
          </div>
        </div>
      </div>
    </div>
  </div>
}

export default function PersonnelControlOverview({ model, onOpen, navigationGuard }: {
  model: PersonnelControlModel; onOpen: (issue: PersonnelIssue) => void; navigationGuard: RefObject<NavigationGuard>
}) {
  const [direction, setDirection] = useState<ControlDirection | ''>('')
  const [state, setState] = useState<ReminderState>('active')
  const [category, setCategory] = useState<ControlCategory | ''>('')
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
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
  const search = query.trim().toLocaleLowerCase('uk-UA')
  const categoryOrder: Record<ControlCategory, number> = { due: 0, review_needed: 1, upcoming: 2, data_incomplete: 3 }
  const items = issues.filter(issue => issue.state === state && (!direction || issue.direction === direction) && (!category || issue.category === category) && (!search || issue.employeeName.toLocaleLowerCase('uk-UA').includes(search)))
    .slice().sort((a, b) => categoryOrder[a.category] - categoryOrder[b.category] || a.employeeName.localeCompare(b.employeeName, 'uk') || directionLabels[a.direction].localeCompare(directionLabels[b.direction], 'uk') || a.id.localeCompare(b.id))
  const focusStateTab = () => document.getElementById(`${tabId}-${state}`)?.focus({ preventScroll: true })
  const hasFilters = !!direction || !!category
  const hasActiveFilters = hasFilters || !!search
  const selectCategory = (value: string) => setCategory(value as ControlCategory | '')
  const chooseMetric = (value: ControlCategory) => {
    const selected = state === 'active' && category === value && !direction
    setState('active')
    setCategory(selected ? '' : value)
    setDirection('')
  }
  const clearFilters = () => { setDirection(''); setCategory(''); setQuery('') }
  const directionOptions = [{ value: '', label: 'Усі напрями' }, ...Object.entries(directionLabels).map(([value, label]) => ({ value, label }))]
  const categoryOptions = [{ value: '', label: 'Усі категорії' }, ...categories.map(({ value, title }) => ({ value, label: title }))]
  const emptyMessage = issues.length === 0 ? 'Кадрових питань для контролю немає.'
    : hasActiveFilters ? 'За вибраними умовами питань не знайдено.'
      : state === 'active' ? 'Актуальних кадрових питань немає.'
        : `Немає ${state === 'snoozed' ? 'відкладених' : 'переглянутих'} питань.`
  const emptyDescription = issues.length === 0 ? 'Це не підтверджує повноту або правильність усіх кадрових відомостей.'
    : hasActiveFilters ? 'Очистіть пошук або фільтри, щоб побачити інші питання.'
      : state === 'active' ? 'Зараз немає активних нагадувань. Перегляньте інші вкладки за потреби.'
        : 'У цій вкладці поки немає записів.'

  return <div ref={owner} className="employees-workspace page-transition control-overview">
    <header className="page-heading control-overview-heading"><div><h1>Огляд</h1></div></header>
    {model.error && <Alert variant="error" action={<button type="button" onClick={() => void model.refresh()} tabIndex={-1}>Повторити</button>}>{model.error}</Alert>}
    {!model.data ? (!model.error ? <DataState kind="loading" message="Формування кадрового огляду…" description="Робочий простір залишається доступним під час оновлення."/> : null) : <>
      <div className="control-metric-strip" role="group" aria-label="Актуальні кадрові питання за категоріями">
        {categories.map(({ value, title, icon: Icon, tone }) => <button key={value} type="button" className={`control-metric-card tone-${tone}${state === 'active' && category === value && !direction ? ' is-selected' : ''}`} aria-pressed={state === 'active' && category === value && !direction} aria-label={`${title}: ${counts[value]}`} tabIndex={-1} onClick={() => chooseMetric(value)}>
          <span className="control-metric-icon-wrap"><Icon className="control-metric-icon" size={18} aria-hidden="true"/></span><span className="control-metric-label">{title}</span><strong>{counts[value]}</strong>
        </button>)}
      </div>
      <section className="dashboard-panel employee-registry-tools control-overview-registry" aria-label="Реєстр кадрових питань">
        <div className="control-overview-controls" aria-label="Пошук і фільтри кадрових питань">
        <div className="control-state-tabs" role="tablist" aria-label="Стан нагадувань" onKeyDown={navigateTabs}>
          {(Object.keys(stateLabels) as ReminderState[]).map(value => { const Icon = stateIcons[value]; return <button key={value} type="button" id={`${tabId}-${value}`} role="tab" aria-controls={panelId} aria-selected={state === value} tabIndex={-1} className={`control-state-tab${state === value ? ' is-selected' : ''}`} onClick={() => setState(value)}><Icon size={16} aria-hidden="true"/><span>{stateLabels[value]}</span>{stateCounts[value] > 0 && <span className="control-state-count">{stateCounts[value]}</span>}</button> })}
        </div>
        <div className="aid-toolbar registry-tools-toolbar control-overview-toolbar">
          <SearchField value={query} onChange={setQuery} label="Пошук кадрових питань за ПІБ" placeholder="Прізвище, ім’я або по батькові" tabIndex={-1}/>
          <button type="button" className={`secondary-button aid-filter-toggle${filtersOpen ? ' expanded' : ''}`} aria-expanded={filtersOpen} aria-controls={`${panelId}-filters`} onClick={() => setFiltersOpen(value => !value)} tabIndex={-1}><SlidersHorizontal size={18} aria-hidden="true"/>Фільтри{(Number(!!direction) + Number(!!category)) > 0 && <span className="aid-filter-count" aria-label={`Застосовано фільтрів: ${Number(!!direction) + Number(!!category)}`}>{Number(!!direction) + Number(!!category)}</span>}</button>
          {hasActiveFilters && <button type="button" className="secondary-button aid-filter-reset" onClick={clearFilters} tabIndex={-1}><FilterX size={17} aria-hidden="true"/>Очистити фільтри</button>}
          <button type="button" className="secondary-button control-refresh" aria-label="Оновити кадрові питання" title="Оновити кадрові питання" tabIndex={-1} disabled={model.busy} onClick={() => void model.refresh()}><RefreshCw size={17} aria-hidden="true"/><span>Оновити</span></button>
        </div>
        <RegistryFilterPanel id={`${panelId}-filters`} open={filtersOpen} animated>
          <div className="aid-filter-grid registry-filter-grid control-filter-grid">
            <div className="employee-field"><span>Напрям</span><Select label="Фільтр за напрямом кадрового питання" value={direction} onChange={value => setDirection(value as ControlDirection | '')} options={directionOptions} advanceOnSelect={false} tabIndex={-1}/></div>
            <div className="employee-field"><span>Категорія</span><Select label="Фільтр за категорією кадрового питання" value={category} onChange={selectCategory} options={categoryOptions} advanceOnSelect={false} tabIndex={-1}/></div>
          </div>
        </RegistryFilterPanel>
        </div>
        <div id={panelId} role="tabpanel" aria-labelledby={`${tabId}-${state}`} className="control-register-panel-content">
          <div className="dictionary-table-wrap control-table-wrap" role="region" aria-label={`${stateLabels[state]} кадрові питання`} tabIndex={-1}>
            <div className="control-table" role="table" aria-label={`${stateLabels[state]} кадрові питання`}>
              <div className="control-table-head" role="rowgroup"><div className="control-table-header-row" role="row">
                {['ПІБ', 'Категорія', 'Кадрове питання', 'Статус', 'Орієнтовна дата', 'Дії'].map((label, index) => <div key={label} role="columnheader" className={index === 1 || index === 3 || index === 4 || index === 5 ? 'control-table-centered' : ''}>{label}</div>)}
              </div></div>
              <div className="control-table-body" role="rowgroup">
                {items.length > 0 ? items.map(issue => <IssueRows key={issue.id} issue={issue} busy={model.busy} mutate={model.mutate} onOpen={onOpen} onMutationDone={focusStateTab}/>)
                  : <div className="control-table-empty" role="row"><div role="cell" aria-colspan={6}><DataState kind={hasActiveFilters ? 'search' : 'empty'} message={emptyMessage} description={emptyDescription}/></div></div>}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>}
  </div>
}
