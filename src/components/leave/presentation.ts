import { leaveTypes, periodLeaveTypes, type EmployeeLeaveRight, type LeaveType } from '../../../shared/leave.ts'
import type { LeavePeriodAttentionItem } from '../../../shared/leave.ts'
import { formatDate } from '../../lib/dates.ts'
export const rightLabels = {
  has_right: 'Право підтверджено',
  no_right: 'Права немає',
  unknown: 'Право не перевірено',
} satisfies Record<EmployeeLeaveRight['status'] | 'unknown', string>
export const leaveLabels = {
  study_leave: 'Додаткова на навчання',
  veteran_special_leave: 'Для УБД та інших категорій за статтею 16-2',
  chernobyl_special_leave: 'Для постраждалих унаслідок Чорнобильської катастрофи',
  annual_main: 'Щорічна основна',
  oms_service_additional: 'Додаткова за стаж',
  children_social_additional: 'Додаткова на дітей',
}
export const leaveWorkspaceLabels = {
  ...leaveLabels,
  oms_service_additional: 'Додаткова за стаж ОМС',
  study_leave: 'Навчальна',
  veteran_special_leave: 'Для УБД та інших категорій',
} satisfies Record<LeaveType, string>
export const periodLeaveOptions = periodLeaveTypes.map(value => ({ value, label: leaveLabels[value] }))
export const leaveOptions = leaveTypes.map(value => ({ value, label: leaveLabels[value] }))

export type LeaveAttentionIcon = 'balance' | 'service' | 'right' | 'calendar' | 'period'
export function leaveAttentionPresentation(item: LeavePeriodAttentionItem) {
  const name = leaveWorkspaceLabels[item.leaveType]
  if (item.reviewReason === 'initial_balance') return {
    title: 'Початкові залишки', detail: `${name} · Перевірте залишки станом на 01.01.2027`, action: 'Керувати', icon: 'balance' as const,
  }
  if (item.reviewReason === 'service_data') return {
    title: 'Право за стажем ОМС', detail: 'Уточніть дані стажу для визначення права на додаткову відпустку', action: 'Керувати', icon: 'service' as const,
  }
  if (item.reviewReason === 'right') return {
    title: 'Перевірка права', detail: `${name} · Підтвердьте наявність або відсутність права`, action: 'Перевірити право', icon: 'right' as const,
  }
  if (item.leaveType === 'children_social_additional') return {
    title: 'Тривалість за рік', detail: `${name} · Оберіть 10 або 17 днів за ${item.periodStart?.slice(0, 4) ?? 'поточний'} рік`, action: 'Обрати тривалість', icon: 'calendar' as const,
  }
  const period = item.periodStart && item.periodEnd ? `${formatDate(item.periodStart)}–${formatDate(item.periodEnd)}` : 'Поточний обліковий період'
  const recommendation = item.suggestedDays === null ? '' : ` · Пропозиція ${item.suggestedDays} к. дн.`
  return { title: 'Підтвердження періоду', detail: `${name} · ${period}${recommendation}`, action: 'Керувати', icon: 'period' as const }
}

export function overlapsYear(record: { startDate: string; endDate: string }, year: string) {
  return !year || (record.startDate <= year + '-12-31' && record.endDate >= year + '-01-01')
}

export type LeaveGroup = 'annual_main' | 'oms_service_additional' | 'children_social_additional' | 'study_leave' | 'other'
export const leaveGroupOptions = [
  ...leaveOptions.filter(option => option.value !== 'veteran_special_leave' && option.value !== 'chernobyl_special_leave'),
  { value: 'other', label: 'Соціальні та інші' },
]
export const specialOptions = leaveOptions.filter(option => option.value === 'veteran_special_leave' || option.value === 'chernobyl_special_leave')
export function groupForType(type: LeaveType): LeaveGroup {
  return type === 'veteran_special_leave' || type === 'chernobyl_special_leave' ? 'other' : type
}
export function matchesLeaveGroup(type: LeaveType, group: string) { return !group || groupForType(type) === group }
export function selectedLeaveType(group: LeaveGroup, subtype: string): LeaveType | null {
  if (group !== 'other') return group
  return subtype === 'veteran_special_leave' || subtype === 'chernobyl_special_leave' ? subtype : null
}
