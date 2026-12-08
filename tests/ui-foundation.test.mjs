import test from 'node:test'
import assert from 'node:assert/strict'
import { dateInputError, daysInMonth, formatDate, formatDateInput, formatDateTime, isIsoCalendarDate, parseDateInput } from '../src/lib/dates.ts'
import { calendarDate, mondayIndex, monthGrid, shiftDays, shiftMonths } from '../src/lib/calendar.ts'
import { cancelCloseConfirmation, confirmModalClose, finishCloseConfirmation, getCloseConfirmation, subscribeCloseConfirmation } from '../src/components/closeConfirmation.ts'
import { employeeDetails } from '../dist-electron/electron/personnel/schemas.js'
import { employeeInput, emptyValues, syncedPositionStartedOn, validateEmployee, validDate } from '../src/employees/model.ts'

test('AID date boundary presents only DD.MM.YYYY and preserves ISO calendar dates', () => {
  for (const iso of ['0001-01-01', '1600-02-29', '2000-02-29', '2026-11-03', '9999-12-31']) {
    const display = formatDateInput(iso)
    assert.match(display, /^\d{2}\.\d{2}\.\d{4}$/)
    assert.equal(parseDateInput(display), iso)
    assert.equal(formatDate(iso), display)
    assert.equal(isIsoCalendarDate(iso), true)
  }
  assert.equal(parseDateInput(' 03.11.2026 '), '2026-11-03')
  assert.equal(formatDate(null), '–')
  assert.equal(formatDate(undefined), '–')
  assert.equal(formatDateInput(''), '')
  assert.equal(parseDateInput('2026-11-03'), null)
  assert.equal(formatDate('2026-11-03T23:59:00Z'), '03.11.2026')
})



test('required/min/max validation cannot silently accept a stale ISO behind an invalid draft', () => {
  assert.equal(dateInputError('', false), '')
  assert.notEqual(dateInputError('', true), '')
  assert.notEqual(dateInputError('31.02.2026'), '')
  assert.notEqual(dateInputError('01.01.2026', true, '2026-02-01', '2026-03-01'), '')
  assert.match(dateInputError('01.01.2026', true, '2026-02-01', '2026-03-01'), /01\.02\.2026.*01\.03\.2026/)
  for (const display of ['01.02.2026', '01.03.2026']) assert.equal(dateInputError(display, true, '2026-02-01', '2026-03-01'), '')
  assert.notEqual(dateInputError('01.02.2026', true, '2026-03-01', '2026-02-01'), '')
})







test('client validation and Main Zod agree on required fields, calendar dates and trimmed text limits', () => {
  const values={...emptyValues,lastName:'Тестовий',firstName:'Умовний',hireDate:'2026-01-01',departmentId:'11111111-1111-4111-8111-111111111111',positionId:'22222222-2222-4222-8222-222222222222'}
  for (const change of [{}, { middleName: ' ' }, { birthDate: '2000-02-29' },
    { lastName: 'Т'.repeat(200) },
    { lastName: ' ' }, { firstName: '' }, { lastName: 'Т'.repeat(201) }, { middleName: 'Т'.repeat(201) },
    { employeeType: 'other' },
    { birthDate: '1900-02-29' }, { birthDate: '2027-01-01' }, { hireDate: '2026-02-30' },
    { hireDate: '0000-01-01' }, { hireDate: '2026-1-01' }, { hireDate: '' }, { departmentId: '' }, { positionId: '' }]) {
    const input = { ...values, ...change }
    const clientValid = Object.keys(validateEmployee(input)).length === 0
    assert.equal(clientValid, employeeDetails.safeParse(employeeInput(input)).success, JSON.stringify(change))
  }
  for (const value of ['2024-02-29', '0001-01-01', '9999-12-31']) assert.equal(validDate(value), true)
  for (const value of ['2023-02-29', '2026-04-31', '2026-00-01', '0000-01-01', '10000-01-01', 'bad']) assert.equal(validDate(value), false)
})
