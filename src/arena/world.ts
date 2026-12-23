// One horizontal scene unit is one simulated yard. These are arena design
// dimensions. Shoot uses the range listed for Forever spell 5019.
export const reach = 2.6
export const shootRange = 30
export const interval = 1.2
export const radius = 34
export const stridePerYard = 2.65
export const footstepYards = 1.58
export const jumpVelocity = 6.8
export const gravity = 19
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
export const angleBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export function spawn() {
  return {
    x: -1.4, z: -6, y: 0, vertical: 0, heading: 0, yaw: 0, pitch: .31,
    zoom: 6.65, desiredZoom: 6.65, stride: 0, walking: false, motion: 0, direction: 0,
    selected: false, armed: false, wand: false, lastHitWand: false, hits: 0, cooldown: 0,
  }
}
export type World = ReturnType<typeof spawn>
export const distance = (w: World) => Math.hypot(w.x, w.z)
export const inReach = (w: World) => distance(w) <= reach
export const inShootRange = (w: World) => distance(w) <= shootRange
export const bearing = (w: World) => Math.atan2(-w.x, -w.z)

// Player-centered, north-up projection. The court has twice the diameter of
// the viewing circle. Keep the dummy's marker inside the rim when far away.
export const mapZoomLevels = [.75, 1, 1.5] as const

export function mapPosition(w: World, zoom = 1) {
  const x = -w.x * 100 / radius * zoom, y = w.z * 100 / radius * zoom
  const pin = Math.min(1, 41 / (Math.hypot(x, y) || 1))
  return { centerX: 50 + x, centerY: 50 + y, targetX: 50 + x * pin, targetY: 50 + y * pin }
}

export function select(w: World, selected: boolean) {
  w.selected = selected
  if (!selected) w.armed = false
}

export function attack(w: World, enabled: boolean, wand = false) {
  if (enabled) select(w, true)
  w.armed = enabled
  w.wand = wand
  if (enabled && (wand ? inShootRange(w) : inReach(w)) && w.cooldown <= 0) {
    w.cooldown = interval
    w.lastHitWand = wand
    w.hits++
  }
}

export function orbit(w: World, dx: number, dy: number, steer: boolean) {
  w.yaw += dx * .005
  w.pitch = clamp(w.pitch + dy * .004, -.055, 1.24)
  if (steer) w.heading = w.yaw
}

export function zoomBy(w: World, steps: number) {
  w.desiredZoom = clamp(w.desiredZoom + steps * .7, 3.8, 11)
}

export function advance(w: World, keys: Set<string>, dt: number, steer: boolean, both: boolean, looking = false) {
  const held = (code: string) => Number(keys.has(code))
  const side = held('KeyD') - held('KeyA')
  const turn = steer ? 0 : side * dt * 2.65
  const forward = Number(both || keys.has('KeyW')) - held('KeyS')
  const strafe = Math.sign(held('KeyE') - held('KeyQ') + (steer ? side : 0))
  if (steer && (forward || strafe)) w.heading = w.yaw
  w.heading += turn
  if (!looking) w.yaw += turn
  const step = dt * (forward < 0 ? 3.4 : 5.5) / Math.max(1, Math.hypot(forward, strafe))
  const sin = Math.sin(w.heading), cos = Math.cos(w.heading)
  const x = w.x, z = w.z
  if (forward || strafe) {
    w.x += (forward * sin + strafe * cos) * step
    w.z += (forward * cos - strafe * sin) * step
    const r = distance(w)
    const scale = clamp(r, 1.5, radius - .55) / (r || 1)
    w.x *= scale
    w.z *= scale
    if (!looking && !steer) w.yaw += angleBetween(w.yaw, w.heading) * (1 - Math.exp(-7 * dt))
  }
  const travel = Math.hypot(w.x - x, w.z - z)
  w.walking = travel > dt * .1
  if (w.walking) {
    w.direction = Math.atan2(w.x - x, w.z - z)
    w.stride += travel * stridePerYard
  }
  w.motion = clamp(w.motion + (w.walking ? 1 : -1) * dt * 9, 0, 1)
  w.zoom += (w.desiredZoom - w.zoom) * (1 - Math.exp(-15 * dt))
  if (Math.abs(w.zoom - w.desiredZoom) < .001) w.zoom = w.desiredZoom
  if (w.y > 0 || w.vertical > 0) {
    w.vertical -= dt * gravity
    w.y = Math.max(0, w.y + dt * w.vertical)
    if (!w.y) w.vertical = 0
  }
  w.cooldown = Math.max(0, w.cooldown - dt)
  if (w.armed) attack(w, true, w.wand)
}
