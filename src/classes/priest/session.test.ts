import { expect, test, vi } from 'vitest'
import { actions, referenceChoice } from './priority'
import { practice } from './session'
import { stationaryTrial } from '../../encounters/stationary'

test('preset display consumes measured damage deltas once and preserves the engine total', () => {
  const p = practice({ mode: 'continuous', seconds: 60 }, (at, slot) => {
    // Synthetic telemetry for adapter behavior only.
    const blast = at >= 1500 ? 605.25 : 0
    return { At: at, Accepted: slot === 2, CastLeft: slot === 2 ? 1500 : 0,
      Busy: 0, Casting: 0, GCD: 0, Mana: 1, MaxMana: 1, Health: 1, MaxHealth: 1,
      Buttons: [], Damage: blast, SpellDamage: [0, 0, blast, 0, 0],
    }
  })
  p.use(0, 2)
  expect(p.collect()).toEqual([])
  p.tick(1500)
  expect(p.collect()).toEqual([{ at: 1500, slot: 2, amount: 605.25 }])
  p.tick(1600)
  expect(p.collect()).toEqual([])
  expect(p.read().state?.Damage).toBe(605.25)
  expect(p.read().local).toBeUndefined()
})

test('free rehearsal makes no engine claims and never chooses an action', () => {
  const engine = vi.fn()
  const p = practice({ mode: 'free', seconds: 60 }, engine)
  p.tick(240000)
  expect(p.read()).toMatchObject({ left: null, done: false, count: 0, state: undefined })
  expect(p.use(240000, 4, { yards: 10, moving: false })).toEqual({ accepted: true, text: 'Mind Flay' })
  expect(engine).not.toHaveBeenCalled()
})

test.each(stationaryTrial.durationsSeconds)('manual prompt decisions and deadline at %is', seconds => {
  const p = practice({ mode: 'drill', seconds })
  const first = referenceChoice(p.read().prompt!)
  expect(p.use(100, 4).accepted).toBe(false)
  expect(p.use(200, actions.indexOf(first))).toMatchObject({ matched: true, text: expect.stringContaining('Matched') })
  expect(referenceChoice(p.read().prompt!)).not.toBe(first)
  expect(p.use(500, actions.indexOf(first))).toMatchObject({ matched: false, text: expect.stringContaining('Reference') })
  expect(p.read()).toMatchObject({ count: 2, matchedCount: 1 })
  expect(p.use(seconds * 1000, 0).accepted).toBe(false)
  expect(p.read().done).toBe(true)
  expect(p.results().decisions).toEqual({ matches: 1, attempts: 2, meanMs: 250 })
  expect(practice({ mode: 'drill', seconds }).read().count).toBe(0)
})

test('continuous mode requires its own engine and never starts a cast during a tick', () => {
  const config = { mode: 'continuous', seconds: 60 } as const
  expect(() => practice(config)).toThrow('bridge')
  // Synthetic adapter fixture for control flow only, no spell data.
  const engine = vi.fn((ms: number, slot?: number) => ({
    At: ms, Busy: 0, Casting: 0, GCD: 0, CastLeft: slot === 2 ? 42 : 0,
    Mana: 0, MaxMana: 0, Health: 0, MaxHealth: 0, Accepted: slot === 2,
    Buttons: actions.map((_, i) => ({ ID: i, Cooldown: 0, Ready: i === 2, Active: 0 })),
  }))
  const p = practice(config, engine)
  p.tick(50)
  expect(engine.mock.calls).toEqual([[0], [50]])
  expect(p.use(51, 2).accepted).toBe(true)
  expect(p.read().cast).toEqual({ slot: 2, duration: 42, ends: 93 })
  expect(p.use(51, 3).accepted).toBe(false)
  expect(p.use(60001, 2).accepted).toBe(false)
  expect(engine).toHaveBeenLastCalledWith(60000)
  expect(p.results()).toMatchObject({ accepted: 1, rejected: 1, reviewed: 1, matches: 1 })
})
