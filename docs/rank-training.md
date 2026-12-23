# Shadow Priest · local rank training

This is a manual, deterministic **raw-damage exercise**. Free practice and timed
rotation use these data. The default profile is level 60 with zero Shadow power,
so its raw estimate is also its base estimate. Priority prompts and the
optional full-profile WoWSims bridge use separate state.

## Evidence and limits

The local profile and bridge already pin WoWSims Forever
[262e1ca](https://github.com/wowsims/forever/tree/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def).
For the five spells below, the generated records at that revision match the
records in [the 1.60.1.71427 update, hotfix push 115123](https://github.com/wowsims/forever/commit/e3951345c8c8f8e51eab5790a3c9e28683d6c2dd).
The installed client's file version was **1.60.1.71542** on December 22, 2026.
No client logs or character data were inspected. Hotfixes, actual character
stats and live results on that version remain unverified.

The [Priest rank ladders](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/priest/spell_data_auto_gen.go#L164-L248)
and [level 60 constant](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/constants.go#L9) give the reference ranks.
Each spell name links to its complete generated row. Times here are seconds.
A dash means no such field on this row. Coefficients are rounded for display.

| Spell | ID | Rank | Learn level | Range (yd) | Base effect | SP coefficient | Cast / channel | Period × ticks | Cooldown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| [Shadow Word: Pain](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/spells_auto_gen.go#L7857) | 10894 | 8 | 58 | 30 | 127 | 0.2 | instant | 3 × 6 | — |
| [Devouring Plague](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/spells_auto_gen.go#L16582) | 19280 | 6 | 60 | 30 | 106 | 0.1 | instant | 3 × 8 | 24 |
| [Mind Blast](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/spells_auto_gen.go#L7973) | 10947 | 9 | 58 | 30 | 485 + level gain | 0.429 | 1.5 cast | — | 8 |
| [Shadow Word: Death](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/spells_auto_gen.go#L38514) | 1309636 | 4 | 56 | 30 | 448 + level gain | 0.429 | instant | — | 18 |
| [Mind Flay](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/spells_auto_gen.go#L16200) | 18807 | 6 | 60 | 20 | 130 | 0.167 | 3 channel | 1 × 3 | — |

All five rows carry a 1.5 s base global cooldown. See [cast setup](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/resolve_spell.go#L402-L424),
[hardcast completion](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/cast.go#L134-L152) and
[periodic configuration](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/resolve_aura.go#L72-L88).
The trainer starts the global lock on input, Blast's cooldown on completion
and an instant's cooldown on application. Periodic rows deal the base effect
once per full period. A new application replaces its own schedule. The
channel occupies the caster until it ends or is interrupted. No queue.
These timings exclude all haste, cooldown talents, procs and latency.

## What the meter computes

[Base level scaling](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/effect.go#L49-L109)
uses the difference from the effect's base level, capped by its maximum
level where present, with a floor of zero levels gained. Each row here has
the same base and learn level. The trainer uses the
[mean before bonus damage](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spelldata/effect.go#L143-L169)
instead of rolling. Blast gains 2.6 per level above 58 through 63, yielding
about 490.2 at level 60. Death gains 2.5 per level above 56 through 61,
yielding 458. The three periodic rows have no per-level gain.
Floating text rounds each event. Totals retain fractional base effects.

With an explicit static profile, the raw estimate for one direct hit or
periodic tick is `meanAt(level) + coefficient × effective Shadow power`.
WoWSims adds effective bonus damage at the effect's coefficient in its
[direct and periodic calculations](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spell_result.go#L449-L495).
The trainer keeps the full generated coefficient for each row. For a direct
spell it evaluates the mean of the base damage and takes the power roll at
its mean. For a periodic effect the coefficient is per tick. The input is
an already-resolved, constant bonus damage value. It does not resolve gear,
intellect, Shadow-specific modifiers or a changing buff state into stats.
The exercise accepts integer levels 1–60 and finite nonnegative Shadow
power. Below a supported rank's learn level it rejects that rank. Lower
ranks are outside the five-row exercise.

Base DPS divides the sum of completed direct effects and periodic ticks by
elapsed active seconds since the first accepted spell. The display waits for
one elapsed second. Time includes gaps between actions. Opening the game menu
or backpack pauses the exercise. Background time otherwise counts. Effects
due exactly at the deadline count, while requests at or after it do not.
The target is a practice dummy. These values assume effects connect and omit
defenses. They do not predict full-loadout DPS. The 800 DPS example is a
design discussion only. It is neither a scoring threshold nor a multiplier.

The arena uses one simulated yard per horizontal unit, center to center.
Movement and jumping interrupt hardcasts and channels in the positioning
exercise. This is a training constraint, informed by the
[sim's casting restrictions](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/cast.go#L234-L236) and historical
[clipping observations](shadow-priest.md). Exact live interruption, movement
grace and range conventions are unverified. No spell is chosen for the player.
Wand and melee auto-attacks remain a separate visual counter and never feed
spell DPS.

## What a full damage or reference model still needs

The [Priest actions](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/priest/priest.go#L126-L164) distinguish direct
magic hit/crit from a periodic application that must land. The [damage pipeline](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/core/spell_result.go#L429-L545)
incorporates coefficient-scaled bonus damage, attacker and target modifiers,
resistances and outcomes. Each tick may require its own rules.
[Improved Mind Flay](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/priest/mind_flay.go) can ramp per tick.
[Plague](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/priest/devouring_plague.go) can leech.
[Death](https://github.com/wowsims/forever/blob/262e1ca1ebcdb3a54d3c3b2c10f4478accab5def/sim/priest/shadow_word_death.go) has backlash. The local base
exercise excludes these, gear, talents, resource costs, regeneration, buffs,
crit, miss, resistances, debuffs, clipping benefits and item effects. This
conditional raw estimate is no substitute for realized damage or expected DPS.

The formula tests use constants calculated from the generated effects.
They cover level boundaries, a fixed 250 Shadow power case and a five-action
manual replay at different clock cadences. This checks the implemented
formula and schedule without relying on random draws. Comparing realized
damage to WoWSims requires matching its build, actor level and stats, gear,
talents, buffs, defender state, input timestamps and event ordering. A
single trace comparison requires the same random stream and draw order.
Without shared random streams, compare repeated runs over a recorded seed
set using outcome rates and distributions by spell. Comparing one random
trace to the trainer's pre-outcome mean would put different quantities side
by side.

For a fair comparison, retain the [original export](references/candidate.url.txt),
[rotation](references/auto-shadow.siml) and [evidence checklist](shadow-priest.md).
First validate spell ranks, loadout, buffs, target, pull and combat timeline on
the same game build. Then produce independent, repeated WoWSims runs for
each 60/120/180 second duration under matching assumptions and record the
revision, input identity, event definitions, seeds and distribution. Compare
identical manual traces with those rules before surfacing an expected range.
The current Go adapter reports accepted casts, resources and occupancy, not
target damage. No matching benchmark or grading rule exists yet.

See the [WoWSims license](references/WoWSims-LICENSE.txt). No game database,
client asset pack or runtime binary was added as part of this research.
