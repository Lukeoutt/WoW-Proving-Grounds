// Project rules from ROADMAP.md. No character or target stats are implied.
export const stationaryTrial = {
  target: 'stationary',
  durationsSeconds: [60, 120, 180],
  loadoutPolicy: 'fixed',
} as const

export function isTrialDuration(seconds: unknown): seconds is typeof stationaryTrial.durationsSeconds[number] {
  return stationaryTrial.durationsSeconds.some(duration => duration === seconds)
}

export type TrialSeconds = typeof stationaryTrial.durationsSeconds[number]

export function remainingMs(start: number, now: number, seconds: TrialSeconds) {
  return Math.max(0, seconds * 1000 - (now - start))
}
