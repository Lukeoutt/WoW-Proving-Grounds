import { expect, test } from 'vitest'
import { isTrialDuration, stationaryTrial, remainingMs } from './stationary'

test('all three trial lengths use the same stationary target and fixed loadout policy', () => {
  expect(stationaryTrial.target).toBe('stationary')
  expect(stationaryTrial.loadoutPolicy).toBe('fixed')
  expect(stationaryTrial.durationsSeconds).toEqual([60, 120, 180])
  for (const seconds of [60, 120, 180]) expect(isTrialDuration(seconds)).toBe(true)
})

test('rejects duration variance, coercion and invalid values', () => {
  for (const seconds of [0, 1, 60.1, 119, 175, 185, '60', NaN, Infinity, null]) {
    expect(isTrialDuration(seconds)).toBe(false)
  }
})

test.each(stationaryTrial.durationsSeconds)('closes at exactly %i seconds', seconds => {
  const start = 123
  const end = start + seconds * 1000
  expect(remainingMs(start, start, seconds)).toBe(seconds * 1000)
  expect(remainingMs(start, end - 1, seconds)).toBe(1)
  expect(remainingMs(start, end, seconds)).toBe(0)
  expect(remainingMs(start, end + 1, seconds)).toBe(0)
})
