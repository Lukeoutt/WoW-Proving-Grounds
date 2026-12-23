# Roadmap

## 1. Project foundation — implemented locally

TypeScript, lint, tests and a manual Pages workflow. A character selection
screen now leads directly into the 3D trainer.

## 2. Verify the trial specification — in progress

The [evidence notes](docs/shadow-priest.md) preserve the candidate profile,
talents and Auto Shadow rotation. A timed keyboard and mouse drill covers
four priority decisions. Full combat and benchmark validation remain open.

Identify the target WoW Forever build and accepted documentation or captured
observations. Record sources, version, reproduction steps and unknowns for
the predetermined loadout, available actions, timing, resource behavior,
damage calculations and target conditions. Review discrepancies before
implementing affected rules. Treat examples and standard Classic behavior
as unverified.

## 3. Make one trial playable — experimental bridge available

An [interactive five-spell prototype](bridge/README.md) runs the pinned
WoWSims Go core with the candidate profile. It reports descriptive input
and occupancy metrics. Live-game validation in Phase 2 remains open.

- Implement a deterministic, tested combat timeline with verified Shadow
  Priest rules and a fixed loadout.
- Add a stationary target and a choice of 60, 120 or 180 seconds. Test the
  start, end boundary and clean restart for every duration.
- Connect keyboard and mouse input to the same actions. Show remaining time
  and trial results. Keep results unscored while validation is pending.

## 4. Validate performance assessment and release the MVP

Record the WoWSims revision, configuration and output for each matching
duration. Compare its assumptions and results with verified WoW Forever
mechanics and observations under equivalent conditions. Document discrepancies
and obtain agreement on acceptable variance and the pass/fail rule.
Only enable pass/fail for validated matches. Test missing, incompatible and
stale data, then verify a full trial and replay with both input methods.

## Integrated 3D trainer — local prototype

Starfall Court supports movement, camera controls, targeting and melee swings.
The hotbar sends manual spell input to the [base-rank exercise](docs/rank-training.md),
priority prompts or optional Go bridge. Sessions remain unscored. Bindings,
turn speed, read-only talents and the fixed backpack are accessible in-game.
The [arena UI](docs/hud-art.md) now pairs movable spells with fixed key slots,
target effect timers, separate cast and channel displays and a north-up map.
Tab filters by camera view and leaves the camera and character direction
alone. The visible-enemy selector has forward and reverse cycling tests with
multiple candidates. The playable arena still contains one practice dummy.
The camera-based ranking is a trainer convention. The exact Forever target
priority and combat filters remain unverified.
The next live check should cover dragging, cast feedback and map rotation at
desktop and compact sizes. The priority exercise shows the next choice and
the live match count after each response.
The health placeholders have no combat rules. Validate the newer client build,
gear and buffs before considering an expected DPS range. Additional classes,
talent editing, direct item import, named encounters and group networking
remain outside this slice.

The character screen accepts level and effective Shadow power for the base
exercise. The optional preset bridge has selected-rank damage telemetry in
source. The current snapshot lacks its compiled engine. See the
[combat and asset compatibility notes](docs/combat-and-asset-compatibility.md)
for matching conditions and the models, maps and sounds review.

## Later expansion

Add classes and specializations, role-specific assessments for tanking and
healing, and boss encounters with their own mechanics and objectives.

Measure casting uptime only after a verified action timeline can distinguish
avoidable gaps from required downtime. Use later scenarios for reaction to
unexpected cues, broader game knowledge, game sense, communication, teamwork
and individual responsibilities. For example, reward preventing a wipe even
when the required action reduces personal DPS. These scenarios can follow the
first solo trial. Cross-class damage rankings are outside its scope.
