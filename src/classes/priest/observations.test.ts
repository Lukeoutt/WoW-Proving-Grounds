import { expect, test } from 'vitest'
import { observedCastType } from './observations'

test('EV-0297 distinguishes channeling from instant application', () => {
  expect(observedCastType('1.60.1.71346', 'Mind Flay')).toBe('channel')
  expect(observedCastType('1.60.1.71346', 'Shadow Word: Pain')).toBe('instant')
})

test('does not extrapolate across builds or fill in unreviewed spells', () => {
  expect(observedCastType('', 'Mind Flay')).toBeUndefined()
  expect(observedCastType('1.60.1.71139', 'Shadow Word: Pain')).toBeUndefined()
  expect(observedCastType('1.60.1.71346', 'Mind Blast')).toBeUndefined()
})
