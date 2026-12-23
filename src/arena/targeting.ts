import { camera } from './view'
import type { World } from './world'

export type Enemy = { id: string, x: number, z: number, aimHeight: number }
export const dummy: Enemy = { id: 'dummy', x: 0, z: 0, aimHeight: 1.5 }

// Arena control convention. Use the live camera and the same projection as
// rendering so a turn and Tab in the same frame can't use stale HUD state.
export function nextEnemy(w: World, width: number, height: number, enemies: readonly Enemy[],
  current?: string, reverse = false): Enemy | undefined {
  if (!(width > 0 && height > 0)) return
  const view = camera(w, width, height)
  const choices = []
  for (const enemy of enemies) {
    const p = view.project(enemy.aimHeight, enemy.x, enemy.z)
    // The camera sits behind the player. Even an enemy between the camera
    // and the player must not be acquired when looking away from it.
    if (p.forward <= 0 || p.depth <= 0 || p.x < 0 || p.x >= width || p.y < 0 || p.y >= height) continue
    choices.push({ enemy, offset: Math.abs(p.x - view.centerX), distance: Math.hypot(enemy.x - w.x, enemy.z - w.z) })
  }
  if (!choices.length) return
  choices.sort((a, b) => a.offset - b.offset || a.distance - b.distance || a.enemy.id.localeCompare(b.enemy.id))
  const index = choices.findIndex(c => c.enemy.id === current)
  const next = index < 0 ? 0 : (index + (reverse ? -1 : 1) + choices.length) % choices.length
  return choices[next]?.enemy
}
