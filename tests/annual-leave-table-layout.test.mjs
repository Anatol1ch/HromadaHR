import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const stylesheet = readFileSync(fileURLToPath(new URL('../src/styles/employee-profile.css', import.meta.url)), 'utf8')

function rules(source, start = 0, end = source.length) {
  const result = []
  let index = start
  while (index < end) {
    while (index < end && /\s/.test(source[index])) index++
    if (source.startsWith('/*', index)) {
      const commentEnd = source.indexOf('*/', index + 2)
      index = commentEnd < 0 ? end : commentEnd + 2
      continue
    }
    const open = source.indexOf('{', index)
    if (open < 0 || open >= end) break
    const selector = source.slice(index, open).trim()
    let depth = 1
    let close = open + 1
    while (close < end && depth) {
      if (source.startsWith('/*', close)) {
        const commentEnd = source.indexOf('*/', close + 2)
        close = commentEnd < 0 ? end : commentEnd + 2
        continue
      }
      if (source[close] === '{') depth++
      else if (source[close] === '}') depth--
      close++
    }
    const bodyEnd = close - 1
    if (selector.startsWith('@')) result.push(...rules(source, open + 1, bodyEnd))
    else result.push({ selector, body: source.slice(open + 1, bodyEnd) })
    index = close
  }
  return result
}

function targetsAnnualTableCell(selector) {
  return selector.split(',').some(part => {
    const match = part.match(/\.leave-annual-period-(?:context|days|action)\b/g)
    if (!match) return false
    const last = match.at(-1)
    const end = part.lastIndexOf(last) + last.length
    return /^[.#:[\]]/.test(part.slice(end)) || !part.slice(end).trim()
  })
}

test('annual scenario table cells keep native table display', () => {
  const invalidRules = rules(stylesheet).filter(rule => targetsAnnualTableCell(rule.selector)
    && /(?:^|;)\s*display\s*:\s*(?:grid|flex)\b/i.test(rule.body))

  assert.deepEqual(invalidRules.map(rule => rule.selector), [])
})
