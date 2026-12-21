// Internal product policy. Change to 'standard' to restore sequential navigation.
let mode: 'form-entry' | 'standard' = 'form-entry'
export const keyboardPolicy = {
  get mode() { return mode },
  set mode(value: 'form-entry' | 'standard') {
    mode = value
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-keyboard-navigation', mode)
      document.querySelectorAll<HTMLElement>('[data-keyboard-enter-focus="true"]').forEach(element => element.removeAttribute('data-keyboard-enter-focus'))
    }
  }
}

export function extendedNavigationEnabled() {
  return keyboardPolicy.mode === 'standard'
}

export function blocksSequentialTab(event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>) {
  return !extendedNavigationEnabled() && event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey
}

// Only intercept sequential Tab in the renderer. Editing, IME, popup keys
// and native system dialogs retain their normal handling.
export function installKeyboardPolicy() {
  const handle = (event: KeyboardEvent) => { if (blocksSequentialTab(event)) event.preventDefault() }
  const syncMode = () => document.documentElement.setAttribute('data-keyboard-navigation', keyboardPolicy.mode)
  const clearEnterFocus = () => {
    document.querySelectorAll<HTMLElement>('[data-keyboard-enter-focus="true"]').forEach(element => element.removeAttribute('data-keyboard-enter-focus'))
  }
  syncMode()
  document.addEventListener('keydown', handle, true)
  // These listeners clear only the transient local Enter-focus marker.
  document.addEventListener('pointerdown', clearEnterFocus, true)
  document.addEventListener('focusin', clearEnterFocus, true)
  document.addEventListener('focusout', clearEnterFocus, true)
  document.defaultView?.addEventListener('blur', clearEnterFocus)
  return () => {
    document.removeEventListener('keydown', handle, true)
    document.removeEventListener('pointerdown', clearEnterFocus, true)
    document.removeEventListener('focusin', clearEnterFocus, true)
    document.removeEventListener('focusout', clearEnterFocus, true)
    document.defaultView?.removeEventListener('blur', clearEnterFocus)
  }
}
