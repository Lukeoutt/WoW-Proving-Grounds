import { expect, test } from 'vitest'
import { baseDamageAtLevel, meanBase, meanRankDamage, ranks, rankTraining } from './ranks'
import { practice } from './session'

const still = { yards: 10, moving: false }

test('the five supported level-60 base effects stay aligned with bridge slots', () => {
  expect(ranks.map(r => r.id)).toEqual([10894, 19280, 10947, 1309636, 18807])
  expect(ranks.map(r => r.rank)).toEqual([8, 6, 9, 4, 6])
  const amounts = ranks.map(meanBase)
  expect(amounts[2]).toBeCloseTo(490.2)
  expect([amounts[0], amounts[1], amounts[3], amounts[4]]).toEqual([127, 106, 458, 130])
})

test('the pinned level formula floors negative gain and stops scaling at the effect cap', () => {
  const blast = ranks[2]!, death = ranks[3]!
  expect([57, 58, 59, 60, 63, 64].map(level => baseDamageAtLevel(blast, level)))
    .toEqual([485, 485, 487.6000061035156, 490.20001220703125, 498, 498])
  expect([55, 56, 57, 60, 61, 62].map(level => baseDamageAtLevel(death, level)))
    .toEqual([448, 448, 450.5, 458, 460.5, 460.5])
})

// Expected values calculated from generated effect rows in WoWSims 262e1ca,
// with neutral modifiers and 250 already-resolved Shadow bonus damage.
// These are formula fixtures. No RNG or full-sim outcomes are used here.
const rawEffects = [
  177.00000074505806, 131.00000037252903, 597.4500097632408, 565.2499975562096, 171.7499989271164,
]

test('static Shadow power contributes the pinned amount per cast or tick', () => {
  expect(ranks.map(rank => meanRankDamage(rank, { level: 60, shadowPower: 250 }))).toEqual(rawEffects)
})

test('a deterministic sequence gives the same impacts across coarse and fine clock steps', () => {
  function replay(frameMs: number) {
    const p = rankTraining({ level: 60, shadowPower: 250 })
    const actions = new Map([[0, 0], [1500, 1], [3000, 2], [4500, 3], [6000, 4]])
    const times = new Set(actions.keys())
    for (let time = frameMs; time <= 25500; time += frameMs) times.add(time)
    times.add(25500)
    const events = []
    for (const time of [...times].sort((a, b) => a - b)) {
      p.tick(time, still)
      const slot = actions.get(time)
      if (slot !== undefined) expect(p.use(slot, still)).toBeNull()
      events.push(...p.collect())
    }
    return events.sort((a, b) => a.at - b.at || a.slot - b.slot)
  }
  const schedules = [[0, 3000, 6, 3000], [1, 4500, 8, 3000], [2, 4500, 1, 0],
    [3, 4500, 1, 0], [4, 7000, 3, 1000]] as const
  const expected = schedules.flatMap(([slot, first, count, interval]) =>
    Array.from({ length: count }, (_, i) => ({
      slot, at: first + i * interval, amount: rawEffects[slot],
    }))).sort((a, b) => a.at - b.at || a.slot - b.slot)
  expect(replay(50)).toEqual(expected)
  expect(replay(9600)).toEqual(expected)
})

test('level controls eligibility for the five known ranks without inventing lower ranks', () => {
  const p = rankTraining({ level: 57, shadowPower: 250 })
  for (const slot of [0, 1, 2, 4]) expect(p.use(slot, still)).toBe('Requires level ' + ranks[slot]!.level)
  expect(p.use(3, still)).toBeNull()
  expect(p.collect()).toEqual([{ slot: 3, at: 0, amount: 557.7499975562096 }])
  expect(p.read().stats).toEqual({ level: 57, shadowPower: 250 })
  expect(() => rankTraining({ level: 61 })).toThrow(RangeError)
  expect(() => rankTraining({ level: 58.5 })).toThrow(RangeError)
  expect(() => rankTraining({ shadowPower: Infinity })).toThrow(RangeError)
  expect(() => rankTraining({ shadowPower: -1 })).toThrow(RangeError)
})

test.each(ranks.map((r, i) => [i, r.yards] as const))('slot %i observes its inclusive %i yard range', (slot, yards) => {
  const p = rankTraining()
  expect(p.use(slot, { ...still, yards: yards + .01 })).toContain('Out of range')
  expect(p.use(slot, { ...still, yards })).toBeNull()
  expect(p.use(slot, still)).not.toBeNull()
})

test('Blast lands at completion and only then starts cooldown', () => {
  const p = rankTraining()
  expect(p.use(2, still)).toBeNull()
  p.tick(1499, still)
  expect(p.collect()).toEqual([])
  expect(p.use(3, still)).toBe('Already casting')
  p.tick(1500, still)
  expect(p.collect()[0]?.amount).toBeCloseTo(490.2)
  expect(p.read().timers[2]?.cooldown).toBe(8000)
  p.tick(9499, still)
  expect(p.use(2, still)).toBe('On cooldown')
  p.tick(9500, still)
  expect(p.use(2, still)).toBeNull()
})

test('instant, channel and periodic effects resolve independently across a long frame', () => {
  const p = rankTraining()
  p.use(0, still)
  p.tick(1499, still)
  expect(p.use(1, still)).toBe('Global cooldown')
  p.tick(1500, still)
  p.use(1, still)
  p.tick(3000, still)
  p.use(4, still)
  p.tick(25500, still)
  expect(p.read().total).toBe(127 * 6 + 106 * 8 + 130 * 3)
  expect(p.collect()).toHaveLength(17)
  expect(p.collect()).toEqual([])
  expect(p.read().timers.every(t => !t.active)).toBe(true)
})

test('reapplying Pain replaces the old tick schedule', () => {
  const p = rankTraining()
  p.use(0, still)
  p.tick(1500, still)
  p.use(0, still)
  p.tick(3000, still)
  expect(p.collect()).toEqual([])
  p.tick(4500, still)
  expect(p.collect()).toEqual([{ at: 4500, slot: 0, amount: 127 }])
})

test('movement interrupts a channel without crediting future ticks or clearing the GCD', () => {
  const p = rankTraining(), moving = { ...still, moving: true }
  expect(p.use(2, moving)).toBe('Stop moving to cast')
  p.use(4, still)
  expect(p.tick(1150, moving)).toBe(true)
  expect(p.use(0, moving)).toBe('Global cooldown')
  p.tick(3300, moving)
  expect(p.read().total).toBe(130)
  expect(p.use(0, moving)).toBeNull()
})

test.each([60, 120, 180] as const)('timed rotation stops at %i seconds without automatic spells', seconds => {
  const p = practice({ mode: 'rotation', seconds })
  p.tick(30000, still)
  expect(p.read().count).toBe(0)
  const limit = seconds * 1000
  p.use(limit - 3000, 4, still)
  expect(p.use(limit, 0, still).accepted).toBe(false)
  p.tick(limit + 1, still)
  expect(p.read()).toMatchObject({ left: 0, done: true, count: 1, local: { total: 390 } })
})
