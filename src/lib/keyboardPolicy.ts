// Internal product policy. Change to 'standard' to restore sequential navigation.
export const keyboardPolicy: { readonly mode: 'form-entry' | 'standard' } = { mode: 'form-entry' }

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
  document.addEventListener('keydown', handle, true)
  return () => document.removeEventListener('keydown', handle, true)
}
