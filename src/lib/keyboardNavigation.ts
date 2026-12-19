/** DOM order is the form's reading order. Popups own their internal keyboard controls. */
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { extendedNavigationEnabled } from './keyboardPolicy'

const focusSelector = 'input, select, textarea, button, a[href], [tabindex]'
const fieldSelector = 'input, select, textarea, button[role="combobox"]'
const popupSelector = '[data-keyboard-popup]'

export function activeKeyboardScope(): HTMLElement {
  return [...document.querySelectorAll<HTMLElement>('.app-modal')].filter(isAvailable).at(-1)
    ?? document.body
}

export function isAvailable(element: HTMLElement): boolean {
  return !element.matches(':disabled, [aria-disabled="true"], [hidden], [aria-hidden="true"]')
    && !element.closest('[inert], [hidden], [aria-hidden="true"]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
}

export function focusableElements(scope: HTMLElement, excludePopups = false): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(focusSelector)].filter(element =>
    element.tabIndex >= 0 && isAvailable(element) && (!excludePopups || !element.closest(popupSelector) || element.closest(popupSelector) === scope))
}

export function primaryFields(scope: HTMLElement): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(fieldSelector)].filter(element =>
    element.tabIndex >= 0 && isAvailable(element) && !element.closest(popupSelector)
    && !element.matches('input[readonly], textarea[readonly], input[type="hidden"], input[type="submit"], input[type="button"], input[type="reset"], input[type="image"]'))
}

export function advanceField(from: HTMLElement) {
  const scope = activeKeyboardScope()
  const region = from.closest<HTMLFormElement>('form')
  if (!region || !scope.contains(from) || !isAvailable(from)) return null
  const fields = primaryFields(region)
  const index = fields.indexOf(from)
  if (index < 0) return null
  const submit = extendedNavigationEnabled() && region instanceof HTMLFormElement
    ? Array.from(region.elements).find((element): element is HTMLElement =>
      element instanceof HTMLElement && scope.contains(element) && isAvailable(element) &&
      element.matches('button[type="submit"], button:not([type]), input[type="submit"]'))
    : undefined
  const target = fields[index + 1] ?? submit ?? (extendedNavigationEnabled() ? null : from)
  if (!target || target === from) return null
  target.focus()
  return target
}

/** Enter advances only within an actual form; the rest of the application keeps native behavior. */
export function advanceFormFieldOnEnter(event: ReactKeyboardEvent<HTMLFormElement>) {
  const target = event.target
  if (event.defaultPrevented || event.key !== 'Enter' || event.ctrlKey || event.altKey || event.metaKey
    || event.shiftKey || event.nativeEvent.isComposing || !(target instanceof HTMLInputElement)
    || target.closest('form') !== event.currentTarget || target.closest(popupSelector)
    || !['text', 'search', 'email', 'tel', 'url', 'number', 'password', 'checkbox', 'radio'].includes(target.type)) return
  // Never let an input implicitly submit, including repeats or readonly fields.
  event.preventDefault()
  if (event.repeat || target.readOnly || target.disabled || target.getAttribute('aria-expanded') === 'true') return
  const next = advanceField(target)
  if (!extendedNavigationEnabled() && next && primaryFields(event.currentTarget).includes(next))
    next.setAttribute('data-keyboard-enter-focus', 'true')
}

/** Wait for conditional/disabled fields to reflect the newly selected value. */
export function advanceAfterSelection(from: HTMLElement | null) {
  if (!extendedNavigationEnabled() || !from?.closest('form')) return
  const scope = activeKeyboardScope()
  requestAnimationFrame(() => { if (activeKeyboardScope() === scope) advanceField(from) })
}

export function tabFromPopup(from: HTMLElement, backwards: boolean) {
  if (!extendedNavigationEnabled()) return false
  const scope = from.closest<HTMLElement>('.calendar-popover') ?? activeKeyboardScope()
  if (!scope.contains(from)) return false
  const fields = focusableElements(scope, true)
  const index = fields.indexOf(from)
  const next = fields[index + (backwards ? -1 : 1)]
  // A modal wraps; the main page leaves the browser's edge untouched.
  const target = next ?? (scope !== document.body ? backwards ? fields.at(-1) : fields[0] : undefined)
  target?.focus()
  return !!target
}

export function popupOwner(element: HTMLElement): HTMLElement {
  const owner = element.closest<HTMLElement>(popupSelector)?.dataset.keyboardPopup
  return owner ? document.getElementById(owner) ?? element : element
}

export function focusFirstInvalid(form: HTMLFormElement, fallbackSelector?: string) {
  if (!activeKeyboardScope().contains(form)) return
  const invalid = [...form.querySelectorAll<HTMLElement>(':invalid, [aria-invalid="true"]')]
    .map(element => element.closest('.app-select')?.querySelector<HTMLElement>('[role="combobox"]') ?? element)
    .find(element => element.matches(fieldSelector) && isAvailable(element))
  const target = invalid ?? (fallbackSelector ? form.querySelector<HTMLElement>(fallbackSelector) : null)
  if (target && isAvailable(target)) target.focus()
}
