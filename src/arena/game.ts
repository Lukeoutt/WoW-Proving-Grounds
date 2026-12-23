import { controls } from './input'
import { camera, renderer } from './view'
import { advance, clamp, distance, inReach, inShootRange, interval, mapPosition, spawn } from './world'
import type { AvatarModel, Effect } from './mesh'
import { footstepCadence } from './sound'
import type { Preferences } from './bindings'
import { frameSummary } from './frameStats'

export function connect(canvas: HTMLCanvasElement, label: HTMLButtonElement, feedback: HTMLElement,
  update: (hud: Hud) => void, hooks: NonNullable<Parameters<typeof controls>[5]>, avatar?: AvatarModel) {
  let dirty = true
  const scene = renderer(canvas, avatar, () => { dirty = true })
  if (!scene) return null
  const w = spawn()
  let width = 1, height = 1
  let previous = '', last = performance.now(), frame = 0, lastDraw = 0
  let effect: Effect | undefined
  let lastHits = 0
  const stepDue = footstepCadence()
  const panel = canvas.parentElement!
  const map = panel.querySelector<HTMLElement>('.map-window')
  let zoom = 1, lastMapZoom = NaN
  const swing = panel.querySelector<HTMLElement>('.swing')
  const perf = panel.querySelector<HTMLElement>('.frame-stats')
  let monitor=false, lastVisible=0, lastSample=0
  const samples: number[] = []
  let lastX = NaN, lastZ = NaN, lastHeading = NaN, lastLook = NaN, lastCooldown = NaN

  // Keep per-frame custom properties within the tiny HUD elements that
  // consume them. Stationary spell effects need no map or swing writes.
  function updateIndicators() {
    if (swing && w.cooldown !== lastCooldown) {
      swing.style.setProperty('--swing', String(1 - w.cooldown / interval))
      lastCooldown = w.cooldown
    }
    if (!map) return
    if (lastX !== w.x || lastZ !== w.z || lastMapZoom !== zoom) {
      const point = mapPosition(w, zoom)
      map.style.setProperty('--map-x', point.centerX + '%')
      map.style.setProperty('--map-y', point.centerY + '%')
      map.style.setProperty('--target-x', point.targetX + '%')
      map.style.setProperty('--target-y', point.targetY + '%')
      if (lastMapZoom !== zoom) {
        map.style.setProperty('--map-floor-size', (200 * zoom) + '%')
        lastMapZoom = zoom
      }
      lastX = w.x
      lastZ = w.z
    }
    if (lastHeading !== w.heading) {
      map.style.setProperty('--facing', w.heading + 'rad')
      lastHeading = w.heading
    }
    if (lastLook !== w.yaw) {
      map.style.setProperty('--look', w.yaw + 'rad')
      lastLook = w.yaw
    }
  }
  const input = controls(canvas, label, w, (x, y) => {
    const bounds = canvas.getBoundingClientRect()
    return camera(w, width, height).picks(x - bounds.left, y - bounds.top)
  }, () => { dirty = true }, hooks)

  let quality = 1
  function applyResolution() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const scale = quality*Math.min(devicePixelRatio, 1.5, Math.sqrt(1900000 / (width * height)))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    dirty = true
  }
  const resize = new ResizeObserver(applyResolution)
  resize.observe(canvas)

  function render(now: number) {
    frame = requestAnimationFrame(render)
    const dt = clamp((now - last) / 1000, 0, .1)
    last = now
    const { keys, buttons } = input
    if (monitor && !document.hidden && !input.paused) {
      if (lastVisible) samples.push(now-lastVisible)
      lastVisible=now
      if (now-lastSample>=1000 && samples.length) {
        const stats=frameSummary(samples)!
        if (perf) perf.textContent = Math.round(stats.fps)+' FPS · p50 '+ stats.median.toFixed(1)
          +' ms · p95 '+stats.p95.toFixed(1)+' ms · '+stats.long+' long frames'
        samples.length=0
        lastSample=now
      }
    } else {
      samples.length=0
      lastVisible=0
    }
    if (document.hidden || (input.paused && !dirty)) return
    if (!dirty && !effect && !keys.size && buttons !== 3 && !w.motion && !w.cooldown &&
      !w.y && !w.vertical && w.zoom === w.desiredZoom && (!scene!.animated || now-lastDraw<33)) return
    dirty = false
    if (!input.paused) {
      const previousStride = w.stride
      const grounded = !w.y && !w.vertical
      advance(w, keys, dt, !!(buttons & 2), buttons === 3, buttons === 1)
      if (stepDue(w.stride - previousStride, grounded && !w.y)) hooks.step?.()
      if (w.hits > lastHits && w.lastHitWand) hooks.hit?.()
      lastHits = w.hits
      if (effect) {
        effect.elapsed += dt
        if (effect.elapsed > effect.duration + .42) effect = undefined
      }
    }
    const cam = scene!.draw(w, width, height, effect)
    lastDraw = now
    const head = cam.project(3.12)
    const visible = head.depth > .1 && head.x > 62 && head.x < width - 62 &&
      head.y < height - 80 && head.y > -head.scale * 3
    label.hidden = !visible
    label.style.left = head.x + 'px'
    label.style.top = Math.max(58, head.y - 8) + 'px'
    updateIndicators()
    const age = interval - w.cooldown
    feedback.hidden = !visible || age > .55
    if (!feedback.hidden) {
      feedback.style.left = head.x + head.scale * .85 + 'px'
      feedback.style.top = head.y + head.scale - 100 * age + 'px'
      feedback.style.opacity = String(Math.min(1, (.55 - age) * 4))
    }
    const hud = { selected: w.selected, armed: w.armed, wand: w.wand, inShootRange: inShootRange(w),
      close: inReach(w), hits: w.hits,
      yards: distance(w), visible }
    const key = [hud.selected, hud.armed, hud.wand, hud.close, hud.inShootRange, hud.hits, Math.ceil(hud.yards * 10), hud.visible].join()
    if (key !== previous) {
      previous = key
      update(hud)
    }
  }
  frame = requestAnimationFrame(render)
  return {
    reset() {
      input.reset()
      lastHits = 0
      stepDue(0, false)
    },
    choose: input.choose, target: input.target, toggle: input.toggle,
    setAvatar: scene.setAvatar,
    mapZoom(value: number) { zoom = value; dirty = true },
    configure(preferences: Preferences) {
      input.configure(preferences)
      monitor=!!preferences.showFrameStats
      if (perf) perf.hidden=!monitor
      const next = preferences.renderScale ?? 1
      if (quality !== next) { quality=next; applyResolution() }
    },
    pause: input.pause,
    selected: () => w.selected,
    position: () => ({ yards: distance(w), moving: w.walking || w.y > 0 || w.vertical > 0 }),
    cancelEffect() { effect = undefined; dirty = true },
    play(slot: number, durationMs: number) {
      effect = { slot, duration: durationMs / 1000, elapsed: 0 }
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      input.dispose()
      scene.dispose()
    },
  }
}

export type Hud = { selected: boolean, armed: boolean, wand: boolean, inShootRange: boolean,
  close: boolean, hits: number, yards: number, visible: boolean }
