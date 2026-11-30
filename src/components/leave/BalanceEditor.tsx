import useAccountingDate from './useAccountingDate'
import useOmsServiceLeaveProjection from './useOmsServiceLeaveProjection'
import { applyAvailableServiceLeaveSuggestions } from './service-leave-draft'
import Select from '../Select'
import HelpTip from './HelpTip'
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import DataState from '../DataState'
import { ArrowLeft, CalendarDays, CalendarPlus, CalendarRange, Check, ClipboardCheck, Pencil, Plus, Wallet, X } from 'lucide-react'
import type { LeavePeriodInput, PeriodLeaveType, ProposedLeavePeriod } from '../../../shared/leave'
import { formatDate, formatDateInput, parseDateInput } from '../../lib/dates'
import { navigateTabs } from '../../lib/tabNavigation'
import { personnelMessage } from '../../employees/model'
import Alert from '../Alert'
import ConfirmDialog from '../ConfirmDialog'
import DateField from '../DateField'
import DictionaryTable from '../DictionaryTable'
import Modal from '../Modal'
import ValidatedInput from '../ValidatedInput'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import ServiceLeaveDate from './ServiceLeaveDate'
import { annualPeriodDrafts, annualScenarioPeriods, BalanceDraftError, buildChanges, cutoff, hasNewEntitlement, initialBalanceDrafts, saveBalanceDraft, serviceDraftRows, setManualStart, suggestedPeriodEnd, type AnnualLeaveScenario, type Draft, type Period } from './draft'

export const periodLabel = (period: Period) => formatDate(period.periodStart) + '–' + formatDate(period.periodEnd)

