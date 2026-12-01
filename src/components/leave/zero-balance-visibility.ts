import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type ZeroBalanceRow = { periodStart: string; status: string; availableDays?: number | null }

export function hasConfirmedZeroBalance(period: ZeroBalanceRow) {
  return period.status === 'confirmed' && period.availableDays === 0
}

export function filterZeroBalanceRows<T>(rows: T[], hidden: boolean, isZero: (row: T) => boolean) {
  return hidden ? rows.filter(row => !isZero(row)) : rows
}

export function useZeroBalanceVisibility<T>(rows: T[], keyOf: (row: T) => string, isZero: (row: T) => boolean, suspended = false) {
  const [hidden, setHidden] = useState(true)
  const [phase, setPhase] = useState<'idle' | 'hiding' | 'preparing-show' | 'showing'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frame = useRef<number | null>(null)
  const hiddenRef = useRef(true)
  const zeroKeys = useMemo(() => new Set(rows.filter(isZero).map(keyOf)), [isZero, keyOf, rows])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    if (frame.current !== null) cancelAnimationFrame(frame.current)
  }, [])

  const toggle = useCallback(() => {
    if (suspended) return
    if (timer.current) clearTimeout(timer.current)
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const nextHidden = !hiddenRef.current
    if (nextHidden && !zeroKeys.size) return
    hiddenRef.current = nextHidden
    if (reduceMotion) {
      setHidden(nextHidden)
      setPhase('idle')
      return
    }
    if (!nextHidden) {
      setHidden(false)
      // Insert rows in a collapsed state for a paint before starting their expansion.
      setPhase('preparing-show')
      frame.current = requestAnimationFrame(() => {
        frame.current = null
        setPhase('showing')
      })
      timer.current = setTimeout(() => { timer.current = null; setPhase('idle') }, 240)
      return
    }
    setPhase('hiding')
    timer.current = setTimeout(() => {
      timer.current = null
      setHidden(nextHidden)
      setPhase('idle')
    }, 230)
  }, [suspended, zeroKeys])

  const visibleRows = filterZeroBalanceRows(rows, hidden && !suspended, isZero)
  const rowClass = (key: string) => phase !== 'idle' && zeroKeys.has(key)
    ? phase === 'hiding' ? 'leave-zero-row is-hiding' : phase === 'preparing-show' ? 'leave-zero-row is-preparing-show' : 'leave-zero-row is-showing'
    : undefined

  return { hidden: hidden && !suspended, targetHidden: hiddenRef.current && !suspended,
    disabled: suspended || zeroKeys.size === 0, toggle, visibleRows, rowClass,
    emptyByFilter: hidden && !suspended && visibleRows.length === 0 }
}
