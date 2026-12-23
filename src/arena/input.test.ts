import { afterEach, expect, test, vi } from 'vitest'
import { controls } from './input'
import { defaults, rebind, standard, swapKeys, swapSlots } from './bindings'
import { advance, spawn } from './world'

afterEach(() => vi.unstubAllGlobals())

function setup(hooks?: Parameters<typeof controls>[5]) {
  const page = new EventTarget()
  const doc = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('HTMLButtonElement', class {})
  let hidden = false, captured = false
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 1280, clientHeight: 720,
    focus() {},
    style: { removeProperty() {} },
    setAttribute(name: string) { if (name === 'data-looking') hidden = true },
    removeAttribute(name: string) { if (name === 'data-looking') hidden = false },
    setPointerCapture() { captured = true },
    hasPointerCapture() { return captured },
    releasePointerCapture() { captured = false },
  }) as unknown as HTMLCanvasElement
  const label = new EventTarget() as HTMLButtonElement
  const w = spawn()
  const input = controls(canvas, label, w, x => x === 100, () => {}, hooks)
  const point = (type: string, buttons: number, x = 100, button = 0, surface: HTMLElement = canvas) =>
    surface.dispatchEvent(Object.assign(new Event(type), {
      buttons, clientX: x, clientY: 12, pointerId: 1, isPrimary: true, button,
    }))
  const key = (code: string) => page.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  return { canvas, label, w, input, point, key, page, doc, held: () => [hidden, captured] }
}

test.each(['Tab', 'KeyF'])('%s selects without snapping, changing movement or breaking a held camera', code => {
  const { w, input, key, point, held } = setup()
  input.configure({ ...standard, keys: { ...defaults, target: code } })
  Object.assign(w, { yaw: .12, heading: -1.3, pitch: 1.07, zoom: 9, desiredZoom: 9 })
  point('pointerdown', 1, 25)
  point('pointermove', 1, 95)
  key('KeyW')
  const before = { ...w }
  key(code)
  key(code)
  expect(w).toEqual({ ...before, selected: true })
  expect(held()).toEqual([true, true])
  expect(input.keys.has('KeyW')).toBe(true)
  advance(w, input.keys, .05, false, false, true)
  expect(w.heading).toBe(before.heading)
  expect(w.yaw).toBe(before.yaw)
  expect(w.x - before.x).toBeCloseTo(Math.sin(before.heading) * .275)
  point('pointerup', 0, 95)
  expect(held()).toEqual([false, false])
  expect(w.selected).toBe(true)
  input.dispose()
})

test.each([1, 2])('button mask %i hides the cursor immediately and restores it after drag', buttons => {
  const { point, held, w } = setup()
  point('pointerdown', buttons)
  expect(held()).toEqual([true, true])
  point('pointermove', buttons, 152)
  point('pointerup', 0, 152, buttons === 2 ? 2 : 0)
  expect(held()).toEqual([false, false])
  expect(w.yaw).toBeGreaterThan(0)
  expect(w.heading).toBe(buttons === 2 ? w.yaw : 0)
  expect(w.selected).toBe(false)
})

test('out-of-view Tab and the action bar miss without retargeting or disturbing an existing target', () => {
  const noTarget = vi.fn()
  const { w, input, key } = setup({ spell: vi.fn(), menu: vi.fn(), bag: vi.fn(), cancelCast: () => false, noTarget })
  w.yaw = Math.PI
  key('Tab')
  input.target()
  expect(noTarget).toHaveBeenCalledTimes(2)
  expect(w.selected).toBe(false)
  w.yaw = 0
  key('Tab')
  expect(w.selected).toBe(true)
  w.yaw = Math.PI
  key('Tab')
  expect(w.selected).toBe(true)
  expect(w.yaw).toBe(Math.PI)
  expect(noTarget).toHaveBeenCalledTimes(3)
  input.dispose()
})

test('click selects, right click attacks, empty left click clears, nameplate and model work alike', () => {
  const { point, label, w } = setup()
  point('pointerdown', 1)
  point('pointerup', 0, 101)
  expect(w.selected).toBe(true)
  expect(w.armed).toBe(false)
  point('pointerdown', 2, 50, 2, label)
  point('pointerup', 0, 50, 2)
  expect(w.armed).toBe(true)
  point('pointerdown', 1, 50)
  point('pointerup', 0, 50)
  expect(w.selected || w.armed).toBe(false)
})

test('chording runs until one button lifts, keeps the cursor hidden, and never clicks through', () => {
  const { input, held, point, w } = setup()
  const z = w.z
  point('pointerdown', 1)
  point('pointermove', 3)
  advance(w, input.keys, .05, true, input.buttons === 3)
  expect(w.z).toBeGreaterThan(z)
  point('pointermove', 2)
  expect(input.buttons).toBe(2)
  expect(held()).toEqual([true, true])
  point('pointerup', 0, 100, 2)
  expect(held()).toEqual([false, false])
  expect(w.armed || w.selected).toBe(false)
})

