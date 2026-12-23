import { expect, test } from 'vitest'
import { camera } from './view'
import { interval, radius, spawn } from './world'
import { actors, Mesh, scenery } from './mesh'
import { castHand, priest } from './priestModel'

test('the projected dummy stays selectable during camera orbits', () => {
  for (const yaw of [-.5, 0, .5]) {
    const cam = camera({ ...spawn(), yaw }, 1200, 650)
    const { x, y } = cam.project(1.5)
    expect(cam.picks(x,y)).toBe(true)
    expect(cam.picks(0,0)).toBe(false)
  }
})

test('triangle batches fit the preallocated buffers even during an impact', () => {
  const dynamic = new Mesh()
  actors(dynamic, { ...spawn(), selected:true, cooldown:1.2 })
  for (const mesh of [scenery(),dynamic]) {
    expect(mesh.length).toBeGreaterThan(0)
    expect(mesh.length).toBeLessThanOrEqual(mesh.data.length)
    expect(mesh.length % 18).toBe(0)
    expect(mesh.data.subarray(0,mesh.length).every(Number.isFinite)).toBe(true)
  }
})

test('a manually aimed camera can pick the dummy at close and long range', () => {
  for (const [width,height] of [[1280,720],[2560,1310],[390,844]] as const) {
    for (const yards of [1.5, 6, 20, 30, radius - .55]) {
      for (const zoom of [3.8, 6.65, 11]) {
        const w = { ...spawn(), x: 0, z: -yards, zoom, pitch: .48 }
        const cam = camera(w, width, height)
        const center = cam.project(1.5)
        expect(center.x).toBeCloseTo(width / 2)
        expect(center.y).toBeGreaterThan(0)
        expect(center.y).toBeLessThan(height)
        expect(cam.picks(center.x, center.y)).toBe(true)
      }
    }
  }
})

test('jump, auto-attack and all manual effects share one finite actor buffer', () => {
  const m = new Mesh()
  const w = { ...spawn(), y: 1.05, x: 0, z: -2, armed: true, selected: true, cooldown: interval - .14 }
  for (let slot=0; slot<5; slot++) {
    for (const elapsed of [0, .08, 1.07, 1.15, 1.4]) {
      actors(m,w,{ slot, elapsed, duration: 1 })
      expect(m.length).toBeLessThanOrEqual(m.data.length)
      expect(m.length % 18).toBe(0)
      expect(m.data.subarray(0,m.length).every(Number.isFinite)).toBe(true)
    }
  }
})

test('priest geometry holds its scale and the casting point follows the animated hand', () => {
  const mesh = new Mesh()
  const world = { ...spawn(), x: 0, z: 0, heading: Math.PI - .4 }
  priest(mesh, world, 0, 0, 0xffe0ff)
  const highest = Math.max(...mesh.data.slice(0, mesh.length).filter((_, i) => i % 6 === 1))
  expect(highest).toBeGreaterThan(2.25)
  expect(highest).toBeLessThan(2.6)
  const ground = castHand(world, 1)
  const air = castHand({ ...world, y: .9 }, 1)
  expect(air[1]).toBeGreaterThan(ground[1] + .75)
  expect(castHand(world, 0)[2]).toBeLessThan(ground[2])
})
