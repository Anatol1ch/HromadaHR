import { z } from 'zod'
import { PERSONNEL_WARNING_HORIZON_DAYS } from '../../shared/personnel-control.js'
import { calendarDate,id } from '../personnel/schemas.js'
const identity={id:z.string().min(1).max(180),fingerprint:z.string().regex(/^[a-f0-9]{64}$/)}
const metric=z.strictObject({label:z.string().min(1).max(80),value:z.string().min(1).max(160),kind:z.enum(['confirmed','calculated','forecast','incomplete']),relatedDate:calendarDate.optional()})
export const stateInput=z.union([
 z.strictObject({...identity,state:z.enum(['active','reviewed'])}),
 z.strictObject({...identity,state:z.literal('snoozed'),days:z.union([z.literal(1),z.literal(7),z.literal(30)])}),
])
export const issue=z.strictObject({...identity,employeeId:id,employeeName:z.string(),direction:z.enum(['allowance','rank','service_leave']),category:z.enum(['upcoming','due','review_needed','data_incomplete']),
 title:z.string(),explanation:z.string(),date:calendarDate.nullable(),tab:z.enum(['general','leave','service','rank']),
 dates:z.array(z.strictObject({source:z.literal('projection'),date:calendarDate})),metrics:z.array(metric).optional(),state:z.enum(['active','reviewed','snoozed']),snoozedUntil:calendarDate.nullable(),
})
export const overview=z.strictObject({calculatedOn:calendarDate,horizonDays:z.literal(PERSONNEL_WARNING_HORIZON_DAYS),issues:z.array(issue),activeCount:z.number().int().nonnegative()})
