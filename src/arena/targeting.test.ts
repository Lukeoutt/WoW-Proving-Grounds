import { expect, test } from 'vitest'
import { dummy, nextEnemy, type Enemy } from './targeting'
import { spawn } from './world'

const foe = (id: string, x: number, z: number): Enemy => ({ ...dummy, id, x, z })
const player = { ...spawn(), x: 0, z: 0, heading: Math.PI }

test('forward and reverse selection cycle visible enemies by aim, then range, independently of roster order', () => {
  const crowd = [
    foe('right', 3, 9), foe('far', 0, 14), foe('left', -2, 9),
    foe('rear', 0, -1.5), foe('near', 0, 5), foe('offscreen', 25, 6),
  ]
  for (const targets of [crowd, [...crowd].reverse()]) {
    const pick = (id?: string, reverse?: boolean) => nextEnemy(player, 1280, 720, targets, id, reverse)?.id
    expect(pick()).toBe('near')
    expect(pick('near')).toBe('far')
    expect(pick('far')).toBe('left')
    expect(pick('left')).toBe('right')
    expect(pick('right')).toBe('near')
    expect(pick('near', true)).toBe('right')
    expect(pick('right', true)).toBe('left')
    expect(pick('offscreen')).toBe('near')
    expect(pick('despawned')).toBe('near')
  }
})

test('free look controls selection independently of character heading and never edits the camera', () => {
  const enemies = [foe('north', 0, 7), foe('east', 6, 0), foe('south', 0, -7)]
  for (const [yaw, expected] of [[0, 'north'], [Math.PI / 2, 'east'], [Math.PI, 'south']] as const) {
    const w = { ...player, yaw }
    const before = { ...w }
    expect(nextEnemy(w, 1280, 720, enemies)?.id).toBe(expected)
    expect(w).toEqual(before)
  }
})

test('the viewport and pitch determine eligibility, with no invented yard cutoff', () => {
  const edge = foe('side', 8, 4)
  expect(nextEnemy(player, 1280, 720, [edge])).toBe(edge)
  expect(nextEnemy(player, 360, 780, [edge])).toBeUndefined()
  expect(nextEnemy(player, 1280, 720, [])).toBeUndefined()
  expect(nextEnemy(player, 0, 0, [edge])).toBeUndefined()
  const distant = foe('far', 0, 33)
  expect(nextEnemy(player, 1280, 720, [distant])).toBe(distant)
  expect(nextEnemy({ ...player, pitch: 1.2 }, 1280, 720, [distant])).toBeUndefined()
  expect(nextEnemy(player, 1280, 720, [foe('behind', 0, -1.5)])).toBeUndefined()
})
