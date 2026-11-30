import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, CheckCircle2, ChevronDown, CircleHelp, CircleMinus } from 'lucide-react'
import type { EmployeeLeaveRight, LeaveRightInput } from '../../../shared/leave'

const choices = [
  { value: '' as const, label: 'Право не перевірено', Icon: CircleHelp },
  { value: 'has_right' as const, label: 'Право підтверджено', Icon: CheckCircle2 },
  { value: 'no_right' as const, label: 'Права немає', Icon: CircleMinus },
]

export default function LeaveRightStatus({ status, label, interactive = false, disabled = false, onChange }: {
  status: EmployeeLeaveRight['status'] | '' | null
  label?: string
  interactive?: boolean
  disabled?: boolean
  onChange?: (status: LeaveRightInput['status']) => void
}) {
  const value = status ?? ''
  const selected = choices.find(choice => choice.value === value) ?? choices[0]
  const Icon = selected.Icon
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number }>()

  useEffect(() => {
    if (!open) return
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect()
      if (rect) setPosition({ top: Math.min(rect.bottom + 6, window.innerHeight - 150), left: Math.max(8, Math.min(rect.left, window.innerWidth - 240)) })
    }
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false)
    }
    place()
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    document.addEventListener('pointerdown', outside)
    requestAnimationFrame(() => (menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? menu.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]'))?.focus())
    return () => { window.removeEventListener('resize', place); document.removeEventListener('scroll', place, true); document.removeEventListener('pointerdown', outside) }
  }, [open])

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); setOpen(false)
      requestAnimationFrame(() => trigger.current?.focus())
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length
      items[next]?.focus()
    } else if (event.key === 'Tab') setOpen(false)
  }

  const className = `leave-right-status ${value === 'has_right' ? 'is-has_right' : value === 'no_right' ? 'is-no_right' : 'is-unknown'}`
  if (!interactive) return <span className={className}><Icon size={14} aria-hidden="true"/>{label ?? selected.label}</span>
  return <div className="leave-right-status-control">
    <button ref={trigger} type="button" className={`${className} leave-right-status-button`} aria-haspopup="menu" aria-expanded={open}
      disabled={disabled} onClick={() => setOpen(previous => !previous)}>
      <Icon size={14} aria-hidden="true"/>{label ?? selected.label}<ChevronDown size={13} aria-hidden="true"/>
    </button>
    {open && position && createPortal(<div ref={menu} role="menu" aria-label="Кадровий статус права" className="leave-right-status-menu"
      style={{ position: 'fixed', top: position.top, left: position.left }} onKeyDown={onMenuKeyDown}>
      {choices.map(choice => <button key={choice.value} type="button" role="menuitemradio" aria-checked={value === choice.value}
        className={value === choice.value ? 'is-selected' : ''} onClick={() => {
          onChange?.(choice.value || null)
          setOpen(false)
          requestAnimationFrame(() => trigger.current?.focus())
        }}>
        <choice.Icon size={16} aria-hidden="true"/><span>{choice.label}</span>{value === choice.value && <Check size={15} aria-hidden="true"/>}
      </button>)}
    </div>, document.body)}
  </div>
}
