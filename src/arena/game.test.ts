import { afterEach, expect, test, vi } from 'vitest'
import { connect, type Hud } from './game'
import { standard, swapSlots } from './bindings'
import type { World } from './world'

// Exercise the actual frame loop, inputs, camera projection and HUD adapter
// with a controlled clock and the GPU draw boundary replaced.
const draw = vi.hoisted(() => vi.fn())
const release = vi.hoisted(() => vi.fn())
vi.mock('./view', async importOriginal => {
  const view = await importOriginal<typeof import('./view')>()
  return {
    ...view,
    renderer: () => ({
      draw(w: World, width: number, height: number) {
        draw()
        return view.camera(w, width, height)
      },
      dispose: release,
    }),
  }
})
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function setup() {
  const page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('HTMLButtonElement', class {})
  vi.stubGlobal('devicePixelRatio', 2)
  let pending: FrameRequestCallback
  let now = performance.now()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { pending = callback; return 1 })
  const stop = vi.fn()
  vi.stubGlobal('cancelAnimationFrame', stop)
  vi.stubGlobal('ResizeObserver', class {
    resize: () => void
    constructor(resize: () => void) { this.resize = resize }
    observe() { this.resize() }
    disconnect() {}
  })

  const map = vi.fn(), swing = vi.fn()
  const canvas = Object.assign(new EventTarget(), {
    parentElement: { querySelector: (name: string) => ({ style: { setProperty: name === '.map-window' ? map : swing } }) },
    clientWidth: 1920, clientHeight: 1080, getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setAttribute() {}, removeAttribute() {}, setPointerCapture() {}, hasPointerCapture() { return false },
    focus() {}, style: { removeProperty() {} },
  }) as unknown as HTMLCanvasElement
  const label = Object.assign(new EventTarget(), { style: {} }) as unknown as HTMLButtonElement
  const feedback = { style: {} } as HTMLElement
  const spell = vi.fn(), footstep = vi.fn(), wand = vi.fn()
  const frames: Hud[] = []
  const game = connect(canvas, label, feedback, state => frames.push(state), {
    spell, menu: vi.fn(), bag: vi.fn(), cancelCast: () => false,
    step: footstep, hit: wand,
  })!
  function step(count = 1) {
    for (let i = 0; i < count; i++) pending(now += 1000 / 60)
  }
  const key = (code: string, type = 'keydown') => page.dispatchEvent(Object.assign(new Event(type), { code }))
  const point = (event: string, buttons: number, clientX: number) =>
    canvas.dispatchEvent(Object.assign(new Event(event), {
      pointerId: 2, isPrimary: true, buttons, clientX, clientY: 180, button: buttons === 2 ? 2 : 0,
    }))
  step()
  return { game, key, point, step, spell, frames, label, feedback, map, swing, stop, canvas, footstep, wand }
}

test('stationary casting draws actors without rewriting map or swing styles and stops rendering when idle', () => {
  const { game, step, map, swing, stop, canvas } = setup()
  expect(canvas.width * canvas.height).toBeLessThan(1902000)
  step(60)
  expect(draw).toHaveBeenCalledOnce()
  expect(map).toHaveBeenCalledTimes(7)
  expect(swing).toHaveBeenCalledOnce()
  game.play(2, 1500)
  step(90)
  expect(draw).toHaveBeenCalledTimes(91)
  step(60)
  const count = draw.mock.calls.length
  step(60)
  expect(draw).toHaveBeenCalledTimes(count)
  expect(map).toHaveBeenCalledTimes(7)
  expect(swing).toHaveBeenCalledOnce()
  game.dispose()
  expect(release).toHaveBeenCalledOnce()
  expect(stop).toHaveBeenCalledOnce()
})

test('orbit changes only camera cone, steering also turns the arrow, and neither moves map landmarks', () => {
  const { game, step, map, point } = setup()
  map.mockClear()
  for (const button of [1, 2]) {
    point('pointerdown', button, 110)
    point('pointermove', button, 310)
    point('pointerup', 0, 310)
    step()
    expect(map.mock.calls).toEqual(button === 1 ? [['--look', '1rad']] : [['--facing', '2rad'], ['--look', '2rad']])
    map.mockClear()
  }
  game.dispose()
})

