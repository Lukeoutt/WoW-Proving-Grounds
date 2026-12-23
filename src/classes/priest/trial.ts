import type { Snapshot } from '../../combat/wowsims'
import { actions } from './priority'

export const spells = [...actions, 'Mind Flay'] as const

// Review only the four contiguous APL rows supported by the existing drill.
// Later choices (including channel and cooldown logic) are outside this check.
export function firstReadyRow({ Buttons }: Snapshot) {
  return actions.findIndex((_, index) => {
    const button = Buttons[index]
    return button?.Ready && (index >= 2 || button.Active === 0)
  })
}
