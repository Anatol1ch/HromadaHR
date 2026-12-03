import { z } from 'zod'
import { leaveTypes, periodLeaveTypes } from '../../shared/leave.js'
import { isCalendarDate } from './periods.js'
import { serviceProjection } from '../seniority-ranks/schemas.js'

export const id = z.string().uuid()
export const periodLeaveType = z.enum(periodLeaveTypes)
export const initialBalanceReview = z.strictObject({ employeeId:id, leaveType:periodLeaveType, asOfDate:z.literal('2027-01-01'), confirmedAt:z.iso.datetime() })
export const leaveType = z.enum(leaveTypes)
export const calendarDate = z.string().refine(isCalendarDate)
export const periodInput = z.strictObject({
  leaveType: periodLeaveType,
  periodStart: calendarDate,
  periodEnd: calendarDate,
  accountingBasis: z.enum(['initial_balance', 'confirmed_entitlement']),
  confirmedDays: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  referenceEntitlementDays: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
})
export const periodsInput = z.array(periodInput).min(1).max(200)
export const confirmedPeriod = periodInput.extend({ id, employeeId: id, status: z.literal('confirmed') })
export const proposedPeriod = z.strictObject({ leaveType: periodLeaveType, periodStart: calendarDate, periodEnd: calendarDate,
  accountingBasis: z.enum(['initial_balance', 'confirmed_entitlement']), status: z.literal('proposed'),
  suggestedDays: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() })
export const periodAttentionItem = z.strictObject({ employeeId:id,
  leaveType:periodLeaveType,periodStart:calendarDate.nullable(),periodEnd:calendarDate.nullable(),
  kind:z.enum(['needs_confirmation','review_data']),reviewReason:z.enum(['right','service_data','initial_balance','right_conflict','rules_change']).optional(),
  suggestedDays:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable() })
export const periodAttentionSummary = z.strictObject({ items:z.array(periodAttentionItem),
  employeesNeedingAttention:z.number().int().nonnegative(),periodsNeedingConfirmation:z.number().int().nonnegative(),dataReviews:z.number().int().nonnegative() })
export const allocation = z.strictObject({ periodId: id, days: z.number().int().positive().max(3652059) })
export const registration = z.strictObject({
  requestId: id, employeeId: id, leaveType, startDate: calendarDate, endDate: calendarDate,
  usedDays: z.number().int().positive().max(3652059),
  orderNumber: z.string().trim().min(1).max(100).nullable(),
  orderDate: calendarDate.nullable(),
  durationExplanation: z.string().trim().min(1).max(1000).nullable(),
  allocations: z.array(allocation).max(200),
  grantBasis: z.string().trim().min(1).max(1000).nullable().optional().default(null),
})
export const record = registration.omit({ requestId: true }).extend({
  grantBasis: z.string().min(1).max(1000).nullable(),
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), cancelledAt: z.iso.datetime().nullable(),
  cancelReason: z.string().min(1).max(1000).nullable(), allocationWarning: z.boolean(),
  id, status: z.enum(['active', 'cancelled']), createdAt: z.iso.datetime(),
})
export const balance = confirmedPeriod.extend({
  usedDays: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  availableDays: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
})
export const allocationProposal = z.strictObject({
  balances: z.array(balance), allocations: z.array(allocation), shortfall: z.number().int().nonnegative(),
})

export const revision = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
export const cancelReason = z.string().trim().min(1).max(1000)
export const leaveUpdate = registration.omit({ requestId: true, employeeId: true }).extend({ id, expectedRevision: revision })

export const rightInput = z.strictObject({ leaveType, status: z.enum(['has_right','no_right']).nullable(), durationDays: z.union([z.literal(10),z.literal(17)]).nullable().optional() })
export const rightsInput = z.array(rightInput).min(1).max(6)
export const employeeRight = z.strictObject({ employeeId: id, leaveType, status: z.enum(['has_right','no_right']), checkedAt: z.iso.datetime(), durationDays: z.union([z.literal(10),z.literal(17)]).nullable().optional() })

export const omsServiceProjection=z.strictObject({
 status:z.enum(['calculated','missing_service_data','not_applicable','requires_review']),
 calculation:serviceProjection.shape.calculation,
 recommendedDays:z.number().int().min(0).max(15).nullable(),nextThreshold:z.strictObject({years:z.number().int().min(10).max(15),days:z.number().int().min(5).max(15)}).nullable(),
 reviewOn:calendarDate.nullable(),reviewAccuracy:z.literal('estimate').nullable(),automaticAcquiredOn:calendarDate.nullable(),acquiredOn:calendarDate.nullable(),rightStatus:z.enum(['unknown','has_right','no_right']),
 rightDecision:z.strictObject({status:z.enum(['has_right','no_right','requires_review','not_applicable']),source:z.enum(['calculated','manual','requires_review','not_applicable']),reason:z.enum(['service_data','estimate','law_change','manual_conflict']).nullable()}),
 currentPeriods:z.array(confirmedPeriod.extend({comparison:z.enum(['matches','different','not_comparable'])})),historicalBalancePresent:z.boolean(),
})