test('minimap zoom projects the arena around the player without altering camera or combat', () => {
  const { game, step, map, key } = setup()
  const position = game.position()
  map.mockClear()
  game.mapZoom(1.5)
  step()
  expect(map).toHaveBeenCalledWith('--map-floor-size', '300%')
  expect(parseFloat(map.mock.calls.find(([name]) => name === '--map-y')?.[1])).toBeCloseTo(23.53, 2)
  expect(map.mock.calls.map(([name]) => name)).not.toContain('--look')
  expect(game.position()).toEqual(position)
  map.mockClear()
  key('KeyW')
  step(12)
  key('KeyW', 'keyup')
  expect(map).toHaveBeenCalledWith('--map-y', expect.any(String))
  expect(map.mock.calls.map(([name]) => name)).not.toContain('--map-floor-size')
  game.dispose()
})

test('Tab skips an offscreen dummy, preserves the view and lets the player steer back to acquire it', () => {
  const { game, step, key, point, map, frames, label } = setup()
  point('pointerdown', 2, 110)
  point('pointermove', 2, 740)
  point('pointerup', 0, 740)
  step()
  expect(label.hidden).toBe(true)
  map.mockClear()
  key('Tab')
  step(10)
  expect(frames.at(-1)).toMatchObject({ selected: false, visible: false, armed: false })
  expect(map).not.toHaveBeenCalled()
  key('KeyA')
  step(6)
  key('KeyA', 'keyup')
  step()
  expect(map).toHaveBeenCalledWith('--facing', expect.any(String))
  expect(map).toHaveBeenCalledWith('--look', expect.any(String))
  expect(game.selected()).toBe(false)
  point('pointerdown', 2, 740)
  point('pointermove', 2, 110)
  point('pointerup', 0, 110)
  key('Tab')
  step()
  expect(game.selected()).toBe(true)
  game.dispose()
})

test('targeting, remaps, movement, ranged Shoot, pause and reset work against the simulated frame clock', () => {
  const { game, key, step, frames, spell, feedback, label, footstep, wand } = setup()
  key('Tab')
  step()
  expect(label.hidden).toBe(false)
  expect(frames.at(-1)).toMatchObject({ selected: true, armed: false, close: false })
  game.configure(swapSlots(standard, 0, 4))
  key('Digit1')
  expect(spell).toHaveBeenCalledWith(4)
  key('KeyT')
  step()
  expect(feedback.hidden).toBe(false)
  expect(frames.at(-1)).toMatchObject({ selected: true, armed: true, wand: true, close: false, hits: 1 })
  expect(wand).toHaveBeenCalledOnce()
  expect(footstep).not.toHaveBeenCalled()
  key('KeyW')
  step(42)
  key('KeyW', 'keyup')
  step()
  expect(frames.at(-1)).toMatchObject({ selected: true, armed: true, close: true, hits: 1 })
  expect(footstep).toHaveBeenCalled()
  const paused = game.position()
  game.pause(true)
  key('KeyS')
  key('Digit2')
  step(120)
  expect(game.position()).toEqual(paused)
  expect(frames.at(-1)?.hits).toBe(1)
  expect(spell).toHaveBeenCalledOnce()
  game.pause(false)
  step(80)
  expect(frames.at(-1)?.hits).toBe(2)
  expect(wand).toHaveBeenCalledTimes(2)
  key('KeyR')
  step()
  expect(game.selected()).toBe(false)
  expect(frames.at(-1)).toMatchObject({ armed: false, close: false, hits: 0 })
  game.dispose()
})

test('walking while jumping emits no footsteps before landing', () => {
  const { game, key, step, footstep } = setup()
  key('Space')
  key('KeyW')
  step(39)
  expect(footstep).not.toHaveBeenCalled()
  step(30)
  expect(footstep).toHaveBeenCalled()
  game.dispose()
})
