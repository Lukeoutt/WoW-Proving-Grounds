// Historical log classifications only. See docs/shadow-priest.md for scope.
// Application type says nothing about tick timing, GCD or damage.
const observations = [
  { build: '1.60.1.71346', spell: 'Mind Flay', cast: 'channel', source: 'EV-0297' },
  { build: '1.60.1.71346', spell: 'Shadow Word: Pain', cast: 'instant', source: 'EV-0297' },
] as const

export function observedCastType(build: string, spell: string) {
  return observations.find(row => row.build === build && row.spell === spell)?.cast
}
