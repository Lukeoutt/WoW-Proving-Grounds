import type { Decision } from '../../assessment/choices'
import { summarize } from '../../assessment/choices'
import { uptime } from '../../assessment/uptime'
import type { Snapshot } from '../../combat/wowsims'
import { remainingMs, type TrialSeconds } from '../../encounters/stationary'
import { actions, makePromptPicker, referenceChoice, type Prompt } from './priority'
import { firstReadyRow, spells } from './trial'
import { rankTraining, type Impact, type Position, type RankStats } from './ranks'

export type Mode = 'free' | 'rotation' | 'drill' | 'continuous'
export type Configuration = { mode: Mode, seconds: TrialSeconds, stats?: Partial<RankStats> }
export type Step = (ms: number, slot?: number) => Snapshot
export type Attempt = { at: number, slot: number, accepted: boolean, expected: number }
export type Response = { accepted: boolean, text: string, matched?: boolean }

export type Practice = ReturnType<typeof practice>

// All timestamps are *elapsed* milliseconds supplied by the caller. Only the
// optional WoWSims adapter can supply actual cast locks, resources or auras.
export function practice({ mode, seconds, stats }: Configuration, step?: Step) {
  if (mode === 'continuous' && !step) throw new Error('Missing WoWSims bridge')
  const engine = mode === 'continuous' ? step : undefined
  const base = mode === 'free' || mode === 'rotation' ? rankTraining(stats) : undefined
  const decisions: Decision[] = []
  const attempts: Attempt[] = []
  let prompt: Prompt | undefined = mode === 'drill' ? makePromptPicker()() : undefined
  let shown = 0
  let matchedCount = 0
  let state = engine?.(0)
  let elapsed = 0
  let count = 0
  let lastCast: { slot: number, duration: number } | undefined
  let engineImpacts: Impact[] = []

  function record(snapshot: Snapshot) {
    const before = state?.SpellDamage
    if (before && snapshot.SpellDamage) {
      snapshot.SpellDamage.forEach((value, slot) => {
        const amount = value - (before[slot] ?? value)
        if (amount > 0 && Number.isFinite(amount)) engineImpacts.push({ at: snapshot.At, slot, amount })
      })
    }
    state = snapshot
  }

  function tick(ms: number, position?: Position) {
    const limit = mode === 'free' ? Infinity : seconds * 1000
    const next = Math.min(limit, Math.floor(ms))
    if (next < elapsed) return
    if (engine && next !== elapsed) record(engine(next))
    elapsed = next
    if (base && position) return base.tick(elapsed, position)
  }

  function use(ms: number, slot: number, position?: Position): Response {
    tick(ms, position)
    const name = spells[slot]
    if (!name || (mode !== 'free' && elapsed >= seconds * 1000)) {
      return { accepted: false, text: 'Action unavailable' }
    }
    if (engine && state) {
      const before = state
      const expected = firstReadyRow(before)
      const response = engine(elapsed, slot)
      record(response)
      attempts.push({ at: elapsed, slot, expected, accepted: response.Accepted })
      if (response.Accepted) {
        count++
        lastCast = { slot, duration: response.CastLeft }
        return { accepted: true, text: name }
      }
      const reason = before.CastLeft ? 'Already casting' : before.GCD ? 'Action locked'
        : before.Buttons[slot]?.Cooldown ? 'On cooldown' : 'Unavailable'
      return { accepted: false, text: reason + ' · ' + name }
    }
    if (prompt) {
      const selected = actions[slot]
      if (!selected) return { accepted: false, text: 'Use the four drill actions' }
      const expected = referenceChoice(prompt)
      const matched = selected === expected
      if (matched) matchedCount++
      decisions.push({ selected, expected, elapsedMs: elapsed - shown })
      shown = elapsed
      prompt = makePromptPicker()(prompt)
      count++
      return { accepted: true, matched, text: matched ? 'Matched · ' + selected : 'Reference · ' + expected }
    }
    if (!base || !position) return { accepted: false, text: 'Position unavailable' }
    const reason = base.use(slot, position)
    if (reason) return { accepted: false, text: reason }
    count++
    return { accepted: true, text: name }
  }

  function read() {
    const left = mode === 'free' ? null : remainingMs(0, elapsed, seconds)
    const local = base?.read()
    const cast = state?.CastLeft && lastCast
      ? { ...lastCast, ends: elapsed + state.CastLeft } : local?.cast
    return { elapsed, left, count, prompt, matchedCount, state, local, cast, done: left === 0, last: attempts.at(-1) }
  }

  function results() {
    const reviewed = attempts.filter(a => a.accepted && a.expected >= 0)
    return {
      decisions: summarize(decisions),
      accepted: count,
      rejected: attempts.filter(a => !a.accepted).length,
      reviewed: reviewed.length,
      matches: reviewed.filter(a => a.slot === a.expected).length,
      metrics: state && uptime(state.At, state.Casting, state.Busy),
      attempts,
    }
  }
  function collect() {
    if (base) return base.collect()
    const pending = engineImpacts
    engineImpacts = []
    return pending
  }
  return { read, tick, use, results, collect, interrupt: () => base?.interrupt() ?? false }
}

export type PracticeView = ReturnType<Practice['read']>
