import test from 'node:test'
import assert from 'node:assert/strict'
import { createCloseGuards } from '../src/employees/closeGuards.ts'
import { confirmModalClose, getCloseConfirmation, finishCloseConfirmation, cancelCloseConfirmation } from '../src/components/closeConfirmation.ts'
import { blocksSequentialTab, extendedNavigationEnabled, installKeyboardPolicy, keyboardPolicy } from '../src/lib/keyboardPolicy.ts'

function ownerLayer(state, owner) {
  return { dirty: () => state.dirty, busy: () => state.busy, confirm: (dirty, proceed) => confirmModalClose(dirty, proceed, owner) }
}
function discard() { const request = getCloseConfirmation(); assert.ok(request); finishCloseConfirmation(request, true) }

test('form-entry keyboard policy and explicit modal owners preserve safe closure', () => {
  const key = (key, modifiers = {}) => ({ key, altKey: false, ctrlKey: false, metaKey: false, ...modifiers })
  assert.equal(extendedNavigationEnabled(), false)
  assert.equal(blocksSequentialTab(key('Tab')), true)
  assert.equal(blocksSequentialTab(key('Tab', { shiftKey: true })), true)
  for (const input of [key('a', { ctrlKey: true }), key('c', { ctrlKey: true }), key('ArrowLeft'), key('Enter'), key('Escape'), key('Tab', { ctrlKey: true })])
    assert.equal(blocksSequentialTab(input), false)
  const mode = keyboardPolicy.mode
  try {
    keyboardPolicy.mode = 'standard'
    assert.equal(extendedNavigationEnabled(), true)
    assert.equal(blocksSequentialTab(key('Tab')), false)
  } finally { keyboardPolicy.mode = mode }
  const previousDocument = globalThis.document
  const listeners = new Map(), removed = []
  const marker = { removeAttribute: name => assert.equal(name, 'data-keyboard-enter-focus') }
  const rootAttributes = new Map()
  try {
    globalThis.document = {
      documentElement: { setAttribute: (name, value) => rootAttributes.set(name, value) },
      querySelectorAll: selector => { assert.equal(selector, '[data-keyboard-enter-focus="true"]'); return [marker] },
      addEventListener: (type, callback, capture) => { assert.equal(capture, true); listeners.set(type, callback) },
      removeEventListener: (type, callback, capture) => { assert.equal(capture, true); assert.equal(callback, listeners.get(type)); removed.push(type) }
    }
    const uninstall = installKeyboardPolicy()
    assert.equal(rootAttributes.get('data-keyboard-navigation'), 'form-entry')
    let prevented = 0
    listeners.get('keydown')({ ...key('Tab'), preventDefault: () => prevented++ })
    listeners.get('keydown')({ ...key('z', { ctrlKey: true }), preventDefault: () => prevented++ })
    assert.equal(prevented, 1)
    let cleared = 0
    marker.removeAttribute = () => cleared++
    listeners.get('pointerdown')()
    listeners.get('focusin')()
    listeners.get('focusout')()
    assert.equal(cleared, 3)
    keyboardPolicy.mode = 'standard'
    assert.equal(rootAttributes.get('data-keyboard-navigation'), 'standard')
    keyboardPolicy.mode = mode
    uninstall(); assert.deepEqual(removed.sort(), ['focusin', 'focusout', 'keydown', 'pointerdown'])
  } finally { if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument }
  const guards = createCloseGuards()
  const parent = ownerLayer({ dirty: true, busy: false }, { isConnected: true })
  const childOwner = { isConnected: true }
  const child = ownerLayer({ dirty: true, busy: false }, childOwner)
  guards.register(parent)
  const unregister = guards.register(child)
  let closed = 0
  guards.request(parent, () => { throw new Error('Parent cannot close behind child') })
  assert.equal(getCloseConfirmation(), null)
  guards.request(child, () => closed++)
  assert.equal(getCloseConfirmation().owner, childOwner)
  const request = getCloseConfirmation()
  guards.request(child, () => closed++)
  assert.equal(getCloseConfirmation(), request)
  finishCloseConfirmation(request, false)
  assert.equal(closed, 0)
  guards.request(child, () => closed++)
  discard()
  assert.equal(closed, 1)
  unregister()
  guards.request(parent, () => closed++)
  discard()
  assert.equal(closed, 2)
})



test('busy operations block closure and unload; a changed or disconnected stack invalidates pending navigation', () => {
  const guards = createCloseGuards()
  const state = { dirty: true, busy: true }, owner = { isConnected: true }
  const parent = ownerLayer(state, owner)
  guards.register(parent)
  let left = false
  guards.requestAll(() => { left = true })
  guards.request(parent, () => { left = true })
  assert.equal(getCloseConfirmation(), null)
  assert.equal(guards.shouldBlockUnload(), true)
  state.busy = false
  guards.requestAll(() => { left = true })
  const removeChild = guards.register(ownerLayer({ dirty: false, busy: false }, { isConnected: true }))
  discard()
  assert.equal(left, false)
  removeChild()
  guards.requestAll(() => { left = true })
  state.busy = true
  discard()
  assert.equal(left, false)
  state.busy = false
  guards.requestAll(() => { left = true })
  cancelCloseConfirmation(owner)
  assert.equal(getCloseConfirmation(), null)
  assert.equal(left, false)
  guards.requestAll(() => { left = true })
  owner.isConnected = false
  discard()
  assert.equal(left, false)
  state.dirty = false
  assert.equal(guards.shouldBlockUnload(), false)
})
