import { isTrialDuration } from '../encounters/stationary'

// Normalized encounter settings for future reference runs. Preserve the
// original profile and all target fields. This does not validate the sim.
export function fixedEncounter<T extends { targets: readonly unknown[] }>(
  encounter: T, seconds: number,
) {
  if (!isTrialDuration(seconds) || encounter.targets.length !== 1) {
    throw new RangeError('Expected one target and a supported trial duration')
  }
  return { ...encounter, duration: seconds, durationVariation: 0 }
}
