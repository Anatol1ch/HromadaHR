import useAccountingDate from './useAccountingDate'
import useOmsServiceLeaveProjection from './useOmsServiceLeaveProjection'
import { applyAvailableServiceLeaveSuggestions, omsPeriodRecommendation } from './service-leave-draft'
import Select from '../Select'
import { advanceFormFieldOnEnter } from '../../lib/keyboardNavigation'
import HelpTip from './HelpTip'
import ZeroBalanceToggle from './ZeroBalanceToggle'
import { hasConfirmedZeroBalance, useZeroBalanceVisibility } from './zero-balance-visibility'
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import DataState from '../DataState'
import InfoSection from '../InfoSection'
import AsyncActionButton from '../AsyncActionButton'
import { ArrowLeft, CalendarCheck, CalendarDays, CalendarPlus, CalendarRange, Calculator, Check, Pencil, Plus, Undo2, X } from 'lucide-react'
import type { LeavePeriodInput, PeriodLeaveType, ProposedLeavePeriod } from '../../../shared/leave'
import { formatDate, formatDateInput, parseDateInput } from '../../lib/dates'
import { personnelMessage } from '../../employees/model'
import Alert from '../Alert'
import ConfirmDialog from '../ConfirmDialog'
import DateField from '../DateField'
import DictionaryTable from '../DictionaryTable'
import Modal, { confirmModalClose } from '../Modal'
import ValidatedInput from '../ValidatedInput'
import LeaveAccountingTotalsRow from './LeaveAccountingTotalsRow'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import ServiceLeaveDate from './ServiceLeaveDate'
import { sumConfirmedPeriodBalances, type LeaveAccountingTotals } from './summary'
import { annualAccountingPeriods, annualNewPeriodsComplete, annualPeriodDrafts, annualPeriodsSnapshot, annualScenarioPeriods, BalanceDraftError, buildChanges, cutoff, hasNewEntitlement, initialBalanceDrafts, saveAnnualDraftAndReview, saveBalanceDraft, serviceDraftRows, setManualStart, shouldCompleteAnnualInitialReview, suggestedPeriodEnd, type AnnualLeaveScenario, type Draft, type Period } from './draft'

export const periodLabel = (period: Period) => formatDate(period.periodStart) + '–' + formatDate(period.periodEnd)

