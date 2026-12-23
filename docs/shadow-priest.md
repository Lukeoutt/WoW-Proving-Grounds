# Shadow Priest trial evidence · Phase 2

## What the drill measures

The project specifies one stationary target, the same fixed loadout, and exactly
60, 120 or 180 seconds. These are product choices. The practice round starts
on targeting and ignores inputs at or after the deadline. Returning to the
title discards a round. The browser can retain spell order, key bindings and camera speed.

The [supplied Auto Shadow rotation](references/auto-shadow.siml) comes from
[WoWSims Forever DPS Priest, Phase 1 Alpha](https://wowsims.com/forever/priest/dps/).
Its priority rows match the [pinned default](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/ui/specs/priest/dps/defaults.siml).
The drill isolates four adjacent rows. Assume all higher priorities have
been handled and all four actions are available except when Mind Blast is
marked unavailable. Check in order and stop at the first match.

| Displayed condition | Reference button |
| --- | --- |
| Pain missing | Shadow Word: Pain |
| Plague missing | Devouring Plague |
| Blast ready | Mind Blast |
| Otherwise | Shadow Word: Death |

These are synthetic, independent prompts. The next answer differs from the
last. No casts, damage, resources, cooldowns or aura durations are simulated.
The reference does not establish optimal play. The drill excludes prepull,
racials, items, mana decisions, channel management and talent interactions.
The full export retains those branches, including disabled comments.

Matches count agreement with these rows. Mean choice time uses the browser's
monotonic clock from start to first answer and between successive answers.
It includes rendering, reading, decision time and any background inactivity.
An unanswered final prompt contributes no sample. This cannot isolate reaction
time or measure casting uptime. The dragon acknowledges prompt input only.
Menus pause the exercise.

## Candidate fixed loadout

The user supplied the [complete candidate link](references/candidate.url.txt)
separately from the rotation. Keep this snapshot intact, including consumes,
buffs, debuffs, miscellaneous settings and gear. The [decoded summary](references/candidate-summary.json)
is partial and cannot replace the full profile. It represents a preset, not a
personal character. No gear optimization is required.

To reproduce, base64-decode the fragment, inflate with zlib and compare the
SHA-256 of the resulting 2,175 bytes with the summary. Read IndividualSimSettings
using the pinned [UI schema](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/proto/ui.proto),
[Player](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/proto/api.proto),
[rotation](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/proto/apl.proto)
and [encounter](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/proto/common.proto) definitions.
The original site revision is unknown. API version 5 is a serialization version.

- Player field 39 retains talents `00530200103-3-50042201251312051` exactly.
  Human, DPS Priest, 17 equipment entries including an empty slot. Field 44
  contains Auto mode only. Pin the separate SIML when replaying because Auto
  may change. A named item in a conditional action does not prove ownership.
- Encounter fields 1 and 2 encode 180 seconds with 5 seconds of variation.
  Field 6 has one Raid Target, ID 31146, level 63. Zone 16597 and area flags
  match the default Hyjal Summit settings. Confirm area bonuses and target
  behavior before adopting them. The [community gear search](https://github.com/vanities/shadow-guide/blob/f5370f5014725e2f3336a8d9c3b12d78a6f170db/README.md)
  uses WoWSims too, so it cannot independently validate the preset.
- For each length use [fixedEncounter](../src/benchmarks/candidate.ts) on
  normalized settings to override duration and zero variation, keeping the
  single target. No reference run has been executed. Confirm the same pull
  boundary for the export's negative-time actions and player controls.

## Forever evidence and remaining checks

The following sources are published analyses of Forever Warcraft Logs in
WoWSims revision `262e1ca1ebcdb3a54d3c3b2c10f4478accab5def`. Individual hotfixes
were not recorded. We reviewed the reports' analysis, without independently
replaying the raw logs. The original target build was unspecified. The
[separate base-rank exercise](rank-training.md) records its reference build
and limitations.

| Evidence | Supported observation | Limit |
| --- | --- | --- |
| [EV-0297](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/docs/evidence/EV-0297-soulrip-staff-and-prism-of-duality-procs.md#L70-L71), also rows 120–122 | Both item tables classify Mind Flay as channeled and Shadow Word: Pain application as instant on 1.60.1.71346 by date. | Only those classifications are available in the historical lookup. No item rates or tick model. |
| [EV-0162](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/docs/evidence/EV-0162-weakness-analyzer-charge-and-channels.md), 1.60.1.70938–70959 | Distinguishes periodic Mind Flay and Pain ticks from direct hits. | One Shadow priest in that sample. Verify item interactions again. |
| [EV-0255](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/docs/evidence/EV-0255-input-delay-and-channel-clip-delay.md), 1.60.1.71139 | Reports lost final ticks when another action cuts a channel short. | Observed player delays are unsuitable as enforced queue rules or grading thresholds. |

Next capture the game build, region, hotfix date, talent panel, spell ranks,
buffs, starting stats, target and zone together. Check each talent against the
export. Record timestamped cast requests, successes, aura changes, resource
changes, cooldowns and damage on that target. Repeat each action alone,
then refresh Pain before and after expiry, clip Mind Flay at each tick and
compare full channels. Check availability and cost of Plague and Death,
Blast readiness, global cooldown, queue behavior, regeneration, haste,
resists, crits and item procs. Compare with and without relevant modifiers.
Save anonymized fixtures with source, build and expected events before enabling
each rule. Resolve discrepancies instead of substituting Classic values.

## Interactive prototype update

The [custom WASM bridge](../bridge/README.md) now demonstrates direct casts
against one persistent simulation. The following investigation describes the
stock browser interface. The historical observations and remaining validation
requirements still apply.

## Original WoWSims integration decision

Use a pinned reference first. The [MIT license](references/WoWSims-LICENSE.txt)
permits use and modification with the copyright and permission notice retained
in copies or substantial portions. The [project README](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/README.md)
requests visible attribution, linked in the drill. Review separate assets and
third-party dependencies before redistributing a build.

The [Go WASM exports](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/wasm/main.go)
include stats, SIML parsing, automated raid simulation, progress and abort.
The [APL engine](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/apl.go)
selects actions internally. No public step-to-time, submit-player-cast or
resume-live-session interface was found in that surface. Async execution
alone does not provide interactive control.

For the next experiment, compare a scripted input trace against an automated
single run, using the same snapshot and explicit actions. Investigate a small
Go adapter exposing time advancement, state and attempted casts before writing
a parallel combat engine. A static site could host a worker and WASM bundle
if size, startup, deterministic replay and deployment paths prove acceptable.
No dependency was added. Keep grading disabled until each duration has matching
game evidence, simulator revision, settings, replay results and an agreed rule.
