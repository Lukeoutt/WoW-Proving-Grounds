// Run from the project root after building the interactive WASM bridge.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import '../public/engine/wasm_exec.js'

const profile = readFileSync('docs/references/candidate.url.txt', 'utf8').trim().split('#')[1]
const runtime = new globalThis.Go()
const { instance } = await globalThis.WebAssembly.instantiate(
  gunzipSync(readFileSync('public/engine/player.gz')), runtime.importObject,
)
void runtime.run(instance)
const step = globalThis.shadowStep
function reset(seconds = 60) {
  assert.equal(step(profile, seconds), 'ready')
}
function input(ms, slot = -1) {
  const raw = step(ms, slot)
  assert.ok(raw.startsWith('{'), raw)
  return JSON.parse(raw)
}

assert.notEqual(step('bad-profile', 60), 'ready')
assert.notEqual(step(profile, 90), 'ready')
reset()
const initial = input(0)
assert.equal(initial.Buttons.length, 5)
assert.ok(initial.MaxMana > 0)
assert.equal(new Set(initial.Buttons.map(b => b.ID)).size, 5)
assert.equal(initial.Level, 60)
assert.ok(Number.isInteger(initial.TargetLevel) && initial.TargetLevel > 0)
assert.ok(initial.Stats.Intellect > 0 && initial.Stats.Spirit > 0)
assert.ok(Number.isFinite(initial.Stats.SpellPower) && Number.isFinite(initial.Stats.ShadowPower))
assert.equal(initial.Damage, 0)
assert.deepEqual(initial.SpellDamage, [0, 0, 0, 0, 0])
for (const index of [0, 1, 2, 3, 4]) {
  reset()
  const cast = input(0, index)
  assert.ok(cast.Accepted, JSON.stringify(cast))
  assert.ok(cast.GCD > 0)
  assert.equal(input(0, index).Accepted, false)
  if (index === 4) {
    assert.ok(cast.CastLeft > cast.GCD)
    assert.equal(input(cast.GCD, 2).Accepted, false)
    assert.equal(input(cast.CastLeft - 1, 2).Accepted, false)
  }
  const after = input(Math.max(cast.CastLeft, cast.GCD))
  assert.ok(after.Busy > 0)
  assert.ok(after.Casting <= after.Busy)
  if (index === 4) {
    assert.ok(after.Casting > 0)
    assert.equal(input(cast.CastLeft, 2).Accepted, true)
  }
  if (index === 3) assert.ok(cast.Health < initial.Health)
}
for (const seconds of [60, 120, 180]) {
  reset(seconds)
  assert.deepEqual(input(0), initial)
  assert.equal(input(1000).Busy, 0)
  const pain = input(1000, 0)
  assert.ok(pain.Accepted && pain.Mana < initial.Mana)
  const next = input(1000 + pain.GCD)
  assert.ok(next.Buttons[0].Active > 0)
  assert.ok(input(next.At, 2).Accepted)
  const end = input(seconds * 1000, 0)
  assert.equal(end.Accepted, false)
  assert.equal(end.At, seconds * 1000)
  assert.ok(end.Buttons.every(b => !b.Ready))
  assert.ok(end.Casting > 0 && end.Busy > end.Casting)
  assert.equal(end.Buttons[0].Active, 0)
}
reset()
const branchA = input(1000, 0)
assert.equal(branchA.SpellDamage[0], 0, 'Pain application does not deal its periodic damage immediately')
const firstTick = input(5000)
assert.ok(firstTick.SpellDamage[0] > 0, 'the fixed-seed Pain opener produces a resolved tick')
assert.ok(firstTick.SpellDamage.slice(1).every(damage => damage === 0))
reset()
const branchB = input(0, 2)
assert.notDeepEqual(branchA.Buttons, branchB.Buttons)
assert.notEqual(branchA.CastLeft, branchB.CastLeft)
assert.equal(branchB.SpellDamage[2], 0, 'Mind Blast does not deal damage before the hardcast completes')
const rejected = input(0, 3)
assert.equal(rejected.Accepted, false)
assert.deepEqual(rejected.SpellDamage, branchB.SpellDamage)

// Compare the exact same scripted inputs with the bridge's fixed seed, not a
// simulated average or a custom approximation. Replays include idle reads
// and casts so both immediate and delayed effects are observed.
const trace = [[0, 0], [3000], [4500, 2], [4500, 3], [7500], [9000, 4],
  [11200], [14000, 1], [16000], [18500, 3], [29000], [60000]]
function replayTrace() {
  reset()
  let previous = 0
  return trace.map(([at, slot]) => {
    const snapshot = input(at, slot)
    assert.equal(snapshot.At, at)
    assert.equal(snapshot.SpellDamage.length, 5)
    assert.ok(snapshot.SpellDamage.every(amount => Number.isFinite(amount) && amount >= 0))
    assert.equal(snapshot.Damage, snapshot.SpellDamage.reduce((sum, amount) => sum + amount, 0))
    assert.ok(snapshot.Damage >= previous, 'selected spell damage is cumulative')
    previous = snapshot.Damage
    return snapshot
  })
}
const replay = replayTrace()
assert.equal(replay[3].Accepted, false)
assert.deepEqual(replay[3].SpellDamage, replay[2].SpellDamage)
assert.ok(replay.at(-1).Damage > 0)
assert.deepEqual(replayTrace(), replay)
assert.equal(step(-1, -1), 'invalid clock')
