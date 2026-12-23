# Combat and asset compatibility

## Mind Blast and WoWSims

- The reference is WoWSims Forever revision `262e1ca` and the five rank
  records matched to Forever `1.60.1.71427`, push `115123`. The installed
  client reports `1.60.1.71619`. Match the build and hotfix before treating
  the numbers as a comparison. See [rank data and formulas](rank-training.md).
- At level 60 with zero effective Shadow power, the pinned Rank 9 raw mean
  is 490.2. Floating text rounded it to 490. At the same level with 250
  effective Shadow power the raw mean is approximately 597.45 before
  outcomes and modifiers. Tests cover both formula cases. Free and timed
  practice use an already-resolved Shadow power input, fixed learned ranks
  and a deterministic mean. They do not calculate a full loadout or roll outcomes.
- The [bridge source](../bridge/README.md) uses the fixed profile and reads the
  pinned engine's cumulative resolved damage for the five tracked ranks.
  Same-poll deltas can group effects. Other actions, effects and pets can
  contribute to a full simulation. The bridge does not yet apply arena movement
  or range to engine casts.
- Match revision, client build and hotfix, level, stats, gear, talents, buffs,
  target and encounter options before comparing. For exact replay, match
  each timed input, the end boundary, seed, RNG mode and draw order. Compare
  acceptance and per-spell damage. For independent rolls, compare distributions
  across many seeds. Leave results ungraded until matched runs exist.
- The real local WASM smoke test passed. The pinned WASM and separately
  driven native WoWSims core agreed on all 13 trace samples, including Rank 9
  Mind Blast damage of 1160.32132802189 with the fixed level 60 caster against
  the level 63 target. Starting spell power was 701 plus 130 additional
  Shadow power. The installed 1.60.1.71619 client remains unmatched.
  See the [reproduction and scope](../bridge/README.md).

## Reference projects and assets

- [Azeroth Survivors RE](https://github.com/OutThisLife/azeroth-survivors-re)
  is a separate local build from the Aethus browser game. Its Rust/Bevy
  runtime targets WoW 1.12.1 and handles game data separately from application
  code. It is a useful reference for selecting class presentation separately
  from the simulation. Our TypeScript/WebGL trainer targets Forever behavior.
- [wow.export](https://github.com/Kruithne/wow.export) documents model and
  terrain capabilities. [Release 0.2.20](https://github.com/Kruithne/wow.export/releases/tag/0.2.20)
  adds documented Forever support. The supplied Human Priest export has
  played in the local game. The [appearance pipeline](gear-pipeline.md)
  records coverage and the still-unverified Whitemane integration.
- The class selects its avatar in the title preview and arena. The private
  Human Priest pack runs in development and the static build uses original
  procedural geometry. See the [browser engine evaluation](engine-evaluation.md)
  for a way to compare an established engine with the current renderer.
- The [local audio manifest](local-audio.md) records supplied clips,
  provisional spell mappings and original footsteps.