export default function BalanceEditor({ employeeId, employeeName, periods, type, typeLabel, navigationGuard, onClose, onSaved, rightsReady = true, historicalOnly = false, closeLabel = 'Скасувати', serviceStart, manualProposals = [], focusPeriodStart, childrenRightStatus, childrenRightDuration, childrenYearOptions = [], initialAccountingIncomplete = false, initiallyAddCalendarYear = false, calendarYearReturnFocus, onCalendarYearModalOpened, onCalendarYearModalCancelled, onCalendarYearModalStaged, inline = false, annualMode, initialReviewConfirmed = false, initialReviewRequired = false, annualProposals = [], annualThroughDate, onConfirmInitialBalance, actions, onPartialSave, completeInitialReviewOnSave = false, automaticOmsPeriods = false, periodHeadingActions, initiallyEditing = false, onEditCancel, onInlineEditingChange, registrationMode = false }: {
  employeeId: string; employeeName?: string; periods: Period[]; type: PeriodLeaveType; typeLabel: string; navigationGuard: RefObject<NavigationGuard>
  onClose: (dateWritten: boolean) => void; onSaved: (daysWritten: boolean, reviewCompleted?: boolean) => void | Promise<void>
  rightsReady?: boolean; historicalOnly?: boolean; closeLabel?: string; registrationMode?: boolean
  serviceStart?: string | null; manualProposals?: ProposedLeavePeriod[]
  focusPeriodStart?: string
  childrenRightStatus?: 'has_right' | 'no_right'; childrenRightDuration?: 10 | 17 | null; inline?: boolean; annualMode?: AnnualLeaveScenario
  childrenYearOptions?: ProposedLeavePeriod[]
  initialAccountingIncomplete?: boolean
  initiallyAddCalendarYear?: boolean
  calendarYearReturnFocus?: HTMLElement | null
  onCalendarYearModalOpened?: () => void
  onCalendarYearModalCancelled?: () => void
  onCalendarYearModalStaged?: () => void
  initialReviewConfirmed?: boolean; initialReviewRequired?: boolean; annualProposals?: ProposedLeavePeriod[]; annualThroughDate?: string
  onConfirmInitialBalance?: () => Promise<string | null>
  actions?: HTMLElement | null; onPartialSave?: () => void
  completeInitialReviewOnSave?: boolean
  automaticOmsPeriods?: boolean
  periodHeadingActions?: HTMLElement | null
  initiallyEditing?: boolean
  onEditCancel?: () => void
  onInlineEditingChange?: (editing: boolean) => void
}) {
  const {today, throughDate}=useAccountingDate()
  const formId = useId()
  const scenarioPeriods = annualMode === 'initial' ? annualAccountingPeriods(periods)
    : annualMode ? annualScenarioPeriods(periods, annualMode).sort((a, b) => a.periodStart.localeCompare(b.periodStart)) : periods
  const service = type === 'oms_service_additional'
  const projection=useOmsServiceLeaveProjection(employeeId,0,service&&!historicalOnly&&rightsReady)
  const initial = useRef<Draft[]>(initialBalanceDrafts(scenarioPeriods, type))
  const [draftRows, setRows] = useState<Draft[]>(() => {
    const base = annualMode ? annualPeriodDrafts(scenarioPeriods, type) : initial.current
    initial.current = base
    if (type !== 'children_social_additional' || !focusPeriodStart) return base
    const target = periods.find(period => period.status === 'proposed' && period.periodStart === focusPeriodStart)
    return target ? [...base, { period: target, days: '' }].sort((a, b) =>
      ('period' in a ? a.period.periodStart : '9999').localeCompare('period' in b ? b.period.periodStart : '9999')) : initial.current
  })
  const [annualEditingAll, setAnnualEditingAll] = useState(() => annualMode === 'initial' && (!!focusPeriodStart || initiallyEditing))
  const [newPeriodStart, setNewPeriodStart] = useState(() => {
    const proposals = annualScenarioPeriods(periods, 'new')
    return proposals.some(period => period.periodStart === focusPeriodStart) ? focusPeriodStart! : proposals[0]?.periodStart ?? ''
  })
  const [newPeriodInputTouched, setNewPeriodInputTouched] = useState(false)
  const previousAnnualMode = useRef(annualMode)
  const annualPeriodsKey = annualPeriodsSnapshot(periods)
  const previousAnnualPeriodsKey = useRef(annualPeriodsKey)
  const [savedDate, setSavedDate] = useState(serviceStart ?? null)
  const [dateValue, setDateValue] = useState(serviceStart ?? '')
  const [dateDraft, setDateDraft] = useState(formatDateInput(serviceStart ?? ''))
  const [dateError, setDateError] = useState('')
  const [dateWritten, setDateWritten] = useState(false)
  const preview = service && !automaticOmsPeriods
    ? serviceDraftRows(draftRows, dateValue || null, throughDate, manualProposals, historicalOnly) : undefined
  const rows = preview?.rows ?? draftRows
  const zeroVisibility = useZeroBalanceVisibility(rows, row => 'period' in row ? row.period.periodStart : `manual:${row.id}`,
    row => 'period' in row && hasConfirmedZeroBalance(row.period),
    annualMode !== 'initial' || annualEditingAll)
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
  const dateDirty = service && !automaticOmsPeriods && dateDraft !== formatDateInput(savedDate ?? '')
  const childYears = type === 'children_social_additional' ? childrenYearOptions.filter(period =>
    period.status === 'proposed' && period.accountingBasis === 'initial_balance' &&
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
    const periodsChanged = previousAnnualPeriodsKey.current !== annualPeriodsKey
    if (!annualMode || (!modeChanged && !periodsChanged)) return
    previousAnnualMode.current = annualMode
    previousAnnualPeriodsKey.current = annualPeriodsKey
    const nextPeriods = annualMode === 'initial' ? annualAccountingPeriods(periods)
      : annualScenarioPeriods(periods, annualMode).sort((a, b) => a.periodStart.localeCompare(b.periodStart))
    const nextDrafts = annualPeriodDrafts(nextPeriods, type)
    initial.current = nextDrafts
    setRows(nextDrafts)
    setAnnualEditingAll(annualMode === 'initial' && (!!focusPeriodStart || initiallyEditing))
    setNewPeriodStart(annualScenarioPeriods(periods, 'new').some(period => period.periodStart === focusPeriodStart)
      ? focusPeriodStart! : annualScenarioPeriods(periods, 'new')[0]?.periodStart ?? '')
    setNewPeriodInputTouched(false)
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
        : focusPeriodStart && annualMode === 'initial' ? form.current?.querySelector<HTMLElement>('tr[data-period-start]') : undefined
      target?.focus()
    })
  }, [annualMode, annualPeriodsKey, focusPeriodStart, initiallyEditing])
  useLayoutEffect(() => {
    if (!focusPeriodStart) return
    if (annualMode === 'initial') setAnnualEditingAll(true)
    const row = Array.from(form.current?.querySelectorAll<HTMLElement>('[data-period-start]') ?? [])
      .find(candidate => candidate.dataset.periodStart === focusPeriodStart)
    if (!row) return
    row.scrollIntoView({ block: 'center' })
    row.querySelector<HTMLElement>('input:not(.app-select-validity),button')?.focus()
  }, [annualMode, annualEditingAll, focusPeriodStart, rows.length, showPrevious])
  useEffect(() => {
    if (!service || automaticOmsPeriods || historicalOnly || !rightsReady || dateDirty || !projection.value) return
    setRows(current => {
      const latest = serviceDraftRows(current, dateValue || null, throughDate, manualProposals, historicalOnly).rows
      const suggested = applyAvailableServiceLeaveSuggestions(latest, projection.value, today)
      return suggested === latest ? current : suggested
    })
  }, [service, automaticOmsPeriods, annualMode, historicalOnly, rightsReady, dateDirty, projection.value, dateValue, throughDate, manualProposals, today])
  const isEnteredDraft = (row: Draft) => !row.suggestedFromProjection &&
    (!service || !('period' in row) || row.period.status === 'confirmed' || row.days.trim())
  const enteredRows = rows.filter(isEnteredDraft)
  const initialEnteredRows = initial.current.filter(isEnteredDraft)
  const close = useUnsavedChanges(dateDirty || JSON.stringify(enteredRows) !== JSON.stringify(initialEnteredRows), pending, navigationGuard, form)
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
      const latest = service && !automaticOmsPeriods
        ? serviceDraftRows(current, dateValue || null, throughDate, manualProposals, historicalOnly).rows
        : current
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
      return { ...row, days: String(row.period.suggestedDays ?? omsRecommendedDays ?? '') }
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
    if (annualMode === 'new' && !selectedNewPeriod) {
      setError('Обліковий період більше недоступний. Поверніться до відомості та оновіть дані.')
      return
    }
    if (annualMode === 'new' && !changes.length) {
      setError('Укажіть кількість календарних днів для підтвердження періоду.')
      return
    }
    const shouldConfirmInitial = inline && initialReviewRequired && !initialReviewConfirmed &&
      ((annualMode === 'initial' && annualEditingAll) || completeInitialReviewOnSave) && shouldCompleteAnnualInitialReview(changes)
    if (!changes.length && date === undefined) {
      if (shouldConfirmInitial) {
        await save(undefined, changes, true)
        return
      }
      if (annualMode === 'initial' && annualEditingAll) {
        setAnnualEditingAll(false)
        onInlineEditingChange?.(false)
        setError('')
        setRowError(undefined)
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
    await save(date, changes, shouldConfirmInitial)
  }

  async function save(date: string | null | undefined, changes: LeavePeriodInput[], completeInitialReview = false) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      if (completeInitialReview && date === undefined && inline && initialReviewRequired && !initialReviewConfirmed &&
        (annualMode === 'initial' || completeInitialReviewOnSave)) {
        const completion = await saveAnnualDraftAndReview(window.hromadaHR.leave, employeeId, changes,
          onConfirmInitialBalance ?? (async () => 'Не вдалося підтвердити повноту початкових даних.'))
        if (!alive.current) return
        if (completion.kind === 'period-error') {
          setError(completion.code ? personnelMessage(completion.code) : 'Не вдалося зберегти облікові періоди. Повторіть спробу.')
          return
        }
        if (completion.kind === 'review-error') {
          setError(completion.periodsSaved
            ? `Залишки збережено, але повноту не підтверджено. ${completion.message}`
            : completion.message)
          if (completion.periodsSaved) onPartialSave?.()
          return
        }
        await onSaved(completion.periodsSaved, true)
        if (annualMode === 'initial') {
          setAnnualEditingAll(false)
          onInlineEditingChange?.(false)
        }
        return
      }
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
        const shouldReviewAfterDate = completeInitialReview && date !== undefined && inline &&
          initialReviewRequired && !initialReviewConfirmed && completeInitialReviewOnSave && shouldCompleteAnnualInitialReview(changes)
        if (shouldReviewAfterDate) {
          let reviewError: string | null = null
          try { reviewError = await (onConfirmInitialBalance ?? (async () => 'Не вдалося підтвердити повноту початкових даних.'))() }
          catch { reviewError = 'Не вдалося підтвердити повноту початкових даних.' }
          if (!alive.current) return
          if (reviewError) {
            setError(`Дані збережено, але початковий облік не завершено. ${reviewError}`)
            onPartialSave?.()
            return
          }
          await onSaved(changes.length > 0, true)
          return
        }
        await onSaved(changes.length > 0, false)
        if (annualMode === 'initial') {
          setAnnualEditingAll(false)
          onInlineEditingChange?.(false)
        }
      }
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }

  function beginInitialBalanceEdit() {
    setError('')
    setRowError(undefined)
    setAnnualEditingAll(true)
    onInlineEditingChange?.(true)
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
  const omsRecommendedDays = service && selectedNewPeriod
    ? omsPeriodRecommendation(projection.value, selectedNewPeriod.periodStart, selectedNewPeriod.periodEnd, today) ?? undefined
    : undefined
  const originalDaysByPeriod = new Map(initial.current.flatMap(row => 'period' in row ? [[row.period.periodStart, row.days] as const] : []))
  const initialHasChanges = annualMode === 'initial' && annualEditingAll && rows.some(row =>
    'period' in row && row.days !== originalDaysByPeriod.get(row.period.periodStart))
  const initialPreviewInvalid = !!initialHasChanges && rows.some(row => {
    if (!('period' in row) || row.days === originalDaysByPeriod.get(row.period.periodStart)) return false
    const value = row.days.trim()
    const used = row.period.status === 'proposed' ? 0 : 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : undefined
    return !value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) ||
      typeof used !== 'number' || Number(value) < used
  })
  const initialTableTotals: LeaveAccountingTotals = (() => {
    if (!annualEditingAll || annualMode !== 'initial') {
      return sumConfirmedPeriodBalances(scenarioPeriods, initialReviewRequired && !initialReviewConfirmed)
    }
    const saved = rows.filter((row): row is Extract<Draft, { period: Period }> => 'period' in row)
    const filled = saved.filter(row => row.period.status === 'confirmed' || row.days.trim() !== '')
    const validDays = filled.every(row => /^\d+$/.test(row.days.trim()) && Number.isSafeInteger(Number(row.days)) && Number(row.days) >= 0)
    const entered = validDays ? filled.reduce((sum, row) => sum + BigInt(row.days.trim()), 0n).toString() : null
    const usedKnown = saved.length > 0 && saved.every(row => row.period.status === 'proposed' ||
      'usedDays' in row.period && typeof row.period.usedDays === 'number' && Number.isSafeInteger(row.period.usedDays) && row.period.usedDays >= 0)
    const used = usedKnown ? saved.reduce((sum, row) => sum + BigInt(row.period.status === 'proposed' ? 0
      : 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : 0), 0n).toString() : null
    const missingChildrenYears = type === 'children_social_additional' && childYears.some(year => !saved.some(row => row.period.periodStart === year.periodStart))
    const previewIncomplete = type !== 'children_social_additional' && initialAccountingIncomplete ||
      initialReviewRequired && !initialReviewConfirmed || missingChildrenYears || saved.some(row => row.period.status === 'proposed' && !row.days.trim())
    const remainingKnown = !previewIncomplete && !initialPreviewInvalid && validDays && saved.length > 0 && saved.every(row => {
      const usedDays = row.period.status === 'proposed' ? 0 : 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : undefined
      return typeof usedDays === 'number' && /^\d+$/.test(row.days.trim()) && Number(row.days) >= usedDays
    })
    const remaining = remainingKnown ? saved.reduce((sum, row) => {
      const usedDays = row.period.status === 'proposed' ? 0 : 'usedDays' in row.period && typeof row.period.usedDays === 'number' ? row.period.usedDays : 0
      return sum + BigInt(Number(row.days) - usedDays)
    }, 0n).toString() : null
    return { enteredDays: entered, usedDays: used, remainingDays: remaining }
  })()
  const annualActions = annualMode === 'initial' && inline ? null : <>
    {annualMode === 'initial' && annualEditingAll && <button type="button" className="secondary-button" disabled={busy} onClick={() => {
      setRows(initial.current)
      setAnnualEditingAll(false)
      setError('')
      setRowError(undefined)
    }} tabIndex={-1}>Скасувати редагування</button>}
    {!(annualMode === 'initial' && annualEditingAll) && <button type="button" className="secondary-button" disabled={busy} onClick={() => navigationGuard.current(returnToParent)} tabIndex={-1}><ArrowLeft size={16} aria-hidden="true"/>Назад</button>}
    {annualMode === 'initial' && annualEditingAll && <AsyncActionButton type="submit" form={formId} className="primary-button"
      pending={busy} icon={<Check size={16} aria-hidden="true"/>} label="Зберегти періоди" pendingLabel="Зберігаємо…" />}
    {annualMode === 'new' && newPeriodStart && <AsyncActionButton type="submit" form={formId} className="primary-button"
      disabled={!selectedNewPeriod} pending={busy} icon={<Check size={16} aria-hidden="true"/>} label="Підтвердити період" pendingLabel="Підтверджуємо…" />}
  </>
  const saveActions = annualMode ? annualActions : <>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => close(returnToParent)} tabIndex={-1}>{closeLabel}</button>
    <AsyncActionButton type="submit" form={formId} className="primary-button" pending={busy} icon={<Check size={16} aria-hidden="true"/>}
      label={inline ? 'Зберегти періоди' : 'Зберегти'} pendingLabel="Зберігаємо…" />
  </>
  const footer = <div className="leave-dialog-footer">
      {error && <Alert variant="error">{error}</Alert>}
      <div className="leave-dialog-actions leave-editor-actions">
        {!inline && !annualMode && type !== 'children_social_additional' && <button type="button" className="secondary-button" disabled={busy || !zeroCount} onClick={() => setConfirmZeros(true)} tabIndex={-1}>Заповнити порожні нулями ({zeroCount})</button>}
        <div className="leave-save-actions">
          {saveActions}
        </div>
      </div>
    </div>
  const Row = inline && !annualMode ? 'li' : 'tr'
  const Cell = inline && !annualMode ? 'div' : 'td'
  const renderRow = ({ row, index }: { row: Draft; index: number }) => {
    const manualStart = 'start' in row ? parseDateInput(row.start) : null
    const basis = 'period' in row ? row.period.accountingBasis : manualStart ? manualStart < cutoff ? 'initial_balance' : 'confirmed_entitlement' : null
    if (annualMode && 'period' in row) {
      const period = row.period
      const isEditing = annualMode === 'initial' ? annualEditingAll
        : annualMode === 'new' ? period.periodStart === newPeriodStart
          : false
      const proposed = period.status === 'proposed'
      const label = basis === 'initial_balance' ? 'Початковий залишок' : 'Робочий період'
      const usage = 'usedDays' in period && typeof period.usedDays === 'number' ? period.usedDays : null
      const remaining = 'availableDays' in period && typeof period.availableDays === 'number' ? period.availableDays : null
      const usedDays = usage ?? 0
      const previewText = row.days.trim()
      const previewDays = /^\d+$/.test(previewText) && Number.isSafeInteger(Number(previewText)) && Number(previewText) >= usedDays
        ? Number(previewText) - usedDays : null
      const originalDays = initial.current[index] && 'period' in initial.current[index] ? initial.current[index].days : ''
      const isChanged = annualMode === 'initial' && row.days !== originalDays
      const zeroRowClass = zeroVisibility.rowClass(period.periodStart)
      return <Row data-draft-index={index} key={period.periodStart + '/' + period.periodEnd} data-period-start={period.periodStart}
        tabIndex={focusPeriodStart === period.periodStart ? -1 : undefined}
        className={'leave-annual-period-row' + (isEditing ? ' is-editing' : '') + (zeroRowClass ? ' ' + zeroRowClass : '')}
        aria-hidden={zeroRowClass?.includes('is-hiding') || undefined}>
        <Cell className="leave-annual-period-context">
          <div className="leave-annual-period-copy"><strong className="leave-period">{periodLabel(period)}</strong>
            {(annualMode === 'initial' || annualMode === 'new') && <small className="leave-period-note">{label}</small>}</div>
        </Cell>
        <Cell className="leave-annual-period-days">
          <div className="leave-annual-period-value">{isEditing ? <div className="recipient-field leave-days-field">
            <ValidatedInput id={formId + '-annual-days-' + period.periodStart} type="text" inputMode="numeric" disabled={busy} value={row.days}
              className={isChanged ? 'leave-annual-days-input is-changed' : 'leave-annual-days-input'}
              aria-label={`Внесено за період ${periodLabel(period)}`}
              aria-invalid={rowError?.row === index || undefined} aria-describedby={rowError?.row === index ? formId + '-row-error' : undefined}
              onChange={event => update(index, current => ({ ...current, days: event.target.value, suggestedAnnual: false }))}/>
            {rowError?.row === index && <small id={formId + '-row-error'} className="recipient-field-error" role="alert">{rowError.message}</small>}
          </div> : <span className="leave-annual-day-value" aria-label={proposed ? 'Дані не внесено' : undefined}>{proposed ? '—' : period.confirmedDays}</span>}</div>
        </Cell>
        {annualMode !== 'new' && <Cell className="leave-annual-period-days"><div className="leave-annual-period-value">{usage == null ? '—' : <span className="leave-annual-day-value">{usage}</span>}</div></Cell>}
        {annualMode !== 'new' && <Cell className="leave-annual-period-days"><div className="leave-annual-period-value">
          {annualMode === 'initial' && annualEditingAll && isChanged
            ? <><span className="leave-annual-day-value">{previewDays ?? '—'}</span><small className={previewDays == null ? 'leave-annual-row-invalid' : 'leave-annual-row-preview'}>{previewDays == null ? 'Не розраховано' : 'Попередньо'}</small></>
            : remaining == null ? '—' : <span className="leave-annual-day-value">{remaining}</span>}
        </div></Cell>}
      </Row>
    }
    if (registrationMode && type === 'children_social_additional' && 'period' in row) {
      const period = row.period
      return <Row data-draft-index={index} key={period.periodStart} data-period-start={period.periodStart}>
        <Cell><span className="leave-period">{periodLabel(period)}</span></Cell>
        <Cell>{period.status === 'confirmed' ? 'Підтверджено' : 'Не підтверджено'}</Cell>
        <Cell>{period.status === 'proposed' && basis === 'confirmed_entitlement'
          ? <Select label={`Тривалість за ${period.periodStart.slice(0, 4)} рік`} value={row.days === '10' || row.days === '17' ? row.days : ''}
              placeholder="Оберіть тривалість" required disabled={busy} advanceOnSelect={false}
              options={[{ value: '10', label: '10 к. дн.' }, { value: '17', label: '17 к. дн.' }]}
              onChange={days => update(index, current => ({ ...current, days, suggestedFromProjection: undefined, suggestionDismissed: true }))}/>
          : <div className="recipient-field leave-days-field"><ValidatedInput inputMode="numeric" disabled={busy} value={row.days}
              aria-label={'Днів за період ' + periodLabel(period)} aria-invalid={rowError?.row === index || undefined}
              onChange={event => { const days = event.target.value; update(index, current => ({ ...current, days, suggestedFromProjection: undefined, suggestionDismissed: true })) }}/>
              {rowError?.row === index && <small className="recipient-field-error" role="alert">{rowError.message}</small>}</div>}</Cell>
      </Row>
    }
    return <Row data-draft-index={index} key={'period' in row ? row.period.periodStart + '/' + row.period.periodEnd : row.id} data-period-start={'period' in row ? row.period.periodStart : undefined} className={'start' in row ? 'leave-manual-period' : undefined}>
      <Cell>{'period' in row ? <span className="leave-period">{type === 'children_social_additional' ? row.period.periodStart.slice(0, 4) + ' рік · ' + periodLabel(row.period) : periodLabel(row.period)}{row.period.periodStart>today&&<small className="leave-period-note">Майбутній період</small>}</span> : <>
        {row.endEdited && suggestedPeriodEnd(row.startIso) && suggestedPeriodEnd(row.startIso) !== row.endIso &&
          <button type="button" className="secondary-button leave-recalculate-end" disabled={busy}
            onClick={() => update(index, current => 'start' in current ? setManualStart({ ...current, endEdited: false }, current.startIso) : current)} tabIndex={-1}>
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
      {hasRowActions && <Cell className="leave-actions-column">{'start' in row && <button type="button" className="table-action leave-icon-action" title="Прибрати рядок" aria-label={`Прибрати незбережений рядок ${index + 1}`} disabled={busy} onClick={() => { setRowError(undefined); setRows(rows.filter((_,i)=>i!==index)) }} tabIndex={-1}><X size={16} aria-hidden="true" /></button>}</Cell>}
    </Row>
  }
  const addManual = () => {
    const id = nextRowId.current++
    setRows([...rows, { id, start: '', end: '', startIso: '', endIso: '', days: '' }])
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('.leave-manual-period:last-child input')?.focus())
  }
  const [addingYear, setAddingYear] = useState(initiallyAddCalendarYear)
  const [yearDraft, setYearDraft] = useState('')
  const [yearDays, setYearDays] = useState('')
  const [yearError, setYearError] = useState('')
  useEffect(() => {
    if (!initiallyAddCalendarYear) return
    setAddingYear(true)
    onCalendarYearModalOpened?.()
  }, [initiallyAddCalendarYear, onCalendarYearModalOpened])
  function closeCalendarYearModal() {
    setAddingYear(false)
    setYearDraft(''); setYearDays(''); setYearError('')
    onCalendarYearModalCancelled?.()
  }
  function stageCalendarYear() {
    const period = childYears.find(item => item.periodStart === yearDraft)
    const amount = yearDays.trim()
    if (!period) { setYearError('Оберіть календарний рік.'); return }
    if (!/^\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) < 0) {
      setYearError('Введіть ціле невід’ємне значення календарних днів.'); return
    }
    if (rows.some(row => 'period' in row && row.period.periodStart === period.periodStart)) {
      setYearError('Цей календарний рік уже додано до редактора.'); return
    }
    if (period.periodEnd < today) setShowPrevious(true)
    setRows(current => [...current, { period, days: amount }].sort((a, b) =>
      ('period' in a ? a.period.periodStart : '').localeCompare('period' in b ? b.period.periodStart : '')))
    setAddingYear(false)
    setYearDraft(''); setYearDays(''); setYearError('')
    onCalendarYearModalStaged?.()
    requestAnimationFrame(() => {
      const row = Array.from(form.current?.querySelectorAll<HTMLElement>('[data-period-start]') ?? [])
        .find(candidate => candidate.dataset.periodStart === period.periodStart)
      row?.querySelector<HTMLElement>('input:not(.app-select-validity)')?.focus()
    })
  }
  const editorFields = <>
      {service && annualMode !== 'new' && !automaticOmsPeriods && <ServiceLeaveDate value={dateValue} disabled={busy} error={dateError} onChange={setDateValue}
        onDraftChange={value => { setDateDraft(value); setDateError(''); setRowError(undefined) }}/>}
      {service&&projection.error&&<Alert variant="info" action={<button type="button" onClick={projection.onRetry}>Повторити</button>}>Рекомендація недоступна. {projection.error} Дні можна внести вручну.</Alert>}
      {!annualMode && !registrationMode && <p className="leave-editor-help"><HelpTip label="Як заповнювати залишки"
        text="Порожнє поле залишає період без запису. Введіть 0, щоб підтвердити відсутність залишку. Початкові залишки враховують операції до 31.12.2026. Пропозиції стають підтвердженими після збереження."/> Як заповнювати дні</p>
      }
      {inline && !annualMode && !rows.length && <DataState kind="empty" compact icon={<CalendarDays size={16} aria-hidden="true"/>}
        message={type === 'children_social_additional' ? 'Немає внесених років' : 'Облікових періодів немає'}
        description={service && !automaticOmsPeriods && !dateValue ? 'Укажіть дату набуття права або внесіть історичний період вручну.' : undefined}/>}
      {type === 'children_social_additional' && childrenRightStatus !== 'has_right' &&
        periods.some(period => period.status === 'proposed' && period.accountingBasis === 'confirmed_entitlement') &&
        <Alert variant="info">Перед внесенням нової тривалості за календарний рік підтвердьте право в огляді відпустки.</Alert>}
      {historicalOnly && service && <p className="leave-muted">Доступні початкові залишки та виправлення внесених періодів.</p>}
      {annualMode && <div className="leave-annual-periods-panel">
      {annualMode === 'initial' && !inline && initialReviewRequired && !initialReviewConfirmed && <Alert variant="warning" className="leave-annual-incomplete-alert">
        <div className="leave-annual-incomplete-copy"><strong>Початковий облік потребує перевірки</strong>
          <span>Перевірте залишки станом на {formatDate(cutoff)}</span></div>
      </Alert>}
        {annualMode === 'new' && newPeriodOptions.length > 0 && newPeriod && selectedNewPeriod && <section className="leave-annual-new-period" aria-label="Підтвердження нового робочого періоду">
          {newPeriodOptions.length > 1 && <div className="recipient-field leave-annual-period-select">
            <Select label="Робочий період" value={newPeriodStart} disabled={busy}
              options={newPeriodOptions.map(row => ({ value: row.period.periodStart, label: periodLabel(row.period) }))}
              onChange={selectNewPeriod}/>
          </div>}
          <div className="leave-annual-new-period-heading"><strong>{periodLabel(selectedNewPeriod)}</strong>
            <span className="leave-annual-period-kind">{service
              ? selectedNewPeriod.periodStart > today ? 'Майбутній період' : selectedNewPeriod.periodEnd >= today ? 'Поточний період' : 'Непідтверджений період'
              : selectedNewPeriod.periodStart > today ? 'Майбутній робочий період' : selectedNewPeriod.periodEnd >= today ? 'Поточний робочий період' : 'Минулий непідтверджений період'}</span>
          </div>
          {service && projection.value?.status === 'calculated' && 'suggestedDays' in selectedNewPeriod && typeof selectedNewPeriod.suggestedDays === 'number' && <div className="leave-period-recommendation">
            <Calculator size={17} aria-hidden="true"/><span><strong>Тривалість визначено автоматично</strong><small>Кількість днів запропоновано відповідно до розрахованого стажу служби в ОМС на початок періоду.</small></span>
          </div>}
          {type === 'children_social_additional' && 'suggestedDays' in selectedNewPeriod && (selectedNewPeriod.suggestedDays === 10 || selectedNewPeriod.suggestedDays === 17) && <div className="leave-period-recommendation">
            <Calculator size={17} aria-hidden="true"/><span><strong>Тривалість визначено автоматично</strong><small>Кількість днів запропоновано відповідно до підтвердженої тривалості додаткової відпустки на дітей.</small></span>
          </div>}
          {!service && type === 'annual_main' && 'suggestedDays' in selectedNewPeriod && selectedNewPeriod.suggestedDays === 30 && <div className="leave-period-recommendation">
            <Calculator size={17} aria-hidden="true"/><span><strong>Запропоновано стандартну тривалість</strong><small>Для нового робочого періоду автоматично запропоновано 30 календарних днів щорічної основної відпустки</small></span>
          </div>}
          <div className="leave-annual-duration-row">
            <span className="leave-annual-duration-copy"><span className="leave-annual-duration-heading"><strong>Тривалість відпустки, к. дн.</strong>
              <HelpTip label="Довідка про тривалість відпустки"
                text={service ? 'Рекомендована тривалість визначається за підтвердженими даними стажу ОМС. Якщо рекомендація недоступна, внесіть значення після кадрової перевірки.' : type === 'children_social_additional' ? 'Запропонована тривалість відповідає збереженому рішенню щодо права на додаткову відпустку на дітей.' : 'Стандартна пропозиція для повного робочого року – 30 календарних днів. За потреби значення можна скоригувати.'}/></span></span>
            <div className="recipient-field leave-annual-new-days">
              <ValidatedInput id={formId + '-annual-new-days'} type="text" inputMode="numeric" disabled={busy}
                value={newPeriodInputTouched ? newPeriod.days : String('suggestedDays' in selectedNewPeriod ? selectedNewPeriod.suggestedDays ?? omsRecommendedDays ?? '' : omsRecommendedDays ?? '')}
                aria-label={`Календарні дні за період ${periodLabel(selectedNewPeriod)}`}
                aria-invalid={rowError?.row === rows.indexOf(newPeriod) || undefined}
                aria-describedby={rowError?.row === rows.indexOf(newPeriod) ? formId + '-row-error' : undefined}
                onChange={event => { setNewPeriodInputTouched(true); update(rows.indexOf(newPeriod), row => ({ ...row, days: event.target.value }))}}/>
              {rowError?.row === rows.indexOf(newPeriod) && <small id={formId + '-row-error'} className="recipient-field-error" role="alert">{rowError.message}</small>}
            </div>
          </div>
        </section>}
        {annualMode === 'new' && !newPeriodOptions.length && type === 'annual_main' && (annualNewPeriodsComplete(periods, annualProposals,
          annualThroughDate ?? throughDate, initialReviewRequired)
          ? <Alert variant="success" className="leave-annual-period-complete" icon={<CalendarCheck size={18} aria-hidden="true"/>}>
            <strong>Усі робочі періоди підтверджено</strong><span>Наступний робочий період уже внесено до обліку.</span>
          </Alert>
          : <DataState kind="planned" compact icon={<CalendarPlus size={16} aria-hidden="true"/>}
            message="Наразі немає доступних періодів для підтвердження"/>)}
        {annualMode === 'new' && !newPeriodOptions.length && service && <DataState kind="planned" compact icon={<CalendarPlus size={16} aria-hidden="true"/>}
          message="Наразі немає періодів для підтвердження" description="Перевірте дані стажу та набуття права."/>}
        {annualMode !== 'new' && rows.length ? <DictionaryTable label="Облікові періоди щорічної відпустки"
          className="leave-table leave-annual-scenario-table is-accounting" columns={[
            { label:'Період', width:'53%' }, { label:annualEditingAll ? <span className="leave-annual-column-label">Внесено <HelpTip label="Як заповнювати внесені дні"
              text="Порожнє поле означає, що обліковий запис за період не створюється. Значення 0 означає явно внесений нульовий залишок. Для вже збереженого періоду порожнє поле не видаляє запис. Перед збереженням початкового обліку переконайтеся, що внесені всі наявні невикористані дні."/></span> : 'Внесено', width:'15.66%', className:'leave-annual-number' },
            { label:'Використано', width:'15.67%', className:'leave-annual-number' }, { label:'Залишок', width:'15.67%', className:'leave-annual-number' },
          ]} footer={annualMode === 'initial' ? <LeaveAccountingTotalsRow totals={initialTableTotals} preview={initialHasChanges}/> : undefined}>{annualMode === 'initial' && !annualEditingAll && zeroVisibility.emptyByFilter
            ? <tr><td colSpan={4}><DataState kind="empty" compact message="Усі внесені періоди мають нульовий залишок"/></td></tr>
            : (annualMode === 'initial' && !annualEditingAll ? zeroVisibility.visibleRows : rows).map(row => renderRow({ row, index: rows.indexOf(row) }))}</DictionaryTable> : annualMode !== 'new' && !rows.length
            ? <DataState kind="empty" compact className={type === 'children_social_additional' ? 'leave-oms-empty-state' : undefined}
              icon={<CalendarDays size={type === 'children_social_additional' ? 17 : 16} aria-hidden="true"/>}
              message={type === 'children_social_additional' && childrenRightStatus === 'has_right' ? 'Облікові періоди відсутні' : 'Облікових періодів немає'}
              description={type === 'children_social_additional' && childrenRightStatus === 'has_right' ? 'Додайте календарний рік для початку обліку відпустки.' : undefined}/> : null}
        {annualMode === 'initial' && inline && annualEditingAll && <div className="leave-inline-edit-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => confirmModalClose(
            dateDirty || JSON.stringify(enteredRows) !== JSON.stringify(initialEnteredRows), () => {
            setRows(initial.current)
            setAnnualEditingAll(false)
            onInlineEditingChange?.(false)
            setError('')
            setRowError(undefined)
            onEditCancel?.()
          }, form.current, { message: 'Якщо скасувати редагування, усі незбережені зміни облікових періодів буде втрачено.', confirmLabel: 'Скасувати редагування' })}><Undo2 size={16} aria-hidden="true"/>Скасувати</button>
          {(type !== 'children_social_additional' || rows.length > 0) && <AsyncActionButton type="submit" className="primary-button" pending={busy}
            icon={<Check size={16} aria-hidden="true"/>} label="Зберегти" pendingLabel="Зберігаємо…" />}
        </div>}
        {annualMode === 'initial' && !annualEditingAll && <button type="button" className="primary-button leave-annual-edit-all"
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
          columns={registrationMode && type === 'children_social_additional'
            ? [{ label: 'Обліковий період' }, { label: 'Підтвердження', width: '25%' }, { label: 'Днів', width: '7.5rem', className: 'leave-editor-days' }]
            : [{ label: 'Обліковий період' }, { label: 'Днів', width: '7.5rem', className: 'leave-editor-days' },  ...(hasRowActions ? [{label:'Дії',width:'3.5rem',className:'leave-actions-column'}] : [])]}
          empty={visibleRows.length || previousCount ? undefined : 'Немає періодів для введення.'}>
          {visibleRows.map(renderRow)}
        </DictionaryTable>
      </> : null}
      {service && !automaticOmsPeriods && <div><button type="button" className="secondary-button" disabled={busy} onClick={addManual}>
        <Plus size={16} aria-hidden="true"/>{inline && historicalOnly ? 'Додати початковий період' : 'Додати період вручну'}
      </button></div>}
      {inline && error && <Alert variant="error">{error}</Alert>}
  </>
  const content = <>
    <form id={formId} ref={form} className="leave-layout leave-editor" onKeyDown={advanceFormFieldOnEnter} onSubmit={event => void submit(event)}>
      {registrationMode ? <InfoSection title="Облікові періоди" icon={<CalendarRange size={17}/>}
        className="leave-registration-periods"
        help={<HelpTip label="Як заповнювати дні" text="Порожнє поле залишає період без запису. Значення 0 підтверджує відсутність залишку. Початкові залишки враховують операції до 31.12.2026. Запропоновані дні стають підтвердженими після збереження."/>}>{editorFields}</InfoSection> : editorFields}
    </form>
    {addingYear && <Modal title="Додавання календарного року" headerIcon={<CalendarPlus size={18} aria-hidden="true"/>} size="compact" returnFocus={calendarYearReturnFocus}
      className="leave-child-year-modal" dirty={!!yearDraft || !!yearDays} onClose={closeCalendarYearModal}
      footer={<div className="leave-manager-actions">
        <button type="button" className="secondary-button" onClick={() => confirmModalClose(!!yearDraft || !!yearDays, closeCalendarYearModal, undefined, {
          message:'Якщо скасувати додавання календарного року зараз, введені дані не потраплять до чернетки.', confirmLabel:'Скасувати додавання',
        })}><ArrowLeft size={16} aria-hidden="true"/>Назад</button>
        <button type="button" className="primary-button" disabled={!yearDraft || !yearDays.trim()} onClick={stageCalendarYear}><Check size={16} aria-hidden="true"/>Додати період</button>
      </div>}>
      <div className="leave-annual-new-period leave-child-year-modal-content">
        <div className="recipient-field leave-annual-period-select">
          <Select label="Календарний рік" value={yearDraft} placeholder="Оберіть рік" advanceOnSelect={false}
            options={childYears.map(period => ({ value: period.periodStart, label: period.periodStart.slice(0, 4) }))} onChange={value => {
              setYearDraft(value); setYearDays(childrenRightDuration === 10 || childrenRightDuration === 17 ? String(childrenRightDuration) : ''); setYearError('')
            }}/>
        </div>
        {yearDraft && <>
          <div className="leave-annual-new-period-heading leave-child-year-range">
            <strong>{formatDate(`${yearDraft.slice(0,4)}-01-01`)}–{formatDate(`${yearDraft.slice(0,4)}-12-31`)}</strong>
            <span className="leave-annual-period-kind">Початковий залишок</span>
          </div>
          {childrenRightDuration === 10 || childrenRightDuration === 17 ? <div className="leave-period-recommendation">
            <Calculator size={17} aria-hidden="true"/><span><strong>Рекомендована тривалість – {childrenRightDuration} к. дн.</strong><small>Відповідно до встановленої тривалості відпустки.</small></span>
          </div> : null}
          <div className="leave-child-year-days">
            <label htmlFor={formId + '-initial-days'}><span className="leave-child-year-days-label"><strong>Початковий залишок, к. дн.</strong><HelpTip label="Фактичний початковий залишок" text="Вкажіть фактичну кількість невикористаних днів за обраний рік. Рекомендоване значення є лише пропозицією і не підтверджує історичний залишок автоматично."/></span></label>
            <div className="recipient-field leave-annual-new-days leave-child-year-days-field">
              <ValidatedInput id={formId + '-initial-days'} className="leave-annual-days-input" type="text" inputMode="numeric" required pattern="[0-9]+" value={yearDays} aria-label="Початковий залишок у календарних днях" aria-invalid={!!yearError || undefined} aria-describedby={yearError ? formId + '-initial-days-error' : undefined}
                onChange={event => { setYearDays(event.target.value); setYearError('') }}/>
              {yearError && <small id={formId + '-initial-days-error'} className="recipient-field-error" role="alert">{yearError}</small>}
            </div>
          </div>
        </>}
      </div>
    </Modal>}
    {confirmZeros && <ConfirmDialog title="Заповнити нулями?" variant="primary" confirmLabel="Заповнити нулями"
      message={`Кількість періодів вибраного виду для заповнення: ${zeroCount}. Нулі буде записано після натискання «Зберегти».`}
      onCancel={() => setConfirmZeros(false)} onConfirm={() => {
        setRows(rows.map(row => eligible(row) ? { ...row, days: '0' } : row))
        setConfirmZeros(false)
      }} />}
  </>
  if (inline) return <section className={'leave-editor-inline' + (annualMode === 'initial' && annualEditingAll ? ' is-editing' : '')} aria-label={`Редагування: ${typeLabel}`}>{content}{actions && createPortal(annualMode === 'initial' ? null : saveActions, actions)}
    {annualMode === 'initial' && periodHeadingActions && createPortal(annualEditingAll
      ? <span className="leave-period-editing-badge"><Pencil size={13} aria-hidden="true"/>Редагування</span>
      : <ZeroBalanceToggle hidden={zeroVisibility.targetHidden}
      disabled={zeroVisibility.disabled} onClick={zeroVisibility.toggle}/>, periodHeadingActions)}
  </section>
  const annualTitles: Record<AnnualLeaveScenario, string> = {
    initial: 'Облікові періоди', new: 'Нові робочі періоди',
  }
  const annualIcon = annualMode === 'initial' ? <CalendarRange size={18} aria-hidden="true"/>
    : annualMode === 'new' ? <CalendarPlus size={18} aria-hidden="true"/>
      : undefined
  return <Modal title={annualMode ? annualMode === 'new' && service ? 'Підтвердження періоду ОМС' : annualTitles[annualMode] : (historicalOnly ? 'Історичні залишки – ' : 'Залишки – ') + typeLabel}
    description={annualMode ? undefined : employeeName} headerIcon={annualIcon} size={annualMode === 'new' ? 'compact' : 'wide'}
    className={'leave-editor-modal leave-management-dialog' + (registrationMode ? ' leave-registration-balance-editor' : '') + (annualMode ? ` leave-annual-scenario-modal leave-annual-${annualMode}-modal` : '')}
    busy={busy} onClose={() => close(returnToParent)} footer={footer}>{content}</Modal>
}
