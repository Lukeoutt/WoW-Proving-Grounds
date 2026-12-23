import { attack, jumpVelocity, orbit, select, spawn, zoomBy, type World } from './world'
import { defaults, findBinding, slots, standard, type Binding, type Preferences } from './bindings'
import { dummy, nextEnemy } from './targeting'

const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'])

type Hold = { id: number, x: number, y: number, buttons: number, dragged: boolean, target: boolean }

export function controls(canvas: HTMLCanvasElement, label: HTMLButtonElement, w: World,
  pick: (x: number, y: number) => boolean, invalidate: () => void,
  hooks?: { spell: (slot: number) => void, menu: () => void, bag: () => void, cancelCast: () => boolean,
    noTarget?: () => void, step?: () => void, hit?: () => void }) {
  const keys = new Set<string>()
  const heldMovement = new Map<string, Binding>()
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  let hold: Hold | undefined
  let paused = false
  let settings = standard
  const focus = () => canvas.focus({ preventScroll: true })

  function releasePointer() {
    const pointer = hold
    hold = undefined
    canvas.removeAttribute('data-looking')
    canvas.style.removeProperty('cursor')
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id)
    invalidate()
  }

  function release() {
    keys.clear()
    heldMovement.clear()
    releasePointer()
  }

  function reset() {
    release()
    hooks?.cancelCast()
    Object.assign(w, spawn())
    focus()
  }
  function choose() {
    focus()
    select(w, true)
    invalidate()
  }
  function target(reverse = false) {
    const next = nextEnemy(w, canvas.clientWidth, canvas.clientHeight, [dummy], w.selected ? dummy.id : undefined, reverse)
    if (next) choose()
    else {
      focus()
      hooks?.noTarget?.()
    }
  }
  function toggle() {
    focus()
    attack(w, !w.armed || !w.wand, true)
    invalidate()
  }

  window.addEventListener('blur', release, options)
  canvas.addEventListener('blur', release, options)
  document.addEventListener('visibilitychange', release, options)
  window.addEventListener('keydown', e => {
    if (paused || document.hidden) return
    if (e.code === 'Escape') {
      if (e.repeat) return
      const open = !hold && !w.selected
      release()
      if (hooks?.cancelCast()) return
      select(w, false)
      if (open) {
        e.preventDefault()
        hooks?.menu()
      }
      return
    }
    const action = findBinding(settings, e.code)?.action
    if (e.altKey || e.metaKey || e.ctrlKey || (e.shiftKey && action !== 'target')) return
    if (e.code === 'Tab' && document.activeElement !== canvas && document.activeElement !== document.body) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    if (!action) return
    e.preventDefault()
    if (e.repeat) return
    if (movement.has(defaults[action])) {
      heldMovement.set(e.code, action)
      keys.add(defaults[action])
    }
    else if (action === 'jump') {
      if (!w.y && !w.vertical) w.vertical = jumpVelocity
    } else if (action === 'attack') toggle()
    else if (action === 'target') target(e.shiftKey)
    else if (action === 'reset') reset()
    else if (action === 'bag') hooks?.bag()
    else hooks?.spell(settings.order[slots.findIndex(key => key === action)]!)
    invalidate()
  }, options)
  window.addEventListener('keyup', e => {
    const action = heldMovement.get(e.code)
    heldMovement.delete(e.code)
    if (action && ![...heldMovement.values()].includes(action)) keys.delete(defaults[action])
  }, options)

  function down(e: PointerEvent) {
    if (paused || !e.isPrimary || hold || !(e.buttons & 3)) return
    focus()
    const target = e.currentTarget === label || pick(e.clientX, e.clientY)
    canvas.setPointerCapture(e.pointerId)
    hold = { id: e.pointerId, buttons: e.buttons & 3, x: e.clientX, y: e.clientY, dragged: false, target }
    canvas.style.cursor = 'none'
    canvas.setAttribute('data-looking', '')
    e.preventDefault()
    invalidate()
  }
  // Capture nameplate drags as well. Only an uninterrupted single-button
  // click may target or attack, regardless of which element gets pointerup.
  const surfaces: HTMLElement[] = [canvas, label]
  for (const surface of surfaces) {
    surface.addEventListener('contextmenu', e => e.preventDefault(), options)
    surface.addEventListener('pointerdown', down, options)
  }

  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary || paused) return
    if (!hold) {
      canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : 'default'
      return
    }
    if (hold.id !== e.pointerId) return
    // Pointer Events report adding/releasing a second mouse button via move.
    if (!(e.buttons & 3)) return releasePointer()
    if ((e.buttons & 3) !== hold.buttons) {
      hold.buttons = e.buttons & 3
      hold.dragged = true
    }
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y
    if (!hold.dragged && Math.hypot(dx, dy) < 3) return
    hold.dragged = true
    orbit(w, dx * settings.speed, dy * settings.speed, !!(hold.buttons & 2))
    hold.x = e.clientX
    hold.y = e.clientY
    invalidate()
  }, options)
  canvas.addEventListener('pointerup', e => {
    if (!hold || e.pointerId !== hold.id) return
    if (!hold.dragged && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 3) {
      if (e.button === 2 && hold.target) attack(w, true)
      else if (e.button === 0) select(w, hold.target)
    }
    releasePointer()
  }, options)
  for (const event of ['lostpointercapture', 'pointercancel'] as const) {
    canvas.addEventListener(event, e => {
      if (hold?.id === e.pointerId) release()
    }, options)
  }
  canvas.addEventListener('wheel', e => {
    if (paused || e.ctrlKey) return
    e.preventDefault()
    zoomBy(w, e.deltaMode ? Math.sign(e.deltaY) : Math.max(-1, Math.min(e.deltaY / 100, 1)))
    invalidate()
  }, { ...options, passive: false })

  return {
    keys, reset, choose, target, toggle,
    configure(value: Preferences) {
      release()
      settings = value
    },
    get buttons() { return hold?.buttons ?? 0 },
    get paused() { return paused },
    pause(value: boolean) {
      paused = value
      release()
      if (!value) focus()
    },
    dispose() {
      listeners.abort()
      release()
    },
  }
}
