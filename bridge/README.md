# Continuous casting prototype

Choose **WoWSims preset · Beta** on character select and choose a duration.
Enter the 3D arena, target the dummy, then use 1–5 or the hotbar. The first
accepted cast starts the clock. The menu and backpack pause the exercise.
Returning to the title discards the run. A busy browser can delay input.

## Tested engine boundary

Pinned source [wowsims/forever 262e1ca](https://github.com/wowsims/forever/tree/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def).
The official web runtime tested separately exposed raidSimJson but lacked
step, trySpell and needsInput. Its uncompressed SHA-256 was
`9cbe84927f591388e3ce3c28ac53dab354ab8074331a86513bca453bfa58abde`.
The site's revision was unknown. The [native wrapper](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/lib/library.go)
shows how to drive the [Go event loop](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/sim.go).
This project compiles its own narrow JS entry point against that core.

- Decompress and verify the [original candidate](../docs/references/candidate.url.txt).
  Preserve the entire player including talents, options, equipment, professions
  and consumes. Use the exported raid and party buffs, debuffs, target and zone.
  Only the encounter duration and variation change. Initialize an empty rotation
  so the player controls casts. There is no automated opener. Use seed 1 for replay.
- Use interactive mode, one simulation per round and a low-priority marker
  at each requested time. Process engine events through that marker. Select
  the highest registered rank for each of five Priest spell masks. Ask the
  engine CanCast and Cast. A successful request is a cast start, not proof
  of a landed hit. Reject requests during a running cast or channel and at
  the deadline. No queue, intentional clips, spell batching emulation or
  network latency model. The engine handles mana, health, effects and cooldowns.
- Sum cast/channel time over event intervals and separately sum its union
  with the engine action lock. WoWSims may extend its GCD timer to the end
  of a cast. The unlocked remainder includes resource stalls. These are
  descriptive metrics, never a penalty or grade.
- Compare accepted attempts only where one of the four consecutive
  [Auto Shadow rows](../docs/references/auto-shadow.siml) is eligible immediately
  before the input. Ignore active Pain/Plague and actions the engine disallows.
  The comparison excludes earlier priorities like cooldowns, later priorities
  like channel sequences, and intentional waits. It cannot establish optimality.
- The target is stationary. The dragon and cast effects are visual feedback. No assessment
  of teamwork, general reaction skill or other classes is implied.
- Keep the original drill independent. Never synthesize fallback mechanics
  if the bridge fails. The current prototype runs on the main thread and keeps
  one session in memory. Validate perf, long-run replay, health/death handling,
  clipping and the unresolved [game evidence](../docs/shadow-priest.md) before
  adding benchmark comparisons.

## Reproduction

Generated binaries live in ignored public/engine. Building only the npm app
does not create them. For the standalone playtest, use the supplied HTML
directly. A new checkout needs a bridge build for continuous mode.

Use the pinned source in a separate build directory, Go 1.27.3, protoc
33.5 and protoc-gen-go from google.golang.org/protobuf v1.36.12, plus
gzip. Obtain approval before fetching dependencies. With those tools already
available and PROTO_INCLUDE pointing at protoc's include folder, generate
bindings from the WoWSims root.

```sh
protoc -I=./proto -I="$PROTO_INCLUDE" \
  --go_opt=Mgoogle/protobuf/descriptor.proto=google.golang.org/protobuf/types/descriptorpb \
  --go_out=./sim/core ./proto/*.proto
```

From this repository with the approved dependencies present, run

```sh
bash bridge/build.sh "$WOWSIMS_SOURCE"
node bridge/smoke.mjs
npm run lint
npm test
npm run build
python3 bridge/offline.py ../Proving-Grounds.html
```

The smoke test exercises the real WASM. It compares alternate openers,
channels and cast locks, repeated input, health, resource use, expiration,
all three deadlines, deterministic restart and rejected profile changes.

## Matched-run comparison

The example [replay spec](replay.spec.example.json) records a 60-second
manual trace, seed 1, the pinned candidate profile and the five selected
spell ranks. Its build and hotfix match the sourced rank rows. The full
profile, buffs and target have yet to be independently verified for that
build. The current installed client, 1.60.1.71619, has a different build.
Upstream has also [advanced Priest data to hotfix 115252](https://github.com/wowsims/forever/commit/440d90f)
and [updated cast-speed and consumable effects](https://github.com/wowsims/forever/commit/6ac17e1)
since the pin. Use build evidence for the entire test configuration.

```sh
npm test -- bridge/compare.test.mjs
node bridge/capture.mjs bridge/replay.spec.example.json > capture.json
bash bridge/reference.sh "$WOWSIMS_SOURCE" > upstream-reference.json
node bridge/compare.mjs capture.json upstream-reference.json
```

The capture reads the local engine and its generated `build-source.json`,
which records the revision and the hashes of both runtime files. It checks
the fixed decoded profile and the actual selected spell IDs. The capture
command writes its data to standard output so it can be kept locally.

The native recorder uses the official upstream engine at the same revision
and registers all classes through the upstream entry point. It submits the
whole trace to the upstream queue as low-priority actions. The arena bridge
instead accepts inputs one at a time through its JavaScript adapter. Both
reproduce the pinned settings, single target and normalized duration, with
standard RNG, one iteration and an empty player rotation. A slot of `-1`
samples the state without a cast. The ordinary WoWSims DPS page runs an APL.

Save the upstream result with `kind: "upstream-reference"`, `source` naming
the upstream revision and game data evidence, and `runner` describing how its
independent trace was driven. Use the same `context` and `trace` fields as the
spec and a `samples` array. Each sample uses the bridge field names for
timestamp, accepted action, player and target levels, stats, health, mana and
the five cumulative damage totals in slot order. Use the sum of those five
totals as `Damage`. The comparator requires exact provenance fields and
identical selected values. It cannot authenticate the claimed provenance or
certify another build, spell, RNG mode, encounter or full raid DPS.

### Verified on December 23, 2026

The real interactive WASM smoke test and the native comparison passed.
The pinned engine was built with Go 1.27.3, protoc 33.5 and protoc-gen-go
1.36.12. All 13 samples of the example matched exactly at level 60 against
the level 63 target for the fixed profile. Starting stats were 386 Intellect,
219 Spirit, 701 spell power and 130 additional Shadow power. Mind Blast
started at 4.500 seconds and contributed **1160.32132802189** damage by the
7.500-second sample. The five selected ranks totaled **10606.6649108422**
damage over 60 seconds. This validates the arena adapter for that trace
against a native driver of the same pinned core. It does not validate
other traces, live Forever 1.60.1.71619 or the base-damage estimate.

The public [WoWSims runtime](https://wowsims.com/forever/version.json) reported
a different revision, `4286fefb720f6126b3967cee764faec8e0b747af`. Its paired
worker and WASM initialized locally and exposed `computeStatsJson` and
`raidSimJson`. They did not expose the timed spell stepping functions.
That served build was inspected for compatibility. Its damage was not
compared to the pinned arena bridge.

## Offline packaging

The offline packager expects a single JS/CSS entry, embeds the runtime
and license notices, and does not publish anything. For private evaluation
only. Review database and third-party asset rights before redistribution.
