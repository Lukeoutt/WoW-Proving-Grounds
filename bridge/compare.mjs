import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { argv, stdout } from 'node:process'

const contextFields = ['engineRevision', 'gameBuild', 'hotfixPush', 'profileSha256',
  'durationMs', 'seed', 'rng', 'scenario', 'spellIds']
const runMetrics = ['At', 'Accepted', 'Level', 'TargetLevel', 'Stats', 'Mana', 'MaxMana',
  'Health', 'MaxHealth', 'Damage', 'SpellDamage']

export function validateSpec({ context, trace }) {
  assert.match(context.engineRevision, /^[0-9a-f]{40}$/, 'Use the full WoWSims revision')
  assert.match(context.gameBuild, /^1\.60\.\d+\.\d+$/, 'Record the Forever build')
  assert.ok(Number.isInteger(context.hotfixPush) && context.hotfixPush > 0, 'Record the hotfix push')
  assert.match(context.profileSha256, /^[0-9a-f]{64}$/, 'Record the original profile digest')
  assert.ok([60000, 120000, 180000].includes(context.durationMs), 'Unsupported trial length')
  assert.ok(Number.isSafeInteger(context.seed) && context.seed > 0, 'Record the RNG seed')
  assert.equal(context.rng, 'standard', 'Exact comparison uses standard RNG, without per-label test mode')
  assert.equal(context.scenario, 'fixed-profile-timed-manual', 'Record the same profile and encounter normalization')
  assert.ok(Array.isArray(context.spellIds) && new Set(context.spellIds).size === 5 &&
    context.spellIds.length === 5 && context.spellIds.every(id => Number.isInteger(id) && id > 0),
  'Record the five rank IDs in slot order')
  assert.ok(Array.isArray(trace) && trace.length > 1, 'Record one timestamped trace')
  let previous = -1
  for (const entry of trace) {
    assert.ok(Array.isArray(entry) && entry.length === 2, 'Expected a timestamp and slot per input')
    const [at, slot] = entry
    assert.ok(Number.isInteger(at) && at >= 0 && at >= previous && at <= context.durationMs, 'Invalid trace timestamp')
    assert.ok(at === context.durationMs ? slot === -1 : Number.isInteger(slot) && slot >= -1 && slot < 5, 'Invalid trace action')
    previous = at
  }
  assert.deepEqual(trace[0], [0, -1], 'Start by sampling the initial state')
  assert.deepEqual(trace.at(-1), [context.durationMs, -1], 'End by sampling at the deadline')
  assert.ok(trace.some(([, slot]) => slot >= 0), 'Include at least one attempted cast')
}

function validTelemetry(sample, at, index) {
  assert.equal(sample.At, at, 'Unexpected snapshot time at input ' + index)
  for (const key of ['Level', 'TargetLevel']) {
    assert.ok(Number.isInteger(sample[key]) && sample[key] > 0, 'Missing level at input ' + index)
  }
  assert.ok(typeof sample.Accepted === 'boolean', 'Missing acceptance at input ' + index)
  for (const key of ['Mana', 'MaxMana', 'Health', 'MaxHealth', 'Damage']) {
    assert.ok(Number.isFinite(sample[key]) && sample[key] >= 0, 'Invalid ' + key + ' at input ' + index)
  }
  for (const key of ['Intellect', 'Spirit', 'SpellPower', 'ShadowPower']) {
    assert.ok(Number.isFinite(sample.Stats?.[key]), 'Missing ' + key + ' at input ' + index)
  }
  assert.ok(sample.SpellDamage?.length === 5 && sample.SpellDamage.every(n => Number.isFinite(n) && n >= 0),
    'Missing selected spell damage at input ' + index)
  assert.equal(sample.Damage, sample.SpellDamage.reduce((total, damage) => total + damage, 0),
    'Selected spell damage sum differs at input ' + index)
}

export function compareRuns(bridge, reference) {
  assert.equal(bridge.kind, 'bridge-capture', 'First input must be a bridge capture')
  assert.equal(reference.kind, 'upstream-reference', 'Expected an independently collected upstream reference')
  assert.ok(typeof reference.source === 'string' && reference.source.trim() !== '' &&
    typeof reference.runner === 'string' && reference.runner.trim() !== '',
  'Describe the independent WoWSims source and runner')
  validateSpec(bridge)
  validateSpec(reference)
  for (const field of contextFields) {
    assert.deepEqual(bridge.context[field], reference.context[field], 'Unmatched condition: ' + field)
  }
  assert.deepEqual(bridge.trace, reference.trace, 'Unmatched trace, including same-timestamp input order')
  for (const run of [bridge, reference]) {
    assert.equal(run.samples?.length, run.trace.length, 'Expected one snapshot per input')
    run.samples.forEach((sample, i) => validTelemetry(sample, run.trace[i][0], i))
    assert.ok(run.samples.some(sample => sample.Accepted), 'Trace never cast a spell')
    assert.ok(run.samples.at(-1).Damage > 0, 'Trace has no resolved spell damage')
  }
  bridge.samples.forEach((sample, i) => {
    for (const metric of runMetrics) {
      assert.deepEqual(sample[metric], reference.samples[i][metric], 'Mismatch at input ' + i + ' · ' + metric)
    }
  })
  return { samples: bridge.samples.length, damage: bridge.samples.at(-1).Damage }
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  const [, , capturePath, referencePath] = argv
  assert.ok(capturePath && referencePath, 'Usage: node bridge/compare.mjs CAPTURE.json REFERENCE.json')
  const read = path => JSON.parse(readFileSync(path, 'utf8'))
  const result = compareRuns(read(capturePath), read(referencePath))
  stdout.write('Matched supplied snapshots: ' + result.samples + ' · Selected spell damage: ' + result.damage + '\n')
}