export default function BalanceEditor({ employeeId, employeeName, periods, type, typeLabel, navigationGuard, onClose, onSaved, rightsReady = true, historicalOnly = false, closeLabel = 'Скасувати', serviceStart, manualProposals = [], focusPeriodStart, childrenRightStatus, inline = false, annualMode, initialReviewConfirmed = false, initialReviewRequired = false, onConfirmInitialBalance, onAnnualModeChange, actions, onPartialSave }: {
  employeeId: string; employeeName?: string; periods: Period[]; type: PeriodLeaveType; typeLabel: string; navigationGuard: RefObject<NavigationGuard>
  onClose: (dateWritten: boolean) => void; onSaved: (daysWritten: boolean) => void
  rightsReady?: boolean; historicalOnly?: boolean; closeLabel?: string
  serviceStart?: string | null; manualProposals?: ProposedLeavePeriod[]
  focusPeriodStart?: string
  childrenRightStatus?: 'has_right' | 'no_right'; inline?: boolean; annualMode?: AnnualLeaveScenario
  initialReviewConfirmed?: boolean; initialReviewRequired?: boolean; onConfirmInitialBalance?: () => Promise<string | null>
  onAnnualModeChange?: (mode: AnnualLeaveScenario, periodStart?: string) => void
  actions?: HTMLElement | null; onPartialSave?: () => void
}) {
  const {today, throughDate}=useAccountingDate()
  const formId = useId()
  const scenarioPeriods = annualMode ? annualScenarioPeriods(periods, annualMode).sort((a, b) =>
    annualMode === 'history' ? b.periodStart.localeCompare(a.periodStart) : a.periodStart.localeCompare(b.periodStart)) : periods
  const service = type === 'oms_service_additional'
  const projection=useOmsServiceLeaveProjection(employeeId,0,service&&!historicalOnly&&rightsReady)
  const initial = useRef<Draft[]>(initialBalanceDrafts(scenarioPeriods, type))
  const [draftRows, setRows] = useState<Draft[]>(() => {
    const base = annualMode ? annualPeriodDrafts(scenarioPeriods) : initial.current
    initial.current = base
    if (type !== 'children_social_additional' || !focusPeriodStart) return base
    const target = periods.find(period => period.status === 'proposed' && period.periodStart === focusPeriodStart)
    return target ? [...base, { period: target, days: '' }].sort((a, b) =>
      ('period' in a ? a.period.periodStart : '9999').localeCompare('period' in b ? b.period.periodStart : '9999')) : initial.current
  })
  const [annualEditingStart, setAnnualEditingStart] = useState(() => annualMode === 'history' ? focusPeriodStart ?? null : null)
  const [annualEditingAll, setAnnualEditingAll] = useState(() => annualMode === 'initial' && !!focusPeriodStart)
  const [newPeriodStart, setNewPeriodStart] = useState(() => {
    const proposals = annualScenarioPeriods(periods, 'new')
    return proposals.some(period => period.periodStart === focusPeriodStart) ? focusPeriodStart! : proposals[0]?.periodStart ?? ''
  })
  const [newPeriodInputTouched, setNewPeriodInputTouched] = useState(false)
  const [annualReviewOpen, setAnnualReviewOpen] = useState(false)
  const [annualReviewBusy, setAnnualReviewBusy] = useState(false)
  const [annualReviewError, setAnnualReviewError] = useState('')
  const previousAnnualMode = useRef(annualMode)
  const previousAnnualPeriods = useRef(periods)
  const [savedDate, setSavedDate] = useState(serviceStart ?? null)
  const [dateValue, setDateValue] = useState(serviceStart ?? '')
  const [dateDraft, setDateDraft] = useState(formatDateInput(serviceStart ?? ''))
  const [dateError, setDateError] = useState('')
  const [dateWritten, setDateWritten] = useState(false)
  const preview = service ? serviceDraftRows(draftRows, dateValue || null, throughDate, manualProposals, historicalOnly) : undefined
  const rows = preview?.rows ?? draftRows
  const [showPrevious, setShowPrevious] = useState(() => inline
    ? periods.some(period => period.periodStart === focusPeriodStart && period.periodEnd < today)
    : historicalOnly)
  const isPrevious = (row: Draft) => {
    const end = 'period' in row ? row.period.periodEnd : inline ? null : parseDateInput(row.endIso)
    return !!end && end < today
  }
  const previousCount = rows.filter(isPrevious).length
  const indexedRows = rows.map((row, index) => ({ row, index }))
  const currentRows = indexedRows.filter(({ row }) => !isPrevious(row))
  const previousRows = indexedRows.filter(({ row }) => isPrevious(row))
  const visibleRows = showPrevious ? indexedRows : currentRows
  const dateDirty = service && dateDraft !== formatDateInput(savedDate ?? '')
  const childYears = type === 'children_social_additional' ? periods.filter(period =>
    period.status === 'proposed' && (period.accountingBasis === 'initial_balance' ||
      (period.accountingBasis === 'confirmed_entitlement' && childrenRightStatus === 'has_right' && period.periodStart === `${today.slice(0, 4)}-01-01`)) &&
    !rows.some(row => 'period' in row && row.period.periodStart === period.periodStart)) : []
  const [confirmZeros, setConfirmZeros] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rowError, setRowError] = useState<BalanceDraftError>()
  const form = useRef<HTMLFormElement>(null)
  const pending = useRef(false)
  const nextRowId = useRef(0)
  const alive = useRef(false)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useLayoutEffect(() => {
    const modeChanged = previousAnnualMode.current !== annualMode
    const periodsChanged = previousAnnualPeriods.current !== periods
    if (!annualMode || (!modeChanged && !periodsChanged)) return
    previousAnnualMode.current = annualMode
    previousAnnualPeriods.current = periods
    const nextPeriods = annualScenarioPeriods(periods, annualMode).sort((a, b) =>
      annualMode === 'history' ? b.periodStart.localeCompare(a.periodStart) : a.periodStart.localeCompare(b.periodStart))
    const nextDrafts = annualPeriodDrafts(nextPeriods)
    initial.current = nextDrafts
    setRows(nextDrafts)
    setAnnualEditingStart(annualMode === 'history' ? focusPeriodStart ?? null : null)
    setAnnualEditingAll(annualMode === 'initial' && !!focusPeriodStart)
    setNewPeriodStart(annualScenarioPeriods(periods, 'new').some(period => period.periodStart === focusPeriodStart)
      ? focusPeriodStart! : annualScenarioPeriods(periods, 'new')[0]?.periodStart ?? '')
    setNewPeriodInputTouched(false)
    setAnnualReviewOpen(false)
    setError('')
    setRowError(undefined)
    requestAnimationFrame(() => {
      if (focusPeriodStart) {
        const row = Array.from(form.current?.querySelectorAll<HTMLElement>('[data-period-start]') ?? [])
          .find(candidate => candidate.dataset.periodStart === focusPeriodStart)
        if (row) {
          row.scrollIntoView({ block: 'center' })
          const target = row.querySelector<HTMLElement>('input:not(.app-select-validity),button')
          if (target) { target.focus(); return }
        }
      }
      const target = focusPeriodStart && annualMode === 'new'
          ? form.current?.querySelector<HTMLElement>('input:not(.app-select-validity),[role="combobox"]')
          : focusPeriodStart && annualMode === 'history' ? form.current?.querySelector<HTMLElement>('button[aria-label^="Редагувати"]') : undefined
      target?.focus()
    })
  }, [annualMode, periods, focusPeriodStart])
  useLayoutEffect(() => {
    if (!focusPeriodStart) return
    const row = Array.from(form.current?.querySelectorAll<HTMLElement>('[data-period-start]') ?? [])
      .find(candidate => candidate.dataset.periodStart === focusPeriodStart)
    if (!row) return
    row.scrollIntoView({ block: 'center' })
    row.querySelector<HTMLElement>('input:not(.app-select-validity),button')?.focus()
  }, [annualMode, annualEditingAll, focusPeriodStart, rows.length, showPrevious])
  useEffect(() => {
    if (!service || historicalOnly || !rightsReady || dateDirty || !projection.value) return
    setRows(current => {
      const latest = serviceDraftRows(current, dateValue || null, throughDate, manualProposals, historicalOnly).rows
      const suggested = applyAvailableServiceLeaveSuggestions(latest, projection.value, today)
      return suggested === latest ? current : suggested
    })
  }, [service, historicalOnly, rightsReady, dateDirty, projection.value, dateValue, throughDate, manualProposals, today])
  const enteredRows = rows.filter(row => !row.suggestedFromProjection && (!service || !('period' in row) || row.period.status === 'confirmed' || row.days.trim()))
  const close = useUnsavedChanges(dateDirty || JSON.stringify(enteredRows) !== JSON.stringify(initial.current), pending, navigationGuard, form)
  const returnToParent = () => onClose(dateWritten)
  const eligible = (row: Draft) => {
    if (row.days.trim() || preview?.detached.has(row)) return false
    if ('period' in row) return row.period.status === 'proposed'
    const start = parseDateInput(row.start)
    const end = parseDateInput(row.end)
    return !!start && !!end && start <= end && (!historicalOnly || start < cutoff)
  }
  const hasRowActions = type === 'oms_service_additional' && rows.some(row => 'start' in row)
  const zeroCount = rows.filter(eligible).length
  function update(index: number, edit: (row: Draft) => Draft) {
    setRowError(undefined)
    setRows(current => {
      const latest = service ? serviceDraftRows(current, dateValue || null, throughDate, manualProposals, historicalOnly).rows : current
      return latest.map((row, i) => i === index ? edit(row) : row)
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending.current || confirmZeros) return
    setError('')
    setDateError('')
    setRowError(undefined)
    const date = dateDirty ? (dateDraft.trim() ? parseDateInput(dateDraft) : null) : undefined
    if (dateDirty && dateDraft.trim() && !date) { setDateError('Перевірте дату набуття права.'); return }
    if (preview?.detached.size) { setError('Приберіть введені дні за періодами, що більше не відповідають даті.'); return }
    const submittedRows = annualMode === 'new' ? rows.map(row => {
      if (!('period' in row) || row.period.periodStart !== newPeriodStart || row.period.status !== 'proposed' || row.days.trim() || newPeriodInputTouched) return row
      return { ...row, days: String(row.period.suggestedDays ?? '') }
    }) : rows
    let changes
    try { changes = buildChanges(submittedRows) }
    catch (error) {
      if (error instanceof BalanceDraftError) {
        setRowError(error)
        if (isPrevious(rows[error.row])) setShowPrevious(true)
        const index = error.row
        requestAnimationFrame(() => {
          const row = form.current?.querySelector<HTMLElement>('[data-draft-index="' + index + '"]')
          row?.scrollIntoView({ block: 'nearest' })
          row?.querySelector<HTMLElement>('[role="combobox"], input:not(.app-select-validity)')?.focus()
        })
      } else setError(error instanceof Error ? error.message : 'Перевірте введені значення.')
      return
    }
    if (annualMode === 'new' && !changes.length) {
      setError('Укажіть кількість календарних днів для підтвердження періоду.')
      return
    }
    if (!changes.length && date === undefined) {
      if (annualMode === 'initial' && annualEditingAll) {
        setAnnualEditingAll(false)
        setError('')
        setRowError(undefined)
        return
      }
      if (annualMode && annualEditingStart) {
        const edited = rows.find(row => 'period' in row && row.period.periodStart === annualEditingStart)
        if (edited && 'period' in edited && edited.period.status === 'proposed' && !edited.days.trim()) {
          setError('Вкажіть кількість днів або скасуйте редагування.')
          return
        }
        cancelAnnualEdit()
        return
      }
      returnToParent()
      return
    }
    const newEntitlement = hasNewEntitlement(changes, periods)
    if (newEntitlement && !rightsReady) {
      setError('Не вдалося перевірити статус права. Перед внесенням нового підтвердження закрийте редактор та повторіть завантаження статусів.')
      return
    }
    if (newEntitlement && historicalOnly) {
      setError('Для нового періоду спочатку перевірте право в огляді відпустки.')
      return
    }
    await save(date, changes)
  }

  async function save(date: string | null | undefined, changes: LeavePeriodInput[]) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      const result = await saveBalanceDraft(window.hromadaHR.leave, employeeId, date, changes)
      if (!alive.current) return
      if (result.savedDate !== undefined) {
        setSavedDate(result.savedDate)
        setDateDraft(formatDateInput(result.savedDate ?? ''))
        setDateWritten(true)
      }
      if (result.failed === 'date') {
        setDateError(result.code ? personnelMessage(result.code) : 'Не вдалося підтвердити збереження дати.')
        setError('Запис днів не розпочато.')
      } else if (result.failed === 'days') {
        const reason = result.code ? personnelMessage(result.code) : 'Не вдалося підтвердити збереження днів. Повторіть спробу.'
        const partial = result.savedDate !== undefined || dateWritten
        if (result.savedDate !== undefined) onPartialSave?.()
        setError((partial ? 'Дату збережено. ' : '') + (partial && result.code ? 'Дні не збережено. ' : '') + reason)
      } else {
        if (annualMode === 'initial') setAnnualEditingAll(false)
        if (annualMode === 'history') setAnnualEditingStart(null)
        onSaved(changes.length > 0)
      }
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }

  const cancelAnnualEdit = () => {
    const original = initial.current.find(row => 'period' in row && row.period.periodStart === annualEditingStart)
    if (original) setRows(current => current.map(row => 'period' in row && row.period.periodStart === annualEditingStart ? original : row))
    setAnnualEditingStart(null)
    setError('')
    setRowError(undefined)
  }
  async function confirmAnnualReview() {
    if (!annualMode || annualMode !== 'initial' || !onConfirmInitialBalance || annualReviewBusy) return
    setAnnualReviewBusy(true)
    setAnnualReviewError('')
    try {
      const error = await onConfirmInitialBalance()
      if (error) { setAnnualReviewError(error); return }
      setAnnualReviewOpen(false)
    } finally { setAnnualReviewBusy(false) }
  }
  function beginInitialBalanceEdit() {
    setError('')
    setRowError(undefined)
    setAnnualEditingAll(true)
    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('input:not(.app-select-validity)')?.focus())
  }
  function selectNewPeriod(periodStart: string) {
    if (periodStart === newPeriodStart) return
    navigationGuard.current(() => {
      setNewPeriodStart(periodStart)
      setRows(current => current.map(row => 'period' in row && row.period.status === 'proposed' ? { ...row, days: '' } : row))
      setNewPeriodInputTouched(false)
      setError('')
    })
  }
  const newPeriod = rows.find(row => 'period' in row && row.period.periodStart === newPeriodStart && row.period.status === 'proposed')
  const selectedNewPeriod = newPeriod && 'period' in newPeriod ? newPeriod.period : undefined
  const newPeriodOptions = rows.filter((row): row is Extract<Draft, { period: Period }> => 'period' in row && row.period.status === 'proposed')
  const initialConfirmedPeriods = scenarioPeriods.filter(period => period.status === 'confirmed')
  const initialRemainingValues = initialConfirmedPeriods.flatMap(period =>
    'availableDays' in period && typeof period.availableDays === 'number' ? [period.availableDays] : [])
  const initialRemainingTotal = initialConfirmedPeriods.length > 0 && initialRemainingValues.length === initialConfirmedPeriods.length
    ? initialRemainingValues.reduce((sum, days) => sum + days, 0) : null
  const initialHasChanges = annualMode === 'initial' && annualEditingAll && rows.some((row, index) => row.days !== initial.current[index]?.days)
  const initialPreviewInvalid = !!initialHasChanges && rows.some((row, index) => {
    if (row.days === initial.current[index]?.days) return false
    const value = row.days.trim()
    const used = 'period' in row && 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : 0
    return !value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < used
  })
  const initialPreviewRows = annualMode === 'initial' && annualEditingAll && initialHasChanges && !initialPreviewInvalid ? rows.flatMap(row => {
    if (!('period' in row)) return []
    const used = 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : 0
    const value = row.days.trim()
    if (!value || !/^\d+$/.test(value)) return []
    const days = Number(value)
    return Number.isSafeInteger(days) && days >= used ? [{ start: row.period.periodStart, remaining: days - used }] : []
  }) : []
  const initialPreviewTotal = initialPreviewRows.length ? initialPreviewRows.reduce((sum, row) => sum + row.remaining, 0) : null
  const annualAccounting = annualMode === 'initial' || annualMode === 'history'
  const switchAnnualTab = (mode: 'initial' | 'history') => {
    if (mode !== annualMode) close(() => onAnnualModeChange?.(mode))
  }
  const annualActions = annualReviewOpen ? <>
    <button type="button" className="secondary-button" disabled={annualReviewBusy} onClick={() => {
      setAnnualReviewOpen(false)
      setAnnualReviewError('')
    }}>Скасувати</button>
    <button type="button" className="primary-button" disabled={annualReviewBusy} onClick={() => void confirmAnnualReview()}>
      {annualReviewBusy ? 'Збереження…' : 'Підтвердити повноту'}
    </button>
  </> : <>
    {annualMode === 'initial' && annualEditingAll && <button type="button" className="secondary-button" disabled={busy} onClick={() => {
      setRows(initial.current)
      setAnnualEditingAll(false)
      setError('')
      setRowError(undefined)
    }}>Скасувати редагування</button>}
    {annualMode === 'history' && annualEditingStart && <button type="button" className="secondary-button" disabled={busy} onClick={cancelAnnualEdit}>Скасувати редагування</button>}
    {!(annualMode === 'initial' && annualEditingAll) && <button type="button" className="secondary-button" disabled={busy} onClick={() => close(returnToParent)}><ArrowLeft size={16} aria-hidden="true"/>Назад</button>}
    {annualMode === 'initial' && !annualEditingAll && initialReviewRequired && !initialReviewConfirmed && <button type="button" className="primary-button" disabled={busy} onClick={() => setAnnualReviewOpen(true)}>
      <ClipboardCheck size={16} aria-hidden="true"/>Підтвердити повноту
    </button>}
    {annualMode === 'initial' && annualEditingAll && <button type="submit" form={formId} className="primary-button" disabled={busy}>
      <Check size={16} aria-hidden="true"/>{busy ? 'Збереження…' : 'Зберегти залишки'}
    </button>}
    {annualMode === 'new' && newPeriodStart && <button type="submit" form={formId} className="primary-button" disabled={busy}>
      <Check size={16} aria-hidden="true"/>{busy ? 'Збереження…' : 'Підтвердити період'}
    </button>}
    {annualMode === 'history' && annualEditingStart && <button type="submit" form={formId} className="primary-button" disabled={busy}>
      <Check size={16} aria-hidden="true"/>{busy ? 'Збереження…' : 'Зберегти період'}
    </button>}
  </>
  const saveActions = annualMode ? annualActions : <>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => close(returnToParent)}>{closeLabel}</button>
    <button type="submit" form={formId} className="primary-button" disabled={busy}><Check size={16} aria-hidden="true"/>{busy ? 'Збереження…' : inline ? 'Зберегти періоди' : 'Зберегти'}</button>
  </>
  const footer = <div className="leave-dialog-footer">
      {error && <Alert variant="error">{error}</Alert>}
      <div className="leave-dialog-actions leave-editor-actions">
        {!inline && !annualMode && type !== 'children_social_additional' && <button type="button" className="secondary-button" disabled={busy || !zeroCount} onClick={() => setConfirmZeros(true)}>Заповнити порожні нулями ({zeroCount})</button>}
        <div className="leave-save-actions">
          {saveActions}
        </div>
      </div>
    </div>
  const Row = inline ? 'li' : 'tr'
  const Cell = inline ? 'div' : 'td'
  const renderRow = ({ row, index }: { row: Draft; index: number }) => {
    const manualStart = 'start' in row ? parseDateInput(row.start) : null
    const basis = 'period' in row ? row.period.accountingBasis : manualStart ? manualStart < cutoff ? 'initial_balance' : 'confirmed_entitlement' : null
    if (annualMode && 'period' in row) {
      const period = row.period
      const isEditing = annualMode === 'initial' ? annualEditingAll
        : annualMode === 'new' ? period.periodStart === newPeriodStart
          : period.periodStart === annualEditingStart
      const proposed = period.status === 'proposed'
      const editDays = period.status === 'proposed' ? String(period.suggestedDays ?? '') : String(period.confirmedDays)
      const label = basis === 'initial_balance' ? proposed ? 'Початковий період · не внесено' : 'Початковий залишок'
        : proposed ? period.periodStart > today ? 'Майбутній робочий період · не підтверджено' : 'Новий робочий період · не підтверджено'
          : period.periodStart > today ? 'Майбутній робочий період' : 'Робочий період'
      const usage = 'usedDays' in period && typeof period.usedDays === 'number' ? period.usedDays : null
      const remaining = 'availableDays' in period && typeof period.availableDays === 'number' ? period.availableDays : null
      const usedDays = usage ?? 0
      const previewText = row.days.trim()
      const previewDays = /^\d+$/.test(previewText) && Number.isSafeInteger(Number(previewText)) && Number(previewText) >= usedDays
        ? Number(previewText) - usedDays : null
      const originalDays = initial.current[index] && 'period' in initial.current[index] ? initial.current[index].days : ''
      const isChangedInitial = annualMode === 'initial' && row.days !== originalDays
      return <Row data-draft-index={index} key={period.periodStart + '/' + period.periodEnd} data-period-start={period.periodStart}
        className={'leave-annual-period-row' + (isEditing ? ' is-editing' : '')}>
        <Cell className="leave-annual-period-context">
          <div className="leave-annual-period-copy"><strong className="leave-period">{periodLabel(period)}</strong>
            {annualMode === 'new' && <small className="leave-period-note">{label}</small>}</div>
        </Cell>
        <Cell className="leave-annual-period-days">
          <div className="leave-annual-period-value">{isEditing ? <div className="recipient-field leave-days-field">
            <ValidatedInput id={formId + '-annual-days'} type="text" inputMode="numeric" disabled={busy} value={row.days}
              className={isChangedInitial ? 'leave-annual-days-input is-changed' : 'leave-annual-days-input'}
              aria-label={`${annualMode === 'initial' ? 'Внесено' : 'Календарні дні'} за період ${periodLabel(period)}`}
              aria-invalid={rowError?.row === index || undefined} aria-describedby={rowError?.row === index ? formId + '-row-error' : undefined}
              onChange={event => update(index, current => ({ ...current, days: event.target.value, suggestedAnnual: false }))}/>
            {rowError?.row === index && <small id={formId + '-row-error'} className="recipient-field-error" role="alert">{rowError.message}</small>}
          </div> : <><span className="leave-annual-day-value">{annualMode === 'initial' ? proposed ? '—' : period.confirmedDays : proposed ? (period.suggestedDays ?? '—') : editDays}</span>
            {proposed && <small>{period.suggestedDays == null ? 'Дані не внесено' : 'Пропозиція · не підтверджено'}</small>}</>}</div>
        </Cell>
        {annualMode !== 'new' && <Cell className="leave-annual-period-days"><div className="leave-annual-period-value">{usage == null ? '—' : <span className="leave-annual-day-value">{usage}</span>}</div></Cell>}
        {annualMode !== 'new' && <Cell className="leave-annual-period-days"><div className="leave-annual-period-value">
          {annualMode === 'initial' && annualEditingAll && isChangedInitial
            ? <><span className="leave-annual-day-value">{previewDays ?? '—'}</span><small className={previewDays == null ? 'leave-annual-row-invalid' : 'leave-annual-row-preview'}>{previewDays == null ? 'Не розраховано' : 'Попередньо'}</small></>
            : remaining == null ? '—' : <span className="leave-annual-day-value">{remaining}</span>}
        </div></Cell>}
        {annualMode !== 'initial' && <Cell className="leave-annual-period-action">
          {!isEditing && <button type="button" className="table-action leave-icon-action" title="Редагувати"
                aria-label={`Редагувати період ${periodLabel(period)}`} disabled={busy || !!annualEditingStart} onClick={() => {
            setError('')
            setRowError(undefined)
            setRows(current => current.map((candidate, candidateIndex) => candidateIndex === index
              ? { ...candidate, days: editDays, suggestedAnnual: false }
              : candidate))
            setAnnualEditingStart(period.periodStart)
            requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[data-period-start="${period.periodStart}"] input`)?.focus())
          }}><Pencil size={16} aria-hidden="true"/></button>}
        </Cell>}
      </Row>
    }
    return <Row data-draft-index={index} key={'period' in row ? row.period.periodStart + '/' + row.period.periodEnd : row.id} data-period-start={'period' in row ? row.period.periodStart : undefined} className={'start' in row ? 'leave-manual-period' : undefined}>
      <Cell>{'period' in row ? <span className="leave-period">{type === 'children_social_additional' ? row.period.periodStart.slice(0, 4) + ' рік · ' + periodLabel(row.period) : periodLabel(row.period)}{row.period.periodStart>today&&<small className="leave-period-note">Майбутній період</small>}</span> : <>
        {row.endEdited && suggestedPeriodEnd(row.startIso) && suggestedPeriodEnd(row.startIso) !== row.endIso &&
          <button type="button" className="secondary-button leave-recalculate-end" disabled={busy}
            onClick={() => update(index, current => 'start' in current ? setManualStart({ ...current, endEdited: false }, current.startIso) : current)}>
            Перерахувати завершення до {formatDate(suggestedPeriodEnd(row.startIso))}
          </button>}
        <div className="leave-dates">
        <label className="recipient-field">Початок<DateField disabled={busy} value={row.startIso} onChange={startIso => update(index, current => 'start' in current ? setManualStart(current, startIso) : current)} onDraftChange={start => update(index, current => 'start' in current ? { ...current, start } : current)} /></label>
        <label className="recipient-field">Завершення<DateField disabled={busy} value={row.endIso} onChange={endIso => update(index, current => 'end' in current ? { ...current, endIso } : current)} onDraftChange={end => update(index, current => 'end' in current ? { ...current, end, endEdited: current.endEdited || end !== formatDateInput(current.endIso) } : current)} /></label>
      </div></>}
      {basis && <small className="leave-period-note">
        {basis === 'initial_balance' ? 'Початковий залишок' : 'Право за періодом'}
        {'period' in row && (row.period.status === 'confirmed' ? ' · Підтверджено' : ' · Не підтверджено')}
      </small>}
      {preview?.detached.has(row) && <small className="recipient-field-error">Цей період більше не відповідає даті. Очистьте дні або поверніть попередню дату.</small>}
      {row.suggestedAnnual && 'period' in row && 'suggestedDays' in row.period && <small className="leave-period-note">Стандартна пропозиція: {row.period.suggestedDays} к. дн. — ще не підтверджено.</small>}
      {row.suggestedFromProjection&&<small className="leave-period-note">Рекомендовано {row.days} к. дн. — ще не підтверджено.</small>}
      </Cell>
      <Cell>{type === 'children_social_additional' && 'period' in row && row.period.status === 'proposed' && basis === 'confirmed_entitlement'
        ? <div className="recipient-field leave-days-field">{inline && <span>Днів</span>}<Select label={`Тривалість за ${row.period.periodStart.slice(0, 4)} рік`}
            value={row.days === '10' || row.days === '17' ? row.days : ''} placeholder="Оберіть тривалість" required={!inline} disabled={busy || (inline && childrenRightStatus !== 'has_right')}
            advanceOnSelect={false} options={[{ value: '10', label: '10 к. дн.' }, { value: '17', label: '17 к. дн.' }]}
            onChange={days => update(index, current => ({ ...current, days, suggestedFromProjection:undefined, suggestionDismissed:true }))}/></div>
        : <div className="recipient-field leave-days-field">{inline && <span>Днів</span>}<ValidatedInput type="text" inputMode="numeric" disabled={busy || (inline && historicalOnly && basis === 'confirmed_entitlement' && (!('period' in row) || row.period.status === 'proposed'))} value={row.days}
            aria-label={'Днів за період ' + ('period' in row ? periodLabel(row.period) : index + 1)} aria-invalid={rowError?.row === index || undefined}
            aria-describedby={rowError?.row === index ? formId + '-row-error' : undefined}
            onChange={event => { const days = event.target.value; update(index, current => ({ ...current, days, suggestedFromProjection:undefined, suggestionDismissed:true })) }} />
        </div>}
        {rowError?.row === index && <small className="recipient-field-error" id={formId + '-row-error'} role="alert">{rowError.message}</small>}
      </Cell>
      {hasRowActions && <Cell className="leave-actions-column">{'start' in row && <button type="button" className="table-action leave-icon-action" title="Прибрати рядок" aria-label={`Прибрати незбережений рядок ${index + 1}`} disabled={busy} onClick={() => { setRowError(undefined); setRows(rows.filter((_,i)=>i!==index)) }}><X size={16} aria-hidden="true" /></button>}</Cell>}
    </Row>
  }
  const addManual = () => {
    const id = nextRowId.current++
    setRows([...rows, { id, start: '', end: '', startIso: '', endIso: '', days: '' }])
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('.leave-manual-period:last-child input')?.focus())
  }
  const [addingYear, setAddingYear] = useState(false)
  const yearPicker = <div className="recipient-field leave-year-picker">
    <span>Календарний рік</span>
    <Select label="Додати календарний рік" value="" placeholder="Оберіть календарний рік" advanceOnSelect={false} disabled={busy}
      options={childYears.map(period => ({ value: period.periodStart, label: period.periodStart.slice(0, 4) }))}
      onChange={start => {
        const period = childYears.find(item => item.periodStart === start)
        if (!period) return
        if (period.periodEnd < today) setShowPrevious(true)
        setRows([...rows, { period, days: '' }].sort((a, b) => ('period' in a ? a.period.periodStart : '').localeCompare('period' in b ? b.period.periodStart : '')))
        requestAnimationFrame(() => {
          const row = Array.from(form.current?.querySelectorAll<HTMLElement>('[data-period-start]') ?? [])
            .find(candidate => candidate.dataset.periodStart === start)
          row?.querySelector<HTMLElement>('[role="combobox"], input:not(.app-select-validity)')?.focus()
        })
      }}/>
  </div>
  const content = <>
    <form id={formId} ref={form} className="leave-layout leave-editor" onSubmit={event => void submit(event)}>
      {service && <ServiceLeaveDate value={dateValue} disabled={busy} error={dateError} onChange={setDateValue}
        onDraftChange={value => { setDateDraft(value); setDateError(''); setRowError(undefined) }}/>}
      {service&&projection.error&&<Alert variant="info" action={<button type="button" onClick={projection.onRetry}>Повторити</button>}>Рекомендація недоступна. {projection.error} Дні можна внести вручну.</Alert>}
      {!annualMode && <p className="leave-editor-help"><HelpTip label="Як заповнювати залишки"
        text="Порожнє поле залишає період без запису. Введіть 0, щоб підтвердити відсутність залишку. Початкові залишки враховують операції до 31.12.2026. Пропозиції стають підтвердженими після збереження."/> Як заповнювати дні</p>
      }
      {inline && !rows.length && <DataState kind="empty" compact icon={<CalendarDays size={16} aria-hidden="true"/>}
        message={type === 'children_social_additional' ? 'Немає внесених років' : 'Облікових періодів немає'}
        description={service && !dateValue ? 'Укажіть дату набуття права або внесіть історичний період вручну.' : undefined}/>}
      {type === 'children_social_additional' && childYears.length > 0 && (addingYear || !inline ? yearPicker
        : <div><button type="button" className="secondary-button" onClick={() => {
          setAddingYear(true)
          requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('.leave-year-picker [role="combobox"]')?.focus())
        }}><Plus size={16} aria-hidden="true"/>Додати календарний рік</button></div>)}
      {type === 'children_social_additional' && childrenRightStatus !== 'has_right' &&
        periods.some(period => period.status === 'proposed' && period.accountingBasis === 'confirmed_entitlement') &&
        <Alert variant="info">Перед внесенням нової тривалості за календарний рік підтвердьте право в огляді відпустки.</Alert>}
      {historicalOnly && service && <p className="leave-muted">Доступні початкові залишки та виправлення внесених періодів.</p>}
      {annualAccounting && <nav className="settings-section-nav leave-annual-tabs" role="tablist" aria-label="Тип облікових періодів" onKeyDown={navigateTabs}>
        <button type="button" role="tab" data-annual-tab="initial" id={formId + '-initial-tab'}
          aria-selected={annualMode === 'initial'} aria-controls={formId + '-periods-panel'}
          tabIndex={annualMode === 'initial' ? 0 : -1} className={'settings-section-current' + (annualMode === 'initial' ? ' is-selected' : '')}
          onClick={() => switchAnnualTab('initial')}>Початкові залишки</button>
        <button type="button" role="tab" data-annual-tab="history" id={formId + '-current-tab'}
          aria-selected={annualMode === 'history'} aria-controls={formId + '-periods-panel'}
          tabIndex={annualMode === 'history' ? 0 : -1} className={'settings-section-current' + (annualMode === 'history' ? ' is-selected' : '')}
          onClick={() => switchAnnualTab('history')}>Поточний облік</button>
      </nav>}
      {annualMode && <div className="leave-annual-periods-panel" {...(annualAccounting ? { id: formId + '-periods-panel', role: 'tabpanel' as const,
        'aria-labelledby': formId + (annualMode === 'initial' ? '-initial-tab' : '-current-tab') } : {})}>
      {annualMode === 'initial' && initialReviewRequired && !initialReviewConfirmed && <Alert variant="warning" className="leave-annual-incomplete-alert">
        <div className="leave-annual-incomplete-copy"><strong>Початковий облік потребує перевірки</strong>
          <span>Перевірте залишки станом на {formatDate(cutoff)}</span></div>
        {annualReviewOpen && <p>Підтверджується повнота внесених історичних залишків. Порожні періоди залишаться без записів.</p>}
        {annualReviewError && <Alert variant="error">{annualReviewError}</Alert>}
      </Alert>}
        {annualMode === 'new' && newPeriodOptions.length > 0 && newPeriod && selectedNewPeriod && <section className="leave-annual-new-period" aria-label="Підтвердження нового робочого періоду">
          {newPeriodOptions.length > 1 && <div className="recipient-field leave-annual-period-select">
            <Select label="Робочий період" value={newPeriodStart} disabled={busy}
              options={newPeriodOptions.map(row => ({ value: row.period.periodStart, label: periodLabel(row.period) }))}
              onChange={selectNewPeriod}/>
          </div>}
          <div className="leave-annual-new-period-heading"><strong>{periodLabel(selectedNewPeriod)}</strong>
            <span className="leave-annual-period-kind">{selectedNewPeriod.periodStart > today ? 'Майбутній робочий період'
              : selectedNewPeriod.periodEnd >= today ? 'Поточний робочий період' : 'Минулий непідтверджений період'}</span>
          </div>
          <div className="leave-annual-duration-row">
            <span className="leave-annual-duration-copy"><span className="leave-annual-duration-heading"><strong>Тривалість відпустки</strong>
              <HelpTip label="Довідка про тривалість відпустки"
                text="Стандартна пропозиція для повного робочого року – 30 календарних днів. За потреби значення можна скоригувати."/></span></span>
            <div className="recipient-field leave-annual-new-days">
              <ValidatedInput id={formId + '-annual-new-days'} type="text" inputMode="numeric" disabled={busy}
                value={newPeriodInputTouched ? newPeriod.days : String('suggestedDays' in selectedNewPeriod ? selectedNewPeriod.suggestedDays ?? '' : '')}
                aria-label={`Календарні дні за період ${periodLabel(selectedNewPeriod)}`}
                aria-invalid={rowError?.row === rows.indexOf(newPeriod) || undefined}
                aria-describedby={rowError?.row === rows.indexOf(newPeriod) ? formId + '-row-error' : undefined}
                onChange={event => { setNewPeriodInputTouched(true); update(rows.indexOf(newPeriod), row => ({ ...row, days: event.target.value }))}}/>
              <small>к. дн.</small>
              {rowError?.row === rows.indexOf(newPeriod) && <small id={formId + '-row-error'} className="recipient-field-error" role="alert">{rowError.message}</small>}
            </div>
          </div>
        </section>}
        {annualMode === 'new' && !newPeriodOptions.length && <DataState kind="empty" compact icon={<CalendarPlus size={16} aria-hidden="true"/>} message="Нових робочих періодів немає"/>}
        {annualMode === 'initial' && annualEditingAll && <p className="leave-annual-edit-note">Внесіть фактичні дні. Порожні періоди залишаться без записів.</p>}
        {annualMode !== 'new' && rows.length ? <DictionaryTable label={annualMode === 'history' ? 'Поточні облікові періоди щорічної відпустки' : 'Початкові залишки щорічної відпустки'}
          className={'leave-table leave-annual-scenario-table' + (annualMode === 'initial' ? ' is-initial' : ' is-history')} columns={annualMode === 'initial' ? [
            { label:'Період', width:'15rem' }, { label:'Внесено', width:'10rem', className:'leave-annual-number' },
            { label:'Використано', width:'8rem', className:'leave-annual-number' }, { label:'Залишок', width:'8rem', className:'leave-annual-number' },
          ] : [
            { label:'Період', width:'15rem' }, { label:'Внесено', width:'9rem', className:'leave-annual-number' },
            { label:'Використано', width:'8rem', className:'leave-annual-number' }, { label:'Залишок', width:'8rem', className:'leave-annual-number' },
            { label:'Дії', width:'3.5rem', className:'leave-annual-action-column' },
          ]}>{rows.map((row, index) => renderRow({ row, index }))}</DictionaryTable> : annualMode !== 'new' && !rows.length
            ? <DataState kind="empty" compact icon={<CalendarDays size={16} aria-hidden="true"/>}
              message={annualMode === 'initial' ? 'Початкові залишки не внесено' : 'Підтверджених поточних періодів немає'}/> : null}
        {annualMode === 'initial' && rows.length > 0 && <div className={`leave-annual-initial-total${initialHasChanges ? ' is-preview' : ''}`}>
          <Wallet size={18} aria-hidden="true"/>
          <span>{initialPreviewInvalid ? 'Перевірте введені дні' : initialHasChanges ? 'Попередній розрахунок залишку' : 'Залишок внесених початкових періодів'}</span>
          <strong>{initialHasChanges ? initialPreviewTotal ?? '—' : initialRemainingTotal ?? '—'}</strong>
          {(initialHasChanges ? initialPreviewTotal : initialRemainingTotal) !== null && <small>к. дн.</small>}
        </div>}
        {annualMode === 'initial' && !annualEditingAll && <button type="button" className="secondary-button leave-annual-edit-all"
          disabled={busy} onClick={beginInitialBalanceEdit}><Pencil size={16} aria-hidden="true"/>Редагувати залишки</button>}
      </div>}
      {!annualMode && inline ? <>
        {currentRows.length > 0 && <ul className="leave-editor-rows" aria-label="Актуальні періоди">{currentRows.map(renderRow)}</ul>}
        {previousCount > 0 && <details className="leave-historical-periods leave-editor-history" open={showPrevious}
          onToggle={event => setShowPrevious(event.currentTarget.open)}>
          <summary>Попередні періоди ({previousCount})</summary>
          <ul className="leave-editor-rows">{previousRows.map(renderRow)}</ul>
        </details>}
      </> : !annualMode ? <>
        {!historicalOnly && previousCount > 0 && <details className="leave-historical-periods leave-editor-history" open={showPrevious} onToggle={event => setShowPrevious(event.currentTarget.open)}>
          <summary>Попередні періоди ({previousCount})</summary>
        </details>}
        <DictionaryTable label="Введення залишків" className="leave-table leave-editor-table"
          columns={[{ label: 'Обліковий період' }, { label: 'Днів', width: '7.5rem', className: 'leave-editor-days' }, ...(hasRowActions ? [{label:'Дії',width:'3.5rem',className:'leave-actions-column'}] : [])]}
          empty={visibleRows.length || previousCount ? undefined : 'Немає періодів для введення.'}>
          {visibleRows.map(renderRow)}
        </DictionaryTable>
      </> : null}
      {service && <div><button type="button" className="secondary-button" disabled={busy} onClick={addManual}>
        <Plus size={16} aria-hidden="true"/>{inline && historicalOnly ? 'Додати початковий період' : 'Додати період вручну'}
      </button></div>}
      {inline && error && <Alert variant="error">{error}</Alert>}
    </form>
    {confirmZeros && <ConfirmDialog title="Заповнити нулями?" variant="primary" confirmLabel="Заповнити нулями"
      message={`Кількість періодів вибраного виду для заповнення: ${zeroCount}. Нулі буде записано після натискання «Зберегти».`}
      onCancel={() => setConfirmZeros(false)} onConfirm={() => {
        setRows(rows.map(row => eligible(row) ? { ...row, days: '0' } : row))
        setConfirmZeros(false)
      }} />}
  </>
  if (inline) return <section className="leave-editor-inline" aria-label={`Редагування: ${typeLabel}`}>{content}{actions && createPortal(saveActions, actions)}</section>
  const annualTitles: Record<AnnualLeaveScenario, string> = {
    initial: 'Облікові періоди', new: 'Нові робочі періоди', history: 'Облікові періоди',
  }
  const annualIcon = annualMode === 'initial' || annualMode === 'history' ? <CalendarRange size={18} aria-hidden="true"/>
    : annualMode === 'new' ? <CalendarPlus size={18} aria-hidden="true"/>
      : undefined
  return <Modal title={annualMode ? annualTitles[annualMode] : (historicalOnly ? 'Історичні залишки – ' : 'Залишки – ') + typeLabel}
    description={annualMode ? undefined : employeeName} headerIcon={annualIcon} size={annualMode === 'new' ? 'compact' : 'wide'}
    className={'leave-editor-modal leave-management-dialog' + (annualMode ? ` leave-annual-scenario-modal leave-annual-${annualMode}-modal` : '')}
    busy={busy || annualReviewBusy} onClose={() => close(returnToParent)} footer={footer}>{content}</Modal>
}
