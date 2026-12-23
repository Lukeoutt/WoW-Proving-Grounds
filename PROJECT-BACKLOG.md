# Project backlog

[GitHub issues](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues) track work.
Use the [project checklist](PROJECT-CHECKLIST.md) for evidence and [roadmap](ROADMAP.md)
for scope. Keep the current playtest available while pursuing one active item
and one review item. Change an issue's status when its completion check passes
or a specific blocker changes. Keep private captures and exports local.

| Priority | Task | State | Next action or completion check |
| --- | --- | --- | --- |
| P0 | [Run the WoWSims hook](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/1) | Ready for playtest | The pinned WASM smoke test passed and the native upstream trace matched all 13 samples. Start a manual arena run and verify the engine-backed HUD and spell input. |
| P0 | [Match Mind Blast damage](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/2) | Simulator trace verified | Rank 9 resolved for 1160.32132802189 in the fixed trace. Compare actual game observations from the pinned build with equivalent conditions and outcome groups. |
| P1 | [Movement and frame pacing](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/5) | Ready for playtest | Review W, backpedal, jump and landing with frame pacing visible. Record the median, p95 and long frames during idle, movement and spells. |
| P1 | [Settings and minimap](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/6) | Ready for playtest | Validate all supported panes, both key slots, minimap zoom and saved settings at desktop and compact sizes. The secondary Forward bind has passed a live check. |
| P1 | [Equip different item appearances](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/3) | Partial | A same-body second composed outfit is needed. Equip it in the Backpack and verify the changed item while the run and other gear stay intact. [Pipeline](docs/gear-pipeline.md) |
| P1 | [Whitemane Priest appearance](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/4) | Ready for NPC preview | The head, both shoulders, tabard and trousers are resolved from Extra 655. Preview and export display 2043 in wow.export, then verify the glTF and clips before changing the playable Priest. |
| P2 | [Public source upload review](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues/7) | In review | Confirm commit, exact staged manifest and clean production build. Public issues are live. Code upload is a separate step. |

**Deferred.** A broader roster, full equipment coverage and new maps follow the
first reliable Priest outfit and combat baseline. Follow the
[engine evaluation](docs/engine-evaluation.md) for a Babylon.js comparison
after approval, with the current playtest as the baseline.
