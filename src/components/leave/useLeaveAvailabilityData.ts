import { useEffect, useState } from 'react'
import { periodLeaveTypes, type LeaveRecord, type PeriodBalance } from '../../../shared/leave'
import type { LeaveWorkspaceData } from './workspace-data'

/** One employee snapshot per form revision. Date-dependent proposals are separate. */
export function useLeaveAvailabilityData(employeeId: string, throughDate: string, revision: number,
  records: LeaveRecord[], seed?: LeaveWorkspaceData, seedThroughDate?: string, savedBalances?: PeriodBalance[]) {
  const [base, setBase] = useState<{ key: string; data?: Omit<LeaveWorkspaceData, 'records' | 'proposals'>; error?: string }>()
  const [periods, setPeriods] = useState<{ key: string; data?: LeaveWorkspaceData['proposals']; error?: string }>()
  const key = JSON.stringify([employeeId, revision])
  const periodKey = JSON.stringify([employeeId, throughDate, revision])
  const initial = revision === 0 && seed?.employeeId === employeeId ? seed : undefined
  useEffect(() => {
    if (!employeeId || initial) return
    let active = true
    const api = window.hromadaHR.leave
    void Promise.all([api.listRights(employeeId), revision === 0 && savedBalances
      ? Promise.resolve({ ok: true as const, data: savedBalances }) : api.getBalances(employeeId),
      api.getOmsServiceLeaveProjection(employeeId), api.listInitialBalanceReviews(employeeId)])
      .then(([rights, balances, oms, reviews]) => {
        if (!active) return
        if (!rights.ok || !balances.ok || !oms.ok || !reviews.ok) {
          setBase({ key, error: 'Не вдалося завантажити права та залишки.' }); return
        }
        setBase({ key, data: { employeeId, rights: rights.data, balances: balances.data,
          omsServiceProjection: oms.data, initialBalanceReviews: reviews.data, serviceLeaveStart: null } })
      }).catch(() => { if (active) setBase({ key, error: 'Не вдалося завантажити права та залишки.' }) })
    return () => { active = false }
  }, [employeeId, key, initial, revision, savedBalances])
  const seedPeriods = initial && throughDate === seedThroughDate ? initial.proposals : undefined
  useEffect(() => {
    if (!employeeId || seedPeriods) return
    let active = true
    void Promise.all(periodLeaveTypes.map(type => window.hromadaHR.leave.proposePeriods(employeeId, throughDate, type)))
      .then(results => {
        if (!active) return
        if (results.some(result => !result.ok)) { setPeriods({ key: periodKey, error: 'Не вдалося перевірити облікові періоди.' }); return }
        setPeriods({ key: periodKey, data: results.flatMap(result => result.ok ? result.data : []) })
      }).catch(() => { if (active) setPeriods({ key: periodKey, error: 'Не вдалося перевірити облікові періоди.' }) })
    return () => { active = false }
  }, [employeeId, throughDate, periodKey, seedPeriods])
  const current = initial ? { data: initial } : base?.key === key ? base : undefined
  const currentPeriods = seedPeriods ? { data: seedPeriods } : periods?.key === periodKey ? periods : undefined
  const error = (current && 'error' in current ? current.error : undefined) ||
    (currentPeriods && 'error' in currentPeriods ? currentPeriods.error : undefined)
  return { status: !employeeId ? 'idle' as const : error ? 'error' as const : current?.data && currentPeriods?.data ? 'success' as const : 'loading' as const,
    error, data: current?.data && currentPeriods?.data ? { ...current.data, records, proposals: currentPeriods.data } : undefined }
}
