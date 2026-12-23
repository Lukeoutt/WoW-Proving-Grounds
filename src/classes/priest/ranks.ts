// WoWSims Forever 262e1ca. These rows also match build 1.60.1.71427,
// hotfix push 115123. See docs/rank-training.md for sources and limits.
// Deliberately separate from the fixed-loadout simulation and assessment.
export type Rank = {
  id: number
  rank: number
  level: number
  base: number
  perLevel: number
  cap: number | null
  coefficient: number
  yards: number
  gcd: number
  cooldown: number
  cast: number
  duration: number
  period: number
  channel: boolean
}

export const ranks: readonly Rank[] = [
  { id: 10894, rank: 8, level: 58, base: 127, perLevel: 0, cap: null, coefficient: 0.20000000298023224,
    yards: 30, gcd: 1500, cooldown: 0, cast: 0, duration: 18000, period: 3000, channel: false },
  { id: 19280, rank: 6, level: 60, base: 106, perLevel: 0, cap: null, coefficient: 0.10000000149011612,
    yards: 30, gcd: 1500, cooldown: 24000, cast: 0, duration: 24000, period: 3000, channel: false },
  { id: 10947, rank: 9, level: 58, base: 485, perLevel: 2.6, cap: 63, coefficient: 0.42899999022483826,
    yards: 30, gcd: 1500, cooldown: 8000, cast: 1500, duration: 0, period: 0, channel: false },
  { id: 1309636, rank: 4, level: 56, base: 448, perLevel: 2.5, cap: 61, coefficient: 0.42899999022483826,
    yards: 30, gcd: 1500, cooldown: 18000, cast: 0, duration: 0, period: 0, channel: false },
  { id: 18807, rank: 6, level: 60, base: 130, perLevel: 0, cap: 68, coefficient: 0.16699999570846558,
    yards: 20, gcd: 1500, cooldown: 0, cast: 0, duration: 3000, period: 1000, channel: true },
]

export const characterLevel = 60

export type RankStats = {
  level: number
  // A constant, already-resolved effective bonus damage for Shadow effects.
  shadowPower: number
}

export function baseDamageAtLevel(rank: Rank, level: number) {
  const delta = Math.max(0, Math.min(level, rank.cap ?? level) - rank.level)
  return Math.fround(rank.base + Math.fround(delta * Math.fround(rank.perLevel)))
}

export function meanBase(rank: Rank) {
  return baseDamageAtLevel(rank, characterLevel)
}

// Mean raw effect conditional on landing, with neutral multipliers. Each
// periodic coefficient is for one tick. This intentionally has no RNG.
export function meanRankDamage(rank: Rank, stats: RankStats) {
  return baseDamageAtLevel(rank, stats.level) + rank.coefficient * stats.shadowPower
}

export type Position = { yards: number, moving: boolean }
export type Impact = { slot: number, amount: number, at: number }
export type Cast = { slot: number, duration: number, ends: number }
type SpellTimer = { readyAt: number, expires: number, next: number }

// The exercise uses fixed rank IDs and accepts static stat overrides for
// analysis. It has no player mana or target health pool.
export function rankTraining({ level = characterLevel, shadowPower = 0 }: Partial<RankStats> = {}) {
  if (!Number.isInteger(level) || level < 1 || level > characterLevel) {
    throw new RangeError('Caster level must be an integer from 1 to ' + characterLevel)
  }
  if (!Number.isFinite(shadowPower) || shadowPower < 0) {
    throw new RangeError('Effective Shadow power must be finite and nonnegative')
  }
  const stats: RankStats = { level, shadowPower }
  const amounts = ranks.map(rank => meanRankDamage(rank, stats))
  const timers: SpellTimer[] = ranks.map(() => ({ readyAt: 0, expires: 0, next: 0 }))
  const perSpell = ranks.map(() => 0)
  let cast: Cast | undefined
  let unlocked = 0, total = 0, now = 0
  let impacts: Impact[] = []

  function hit(slot: number, at: number) {
    const amount = amounts[slot]!
    total += amount
    perSpell[slot]! += amount
    impacts.push({ slot, amount, at })
  }

  function apply(slot: number, at: number) {
    const rank = ranks[slot]!, timer = timers[slot]!
    timer.readyAt = at + rank.cooldown
    if (rank.period) {
      timer.expires = at + rank.duration
      timer.next = at + rank.period
    } else hit(slot, at)
  }

  function interrupt() {
    if (!cast) return false
    if (ranks[cast.slot]!.channel) {
      const timer = timers[cast.slot]!
      timer.next = timer.expires = 0
    }
    cast = undefined
    return true
  }

  function tick(ms: number, position: Position) {
    now = ms
    // Resolve all completed effects even if the browser skipped a frame.
    for (const [slot, timer] of timers.entries()) {
      while (timer.next && timer.next <= Math.min(now, timer.expires)) {
        hit(slot, timer.next)
        timer.next += ranks[slot]!.period
      }
    }
    if (cast && now >= cast.ends) {
      if (!ranks[cast.slot]!.channel) apply(cast.slot, cast.ends)
      cast = undefined
    }
    if (cast && (position.moving || position.yards > ranks[cast.slot]!.yards)) return interrupt()
    return false
  }

  function use(slot: number, position: Position) {
    const rank = ranks[slot]
    if (!rank) return 'Action unavailable'
    if (level < rank.level) return 'Requires level ' + rank.level
    if (cast) return 'Already casting'
    if (position.yards > rank.yards) return 'Out of range · ' + rank.yards + ' yd'
    if (now < timers[slot]!.readyAt) return 'On cooldown'
    if (now < unlocked) return 'Global cooldown'
    const duration = rank.channel ? rank.duration : rank.cast
    if (duration && position.moving) return 'Stop moving to cast'
    unlocked = now + rank.gcd
    if (duration) cast = { slot, duration, ends: now + duration }
    if (!rank.cast) apply(slot, now)
    return null
  }

  function read() {
    const gcd = Math.max(0, unlocked - now)
    return {
      stats: { ...stats }, cast, total, perSpell: [...perSpell], gcd,
      timers: timers.map(t => ({ cooldown: Math.max(0, t.readyAt - now), active: Math.max(0, t.expires - now) })),
    }
  }

  function collect() {
    const pending = impacts
    impacts = []
    return pending.sort((a, b) => a.at - b.at)
  }
  return { read, use, tick, interrupt, collect }
}
