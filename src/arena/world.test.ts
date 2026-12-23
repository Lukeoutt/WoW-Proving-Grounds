import { expect, test } from 'vitest'
import { advance, attack, distance, interval, mapPosition, orbit, radius, reach, select, shootRange, spawn } from './world'

test('turns and free look leave map landmarks fixed while walking moves terrain and pins distant targets', () => {
  const w = { ...spawn(), x: 0, z: -radius / 4 }
  const before = mapPosition(w)
  expect(before).toEqual({ centerX: 50, centerY: 25, targetX: 50, targetY: 25 })
  for (const steer of [false, true]) {
    for (let i = 0; i < 100; i++) {
      orbit(w, 40, 0, steer)
      expect(mapPosition(w)).toEqual(before)
    }
  }
  w.z = 0
  w.x = radius * .9
  expect(mapPosition(w)).toEqual({ centerX: -40, centerY: 50, targetX: 9, targetY: 50 })
  w.z = -radius / 2
  const { targetX, targetY } = mapPosition(w)
  expect(Math.hypot(targetX - 50, targetY - 50)).toBeCloseTo(41)
  expect((50 - targetX) / (50 - targetY)).toBeCloseTo(-w.x / w.z)
})

test('arming outside range waits for approach, repeats, stops on exit and clears on deselect', () => {
  const w = spawn()
  attack(w, true)
  expect(w.hits).toBe(0)
  for (let i = 0; i < 85; i++) advance(w, new Set(['KeyW']), .01, false, false)
  expect(w.hits).toBe(1)
  advance(w, new Set(), interval, false, false)
  expect(w.hits).toBe(2)
  for (let i = 0; i < 150; i++) advance(w, new Set(['KeyS']), .01, false, false)
  expect(w.hits).toBe(2)
  select(w, false)
  expect(w.armed).toBe(false)
})

test('selection alone never swings and toggling cannot bypass recovery', () => {
  const w = { ...spawn(), x: 0, z: -reach }
  select(w, true)
  advance(w, new Set(), interval, false, false)
  expect(w.hits).toBe(0)
  attack(w, true)
  attack(w, false)
  attack(w, true)
  expect(w.hits).toBe(1)
})

test('Shoot reaches 30 yards, waits outside range and stays distinct from melee', () => {
  const w = { ...spawn(), x: 0, z: -shootRange - .01 }
  attack(w, true, true)
  expect(w.hits).toBe(0)
  w.z = -shootRange
  advance(w, new Set(), interval, false, false)
  expect(w.hits).toBe(1)
  expect(w.lastHitWand).toBe(true)
  attack(w, true)
  advance(w, new Set(), interval, false, false)
  expect(w.hits).toBe(1)
  w.z = -reach
  advance(w, new Set(), interval, false, false)
  expect(w.hits).toBe(2)
  expect(w.lastHitWand).toBe(false)
})

test('diagonal movement is normalized and camera orbit is independent until steering', () => {
  const w = spawn()
  orbit(w, 100, 999, false)
  expect(w.heading).toBe(0)
  const { x, z } = w
  advance(w, new Set(['KeyW', 'KeyE']), .1, false, false)
  expect(Math.hypot(w.x - x, w.z - z)).toBeCloseTo(.55)
  orbit(w, 20, 0, true)
  expect(w.heading).toBe(w.yaw)
})

test('collision keeps player on platform and outside dummy', () => {
  const w = { ...spawn(), x: 0 }
  for (let i = 0; i < 200; i++) advance(w, new Set(), .02, true, true)
  expect(distance(w)).toBeCloseTo(1.5)
  for (let i = 0; i < 300; i++) advance(w, new Set(['KeyS']), .02, false, false)
  expect(distance(w)).toBeLessThan(radius)
})

test('backpedaling, right mouse strafing and jumping affect different axes', () => {
  const w = spawn()
  const { x, z } = w
  advance(w, new Set(['KeyS']), .05, false, false)
  expect(w.z).toBeLessThan(z)
  advance(w, new Set(['KeyD']), .05, true, false)
  expect(w.x).toBeGreaterThan(x)
  expect(w.heading).toBe(0)
  w.vertical = 6.8
  advance(w, new Set(), .05, false, false)
  expect(w.y).toBeGreaterThan(0)
  for (let i=0; i<30; i++) advance(w, new Set(), .05, false, false)
  expect(w.y).toBe(0)
})

test('free look holds while moving, resumes behind the player on release and steers on right hold', () => {
  const w = spawn(), keys = new Set(['KeyW'])
  orbit(w, 200, 0, false)
  const yaw = w.yaw
  advance(w, keys, .05, false, false, true)
  expect(w.yaw).toBe(yaw)
  expect(w.heading).toBe(0)
  advance(w, keys, .05, false, false)
  expect(w.yaw).toBeLessThan(yaw)
  expect(w.yaw).toBeGreaterThan(0)
  advance(w, keys, .05, true, false)
  expect(w.heading).toBe(w.yaw)
})
