import { Children, cloneElement, isValidElement, useEffect, useId, useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { activeKeyboardScope, focusableElements, isAvailable, primaryFields } from '../lib/keyboardNavigation'
import { X } from 'lucide-react'
import { cancelCloseConfirmation, confirmModalClose } from './closeConfirmation'

export { confirmModalClose } from './closeConfirmation'

type ModalProps = {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  dirty?: boolean
  size?: 'compact' | 'wide' | 'large'
  labelledBy?: string
  role?: 'dialog' | 'alertdialog'
  className?: string
  describedBy?: string
  headerIcon?: ReactNode
  busy?: boolean
  dismissible?: boolean
  returnFocus?: HTMLElement | null
  initialFocus?: 'first-field' | 'dialog'
}

let modalSequence = 0
const openModalStack: number[] = []
let initialBodyOverflow = ''

// Closing callbacks run immediately. Keep only an inert visual copy for the
// exit animation when React removes the dialog, including direct parent closes.
function preserveModalExit(dialog: HTMLElement) {
  const backdrop = dialog.parentElement
  if (!backdrop?.classList.contains('modal-backdrop') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const snapshot = backdrop.cloneNode(true) as HTMLElement
  const originals = [backdrop, ...backdrop.querySelectorAll<HTMLElement>('*')]
  const copies = [snapshot, ...snapshot.querySelectorAll<HTMLElement>('*')]
  const scroll = originals.flatMap((element, index) => element.scrollTop || element.scrollLeft
    ? [{ element: copies[index], top: element.scrollTop, left: element.scrollLeft }] : [])
  snapshot.classList.add('modal-exit-snapshot')
  snapshot.inert = true
  snapshot.setAttribute('aria-hidden', 'true')
  for (const element of snapshot.querySelectorAll('[id], [autofocus]')) {
    element.removeAttribute('id'); element.removeAttribute('autofocus')
  }
  queueMicrotask(() => {
    // StrictMode replays effects without removing the dialog.
    if (dialog.isConnected) return
    document.body.append(snapshot)
    for (const item of scroll) { item.element.scrollTop = item.top; item.element.scrollLeft = item.left }
    const remove = () => { snapshot.remove(); window.clearTimeout(timeout) }
    const timeout = window.setTimeout(remove, 300)
    snapshot.addEventListener('animationend', event => { if (event.target === snapshot) remove() })
  })
}

function retainModalFooterActions(node: ReactNode): ReactNode {
  return Children.map(node, child => {
    if (!isValidElement(child)) return child
    const props = child.props as { children?: ReactNode; tabIndex?: number; pending?: boolean; pendingLabel?: string; label?: string }
    const children = props.children == null ? props.children : retainModalFooterActions(props.children)
    const actionButton = child.type === 'button'
      || (typeof child.type === 'function' && 'pending' in props && 'pendingLabel' in props && 'label' in props)
    if (actionButton) return cloneElement(child as ReactElement<{ tabIndex?: number; children?: ReactNode }>, {
      tabIndex: 0,
      ...(children !== props.children ? { children } : {}),
    })
    return children !== props.children
      ? cloneElement(child as ReactElement<{ children?: ReactNode }>, { children })
      : child
  })
}

export default function Modal({ title, description, children, footer, onClose, dirty = false, size = 'compact', labelledBy, role = 'dialog', className = '', describedBy, headerIcon, busy = false, dismissible = true, returnFocus, initialFocus = 'first-field' }: ModalProps) {
  const id = useId()
  const titleId = labelledBy ?? `modal-title-${id}`
  const descriptionId = `modal-description-${id}`
  const dialogRef = useRef<HTMLElement>(null)
  const lastFieldRef = useRef<HTMLElement | null>(null)
  // Capture the opener before a child's autoFocus runs during the commit.
  const openerRef = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null)
  const returnFocusRef = useRef(returnFocus)
  const closeRef = useRef(onClose)
  const dirtyRef = useRef(dirty)
  const busyRef = useRef(busy)
  closeRef.current = onClose
  dirtyRef.current = dirty
  busyRef.current = busy

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    return () => { if (dialog) preserveModalExit(dialog) }
  }, [])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || activeKeyboardScope() !== dialog) return
    // Disabling a focused field can silently move focus to body in Chromium.
    if (busy && (!dialog.contains(document.activeElement) || (document.activeElement instanceof HTMLElement && !isAvailable(document.activeElement)))) dialog.focus()
    else if (!busy && document.activeElement === dialog && lastFieldRef.current
      && dialog.contains(lastFieldRef.current) && isAvailable(lastFieldRef.current)) lastFieldRef.current.focus()
  }, [busy])

  useEffect(() => {
    const layer = ++modalSequence
    if (!openModalStack.length) initialBodyOverflow = document.body.style.overflow
    openModalStack.push(layer)
    const dialog = dialogRef.current
    const previousFocus = openerRef.current
    const previousModal = (returnFocusRef.current ?? previousFocus)?.closest<HTMLElement>('.app-modal')
    const previousInert = previousModal?.inert ?? false
    if (previousModal && previousModal !== dialogRef.current) previousModal.inert = true
    document.body.style.overflow = 'hidden'
    const focusFirst = () => {
      if (!dialog || openModalStack.at(-1) !== layer) return
      const target = focusableElements(dialog).find(element => element.hasAttribute('data-modal-autofocus'))
        ?? primaryFields(dialog)[0] ?? focusableElements(dialog)[0] ?? dialog
      target.focus()
    }
    // Dialog focus keeps text fields untouched until the user chooses one.
    let timer: number | undefined
    if (initialFocus === 'dialog') dialog?.focus()
    else timer = window.setTimeout(focusFirst, 0)
    const requestClose = () => {
      if (!dismissible || busyRef.current) return
      confirmModalClose(dirtyRef.current, closeRef.current, dialogRef.current)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || openModalStack[openModalStack.length - 1] !== layer) return
      if (event.key === 'Escape') { event.preventDefault(); requestClose(); return }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = focusableElements(dialogRef.current)
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return }
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (document.activeElement === dialogRef.current || !dialogRef.current.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
      document.removeEventListener('keydown', onKeyDown)
      const index = openModalStack.indexOf(layer)
      if (index >= 0) openModalStack.splice(index, 1)
      document.body.style.overflow = openModalStack.length ? 'hidden' : initialBodyOverflow
      if (previousModal) previousModal.inert = previousInert
      if (dialog) cancelCloseConfirmation(dialog)
      const target = returnFocusRef.current ?? previousFocus
      if (target?.isConnected && !target.matches(':disabled') && !target.closest('[inert]') && target.getClientRects().length > 0) target.focus()
    }
  }, [dismissible, initialFocus])

  const requestClose = () => {
    if (!dismissible || busy) return
    confirmModalClose(dirty, onClose, dialogRef.current)
  }

  return createPortal(<div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { event.stopPropagation(); requestClose() } }}>
    <section ref={dialogRef} onFocusCapture={event => { if (event.target !== event.currentTarget) lastFieldRef.current = event.target as HTMLElement }} className={`app-modal app-modal-${size}${className ? ` ${className}` : ''}`} role={role} aria-modal="true" aria-busy={busy || undefined} aria-labelledby={titleId} aria-describedby={[description ? descriptionId : '', describedBy].filter(Boolean).join(' ') || undefined} tabIndex={-1}>
      <header className="app-modal-header"><div>{headerIcon && <span className="app-modal-header-icon">{headerIcon}</span>}<h2 id={titleId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</div>{dismissible && <button type="button" className="icon-button" aria-label="Закрити вікно" disabled={busy} onClick={requestClose} tabIndex={-1}><X size={19}/></button>}</header>
      <div className="app-modal-content">{children}</div>
      {footer && <footer className="app-modal-footer">{retainModalFooterActions(footer)}</footer>}
    </section>
  </div>, document.body)
}
