import { useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleArrowUp, CircleCheck, RefreshCw } from 'lucide-react'
import type { UpdateStatus } from '../../shared/updates'
import { formatDateTime } from '../lib/dates'
import AsyncActionButton from './AsyncActionButton'

type Props = { status: UpdateStatus | null; pending?: boolean; onCheck: () => void }

// The same presentation is used by the local development preview.
export function UpdateCheckCard({ status, pending = false, onCheck }: Props) {
  const state = pending ? 'checking' : status?.state ?? 'idle'
  const summary = state === 'checking'
    ? { tone: 'neutral', title: 'Перевіряємо оновлення', detail: 'Перевіряємо наявність нової стабільної версії.', Icon: RefreshCw }
    : state === 'current'
      ? { tone: 'success', title: 'Встановлено актуальну версію', detail: 'За результатом перевірки новішої версії немає.', Icon: CircleCheck }
      : state === 'available' || state === 'downloading' || state === 'ready'
        ? { tone: 'info', title: 'Доступна нова версія', detail: status && 'targetVersion' in status ? `Версія ${status.targetVersion}.` : '', Icon: CircleArrowUp }
        : state === 'error'
          ? { tone: 'error', title: 'Не вдалося перевірити оновлення', detail: 'Спробуйте ще раз пізніше.', Icon: CircleAlert }
          : state === 'unavailable'
            ? { tone: 'neutral', title: 'Перевірка недоступна', detail: 'Перевірка доступна у встановленій версії HromadaHR.', Icon: RefreshCw }
            : { tone: 'neutral', title: 'Оновлення ще не перевірялися', detail: 'Перевірте наявність останньої стабільної версії.', Icon: RefreshCw }
  const { Icon } = summary
  return <section className="settings-group settings-update-check" aria-label="Перевірка оновлень" data-tone={summary.tone}>
    <div className="settings-update-summary" role="status" aria-live="polite" aria-atomic="true">
      <span className="settings-update-icon"><Icon size={20} aria-hidden="true"/></span>
      <div className="settings-row-copy"><strong>{summary.title}</strong><small>{summary.detail}</small></div>
    </div>
    <div className="settings-update-footer">
      <span className="settings-update-time">{status?.lastCheckedAt ? `Остання перевірка · ${formatDateTime(status.lastCheckedAt)}` : 'Перевірку ще не виконано'}</span>
      <AsyncActionButton className="secondary-button" tabIndex={-1} pending={state === 'checking'} disabled={state === 'unavailable'}
        label="Перевірити оновлення" pendingLabel="Перевіряємо…" icon={<RefreshCw aria-hidden="true"/>} onClick={onCheck}/>
    </div>
  </section>
}

export function LiveUpdateCheck() {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [pending, setPending] = useState(false)
  const revision = useRef(0)
  const busy = useRef(false)
  useEffect(() => {
    let active = true
    const current = revision.current
    void window.hromadaHR.updates.getStatus().then(result => {
      if (active && current === revision.current) {
        if (result.ok) setStatus(result.data)
        else setStatus({ state: 'error', currentVersion: '—', lastCheckedAt: null, code: 'CHECK_FAILED' })
      }
    }).catch(() => {
      if (active && current === revision.current) setStatus({ state: 'error', currentVersion: '—', lastCheckedAt: null, code: 'CHECK_FAILED' })
    })
    return () => { active = false; revision.current++ }
  }, [])
  useEffect(() => {
    if (status?.state !== 'checking' || pending) return
    let active = true, reading = false
    const timer = window.setInterval(() => {
      if (reading) return
      reading = true
      const current = revision.current
      void window.hromadaHR.updates.getStatus().then(result => {
        if (!active || current !== revision.current) return
        if (result.ok) setStatus(result.data)
        else setStatus(previous => ({ state: 'error', currentVersion: previous?.currentVersion ?? '—',
          lastCheckedAt: previous?.lastCheckedAt ?? null, code: 'CHECK_FAILED' }))
      }).catch(() => {
        if (active && current === revision.current) setStatus(previous => ({
          state: 'error', currentVersion: previous?.currentVersion ?? '—',
          lastCheckedAt: previous?.lastCheckedAt ?? null, code: 'CHECK_FAILED',
        }))
      }).finally(() => { reading = false })
    }, 500)
    return () => { active = false; clearInterval(timer) }
  }, [status?.state, pending])
  async function check() {
    if (busy.current) return
    busy.current = true; revision.current++; setPending(true)
    try {
      const result = await window.hromadaHR.updates.check()
      if (result.ok) setStatus(result.data)
      else throw new Error('Check failed')
    } catch {
      setStatus(previous => ({ state: 'error', currentVersion: previous?.currentVersion ?? '—',
        lastCheckedAt: previous?.lastCheckedAt ?? null, code: 'CHECK_FAILED' }))
    } finally { busy.current = false; setPending(false) }
  }
  return <UpdateCheckCard status={status} pending={pending} onCheck={() => void check()}/>
}
