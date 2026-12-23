import { expect, test } from 'vitest'
import { firstReadyRow } from './trial'

test('skips active effects and unavailable actions and leaves unsupported decisions unreviewed', () => {
  const Buttons = Array.from({ length: 5 }, () => ({ ID: 0, Active: 0, Cooldown: 0, Ready: true }))
  const state = { At: 0, Casting: 0, Busy: 0, GCD: 0, CastLeft: 0, Health: 0, MaxHealth: 0, Mana: 0, MaxMana: 0, Accepted: false, Buttons }
  expect(firstReadyRow(state)).toBe(0)
  Buttons[0]!.Active = 1
  expect(firstReadyRow(state)).toBe(1)
  Buttons[1]!.Ready = false
  expect(firstReadyRow(state)).toBe(2)
  Buttons[2]!.Ready = false
  expect(firstReadyRow(state)).toBe(3)
  Buttons[3]!.Ready = false
  expect(firstReadyRow(state)).toBe(-1)
})
