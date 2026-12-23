import assert from 'node:assert/strict'
import { test } from 'vitest'
import { compareRuns } from './compare.mjs'

function records() {
  // Fabricated test samples exercise the gate. These are not simulator results.
  const context = { engineRevision: '9'.repeat(40), gameBuild: '1.60.1.70000', hotfixPush: 1234,
    profileSha256: '1'.repeat(64), durationMs: 60000, seed: 1, rng: 'standard',
    scenario: 'fixed-profile-timed-manual', spellIds: [1, 2, 3, 4, 5] }
  const trace = [[0, -1], [0, 2], [0, 3], [60000, -1]]
  const samples = trace.map(([At], i) => ({
    At, Accepted: i === 1, Level: 60, TargetLevel: 63, Mana: 100, MaxMana: 200, Health: 100, MaxHealth: 100,
    Stats: { Intellect: 10, Spirit: 20, SpellPower: 30, ShadowPower: 40 },
    SpellDamage: [0, 0, i === 3 ? 200 : 0, 0, 0], Damage: i === 3 ? 200 : 0,
  }))
  const bridge = { context, trace, samples, kind: 'bridge-capture' }
  const reference = JSON.parse(JSON.stringify({ ...bridge, kind: 'upstream-reference',
    source: 'synthetic fixture', runner: 'synthetic fixture' }))
  return { bridge, reference }
}

test('identical supplied samples match only when their full conditions agree', () => {
  const { bridge, reference } = records()
  assert.deepEqual(compareRuns(bridge, reference), { samples: 4, damage: 200 })
  for (const [key, value] of [
    ['gameBuild', '1.60.1.71619'], ['hotfixPush', 4321], ['seed', 2],
    ['engineRevision', '7'.repeat(40)], ['profileSha256', '4'.repeat(64)],
    ['spellIds', [1, 2, 12, 4, 5]],
  ]) {
    const changed = { ...reference, context: { ...reference.context, [key]: value } }
    assert.throws(() => compareRuns(bridge, changed), new RegExp('Unmatched condition: ' + key))
  }
})

test('rejects same-origin runs, reordered equal-time casts and differing right-hand outcomes', () => {
  const { bridge, reference } = records()
  assert.throws(() => compareRuns(bridge, bridge), /independently collected/)
  assert.throws(() => compareRuns(bridge, { ...reference, source: '' }), /Describe the independent/)
  assert.throws(() => compareRuns(bridge, { ...reference,
    trace: [bridge.trace[0], bridge.trace[2], bridge.trace[1], bridge.trace[3]] }), /Unmatched trace/)
  reference.samples[1].Accepted = false
  assert.throws(() => compareRuns(bridge, reference), /Trace never cast a spell/)
  reference.samples[2].Accepted = true
  assert.throws(() => compareRuns(bridge, reference), /Mismatch at input 1 · Accepted/)
})

test('rejects incomplete samples, inconsistent damage and numeric differences', () => {
  const { bridge, reference } = records()
  const last = reference.samples.at(-1)
  last.SpellDamage[2] = 210
  assert.throws(() => compareRuns(bridge, reference), /spell damage sum differs/)
  last.Damage = 210
  assert.throws(() => compareRuns(bridge, reference), /Mismatch at input 3 · Damage/)
  delete last.Stats.ShadowPower
  assert.throws(() => compareRuns(bridge, reference), /Missing ShadowPower/)
  reference.samples.pop()
  assert.throws(() => compareRuns(bridge, reference), /one snapshot per input/)
})
