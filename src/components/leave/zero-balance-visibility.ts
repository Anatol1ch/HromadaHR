import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type ZeroBalanceRow = { periodStart: string; status: string; availableDays?: number | null }

export function hasConfirmedZeroBalance(period: ZeroBalanceRow) {
  return period.status === 'confirmed' && period.availableDays === 0
}

export function filterZeroBalanceRows<T>(rows: T[], hidden: boolean, isZero: (row: T) => boolean) {
  return hidden ? rows.filter(row => !isZero(row)) : rows
}

export function useZeroBalanceVisibility<T>(rows: T[], keyOf: (row: T) => string, isZero: (row: T) => boolean, suspended = false) {
  const [hidden, setHidden] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'hiding' | 'showing'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frame = useRef<number | null>(null)
  const hiddenRef = useRef(false)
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
    if (hiddenRef.current || phase === 'hiding') {
      hiddenRef.current = false
      setHidden(false)
      setPhase(reduceMotion ? 'idle' : 'showing')
      if (!reduceMotion) frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => { frame.current = null; setPhase('idle') })
      })
      return
    }
    if (!zeroKeys.size) return
    if (reduceMotion) {
      hiddenRef.current = true
      setHidden(true)
      setPhase('idle')
      return
    }
    setPhase('hiding')
    timer.current = setTimeout(() => {
      timer.current = null
      hiddenRef.current = true
      setHidden(true)
      setPhase('idle')
    }, 230)
  }, [phase, suspended, zeroKeys])

  const visibleRows = filterZeroBalanceRows(rows, hidden && !suspended, isZero)
  const rowClass = (key: string) => phase !== 'idle' && zeroKeys.has(key)
    ? phase === 'hiding' ? 'leave-zero-row is-hiding' : 'leave-zero-row is-showing'
    : undefined

  return { hidden: hidden && !suspended, disabled: suspended || zeroKeys.size === 0, toggle, visibleRows, rowClass,
    emptyByFilter: hidden && !suspended && visibleRows.length === 0 }
}