test.each(['blur', 'canvas blur', 'visibilitychange', 'Escape', 'pointercancel', 'lostpointercapture', 'dispose', 'pause', 'KeyR'])(
  '%s cancels movement and ignores a late mouse release', reason => {
    const { key, input, canvas, doc, page, point, held, w } = setup()
    key('KeyW')
    point('pointerdown', 2)
    if (reason === 'blur') page.dispatchEvent(new Event(reason))
    else if (reason === 'canvas blur') canvas.dispatchEvent(new Event('blur'))
    else if (reason === 'visibilitychange') doc.dispatchEvent(new Event(reason))
    else if (reason === 'dispose') input.dispose()
    else if (reason === 'pause') input.pause(true)
    else if (reason === 'Escape' || reason === 'KeyR') key(reason)
    else point(reason, 0)
    expect(held()).toEqual([false, false])
    expect(input.keys.size).toBe(0)
    expect(input.buttons).toBe(0)
    point('pointerup', 0, 100, 2)
    expect(w.selected).toBe(false)
  },
)

test('remapping affects movement, speed, action keys and key release', () => {
  const { input, w, point, page, key } = setup()
  input.configure({ ...standard, keys: { ...defaults, forward: 'KeyF', attack: 'Digit9' }, speed: 2 })
  key('KeyW')
  expect(input.keys.size).toBe(0)
  key('KeyF')
  advance(w, input.keys, .1, false, false)
  expect(w.walking).toBe(true)
  page.dispatchEvent(Object.assign(new Event('keyup'), { code: 'KeyF' }))
  expect(input.keys.size).toBe(0)
  key('Digit9')
  expect(w.armed).toBe(true)
  point('pointerdown', 1)
  point('pointermove', 1, 200)
  expect(w.yaw).toBeCloseTo(1)
})

test('rejects collisions and reserved shortcuts without changing defaults', () => {
  expect(rebind(standard, 'slot1', 'Digit2')).toContain('already bound')
  expect(rebind(standard, 'slot1', 'Escape')).toContain('Use a letter')
  expect(rebind(standard, 'slot1', 'KeyF')).toMatchObject({ keys: { slot1: 'KeyF' } })
  expect(defaults.slot1).toBe('Digit1')
})

test('manual hotkeys, remaps, jump and menu gating share one input surface', () => {
  const spell = vi.fn(), menu = vi.fn(), bag = vi.fn()
  const { input, key, page, w, held, point } = setup({ spell, menu, bag, cancelCast: () => false })
  key('Tab')
  expect(w.selected).toBe(true)
  expect(w.armed).toBe(false)
  for (let i=1; i<=5; i++) key('Digit'+i)
  page.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Digit1', repeat: true }))
  expect(spell.mock.calls.flat()).toEqual([0,1,2,3,4])
  key('Space')
  advance(w,input.keys,.05,false,false)
  expect(w.y).toBeGreaterThan(0)
  input.configure({ ...standard, keys: { ...defaults, slot1: 'KeyF' } })
  key('Digit1')
  key('KeyF')
  expect(spell).toHaveBeenCalledTimes(6)
  expect(spell).toHaveBeenLastCalledWith(0)
  key('KeyB')
  expect(bag).toHaveBeenCalledOnce()
  point('pointerdown', 1)
  key('Escape')
  expect(w.selected).toBe(false)
  expect(held()).toEqual([false, false])
  expect(menu).not.toHaveBeenCalled()
  key('Escape')
  expect(menu).toHaveBeenCalledOnce()
  input.pause(true)
  key('KeyF')
  key('KeyW')
  key('KeyT')
  point('pointerdown', 2)
  expect(spell).toHaveBeenCalledTimes(6)
  expect(w.armed).toBe(false)
  expect(input.keys.size).toBe(0)
  expect(held()).toEqual([false, false])
  input.dispose()
  key('KeyF')
  expect(spell).toHaveBeenCalledTimes(6)
})

test('wheel zoom settles and respects camera limits', () => {
  const { canvas, input, w } = setup()
  for (const [deltaY, target] of [[-100,3.8],[100,11]] as const) {
    for (let i=0;i<16;i++) canvas.dispatchEvent(Object.assign(new Event('wheel'), { deltaY }))
    expect(w.desiredZoom).toBe(target)
    expect(w.zoom).not.toBe(target)
    for (let i=0;i<60;i++) advance(w,input.keys,1/60,false,false)
    expect(w.zoom).toBe(target)
  }
})

test('rearranging abilities changes the dispatched action without changing targeting or firing a spell', () => {
  const spell = vi.fn()
  const { input, key, w } = setup({ spell, menu: vi.fn(), bag: vi.fn(), cancelCast: () => false })
  key('Tab')
  const moved = swapSlots(standard, 0, 4)
  input.configure(moved)
  expect(w.selected).toBe(true)
  expect(spell).not.toHaveBeenCalled()
  key('Digit1')
  key('Digit5')
  input.configure(swapKeys(moved, 'slot1', 'slot3'))
  key('Digit1')
  key('Digit3')
  expect(spell.mock.calls.flat()).toEqual([4, 0, 2, 4])
  input.dispose()
})

test('both binding slots work and releasing one alias does not stop the other', () => {
  const spell = vi.fn()
  const { input, page, key } = setup({ spell, menu: vi.fn(), bag: vi.fn(), cancelCast: () => false })
  input.configure({ ...standard, secondary: { forward: 'ArrowUp', slot3: 'KeyF' } })
  key('KeyW')
  key('ArrowUp')
  page.dispatchEvent(Object.assign(new Event('keyup'), { code: 'KeyW' }))
  expect(input.keys.has('KeyW')).toBe(true)
  page.dispatchEvent(Object.assign(new Event('keyup'), { code: 'ArrowUp' }))
  expect(input.keys.size).toBe(0)
  key('Digit3')
  key('KeyF')
  expect(spell.mock.calls).toEqual([[2], [2]])
  input.dispose()
})
