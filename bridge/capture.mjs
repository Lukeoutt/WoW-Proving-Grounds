import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { argv, stdout } from 'node:process'
import { URL } from 'node:url'
import { gunzipSync, inflateSync } from 'node:zlib'
import { validateSpec } from './compare.mjs'

const dir = new URL('../public/engine/', import.meta.url)
const files = ['wasm_exec.js', 'player.gz', 'build-source.json']
const missing = files.filter(name => !existsSync(new URL(name, dir)))
assert.deepEqual(missing, [], 'Missing bridge inputs: ' + missing.join(', '))

assert.ok(argv[2], 'Usage: node bridge/capture.mjs SPEC.json')
const spec = JSON.parse(readFileSync(argv[2], 'utf8'))
validateSpec(spec)
const { context, trace } = spec
const build = JSON.parse(readFileSync(new URL('build-source.json', dir), 'utf8'))
assert.equal(context.engineRevision, build.engineRevision, 'Bridge engine revision differs from the requested comparison')
assert.equal(context.seed, 1, 'The current bridge fixes the seed to 1')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const profile = readFileSync(new URL('../docs/references/candidate.url.txt', import.meta.url), 'utf8').trim().split('#')[1]
assert.equal(context.profileSha256, hash(inflateSync(Buffer.from(profile, 'base64'))), 'Fixed profile digest differs')
const wasm = readFileSync(new URL('player.gz', dir))
assert.equal(hash(wasm), build.playerSha256, 'Bridge artifact changed since it was built')
const loader = new URL('wasm_exec.js', dir)
assert.equal(hash(readFileSync(loader)), build.loaderSha256, 'Go loader changed since it was copied')

await import(loader.href)
const runtime = new globalThis.Go()
const { instance } = await globalThis.WebAssembly.instantiate(gunzipSync(wasm), runtime.importObject)
void runtime.run(instance)
const step = globalThis.shadowStep
assert.equal(typeof step, 'function', 'The runtime did not register the interactive bridge')
assert.equal(step(profile, context.durationMs / 1000), 'ready')
const samples = trace.map(([at, slot]) => JSON.parse(step(at, slot)))
assert.deepEqual(samples[0].Buttons.map(button => button.ID), context.spellIds, 'Bridge rank IDs differ from the requested comparison')
stdout.write(JSON.stringify({ kind: 'bridge-capture', build, context, trace, samples }, null, 2) + '\n')
