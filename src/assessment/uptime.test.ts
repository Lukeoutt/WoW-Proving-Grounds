import { expect, test } from 'vitest'
import { uptime } from './uptime'

test('uses the union of locks without double-counting casts', () => {
  expect(uptime(10000, 3000, 4000)).toEqual({ castPercent: 30, occupiedPercent: 40, unlockedMs: 6000 })
  expect(uptime(0, 0, 0).castPercent).toBe(0)
  expect(() => uptime(2, 2, 1)).toThrow()
  expect(() => uptime(2, 0, 3)).toThrow()
})
