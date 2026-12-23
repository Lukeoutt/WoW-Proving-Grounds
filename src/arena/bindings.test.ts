import { afterEach, expect, test, vi } from 'vitest'
import { clearSecondary, defaults, findBinding, readPreferences, rebind, savePreferences, setBindingSlot, spellKey, standard, swapBindingSlots, swapKeys, swapSlots } from './bindings'

afterEach(() => vi.unstubAllGlobals())

test('swaps preserve physical key positions and every spell, including invalid and repeated drops', () => {
  for (const a of standard.order) {
    for (const b of standard.order) {
      const moved = swapSlots(standard, a, b)
      expect(moved.order[a]).toBe(b)
      expect(moved.order[b]).toBe(a)
      expect(moved.keys).toBe(standard.keys)
      expect(spellKey(moved, b)).toBe(String(a + 1))
      expect(swapSlots(moved, a, b)).toEqual(standard)
    }
  }
  for (const b of [5, .5, -1, NaN, Infinity]) expect(swapSlots(standard, 2, b)).toBe(standard)
  expect(standard.order).toEqual([0, 1, 2, 3, 4])
})

test('swapping occupied bindings works alongside reordered positions and preserves unique keys', () => {
  const ordered = swapSlots(standard, 0, 4)
  const rebound = swapKeys(ordered, 'slot1', 'slot2')
  expect(rebound.order).toBe(ordered.order)
  expect(spellKey(rebound, 4)).toBe('2')
  expect(spellKey(rebound, 1)).toBe('1')
  expect(spellKey(rebound, 0)).toBe('5')
  const swapped = swapKeys(rebound, 'slot2', 'attack')
  expect(swapped.keys.attack).toBe('Digit1')
  expect(spellKey(swapped, 1)).toBe('T')
  expect(spellKey(swapped, 4)).toBe('2')
  expect(new Set(Object.values(swapped.keys)).size).toBe(Object.keys(defaults).length)
  expect(rebind(swapped, 'slot1', 'KeyF')).toMatchObject({ order: ordered.order, keys: { slot1: 'KeyF' } })
})

test('custom key, layout and speed survive a browser reload, without saving character or practice data', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => store.get(k),
    setItem: (k: string, v: string) => store.set(k, v) } })
  expect(readPreferences()).toBe(standard)
  const prefs = swapSlots({ ...standard, keys: { ...defaults, slot2: 'KeyF' }, speed: 1.7 }, 2, 0)
  expect(savePreferences(prefs)).toBe(true)
  const restored = readPreferences()
  expect(restored).toEqual(prefs)
  expect(Object.keys(restored).sort()).toEqual(['keys', 'order', 'speed'])
  expect(store.size).toBe(1)
  expect(savePreferences(standard)).toBe(true)
  expect(readPreferences()).toEqual(standard)
})

test('unavailable, stale or invalid browser data cannot strand controls', () => {
  vi.stubGlobal('window', { get localStorage() { throw new Error('Storage unavailable') } })
  expect(readPreferences()).toBe(standard)
  expect(savePreferences(standard)).toBe(false)
  const broken = [
    'null', 'not JSON', '{}',
    ...[
      { order: [0, 0, 0, 0, 0] }, { order: [1, 2, 3, 4] }, { order: [0, 1, 2, 3, 5] },
      { order: [0, 1, 2, 3, 4, 5] }, { keys: {} }, { speed: 4 }, { speed: '2' },
      { keys: { ...defaults, slot2: 'Digit1' } }, { keys: { ...defaults, slot5: 'Escape' } },
    ].map(data => JSON.stringify({ ...standard, ...data })),
  ]
  for (const saved of broken) {
    vi.stubGlobal('window', { localStorage: { getItem: () => saved } })
    expect(readPreferences()).toBe(standard)
  }
})

test('secondary keys persist, clear, detect conflicts and swap with primary slots', () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => storage.get(k),
    setItem: (k: string, v: string) => storage.set(k, v) } })
  const alternate = { action: 'forward', column: 'secondary' } as const
  const shoot = { action: 'attack', column: 'keys' } as const
  const next = setBindingSlot(standard, alternate, 'ArrowUp')
  if (typeof next === 'string') throw new Error(next)
  expect(findBinding(next, 'ArrowUp')).toEqual(alternate)
  expect(setBindingSlot(next, shoot, 'ArrowUp')).toContain('already bound')
  const swapped = swapBindingSlots(next, alternate, shoot)
  expect(findBinding(swapped, 'ArrowUp')).toEqual(shoot)
  expect(savePreferences(swapped)).toBe(true)
  expect(readPreferences()).toEqual(swapped)
  expect(findBinding(clearSecondary(swapped, 'forward'), 'KeyT')).toBeUndefined()
  expect(findBinding(swapped, 'KeyW')).toEqual({ action: 'forward', column: 'keys' })
})
