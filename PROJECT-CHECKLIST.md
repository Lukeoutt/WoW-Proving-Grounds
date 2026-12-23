# WoW Proving Grounds project checklist

Reviewed December 23, 2026, against the current local Windows snapshot, project
discussion and existing docs. Use this file as a status index alongside the
[roadmap](ROADMAP.md), [controls](README.md) and [handoff](MORNING-HANDOFF.md).

**Project goal.** Build a focused 3D WoW Forever rotation trainer. Start with
one Shadow Priest manually practicing on a dummy in Starfall Court. Prioritize
Free practice, familiar combat feedback and a responsive third-person camera.
Keep the in-arena hotbar and player-controlled casting. Verify the human
Priest and class-specific model pipeline, starting with Whitemane.

**Status guide.** **Achieved** means the stated milestone has evidence.
**In progress** means some of its completion check remains. **Not started**
means the feature is absent. **Unverified** means the required observation or
comparison is missing. Update the status, date and evidence together after
each check. Link a test, build, playtest note or versioned source before
marking a row achieved.

## Established goals and milestones

| Milestone | Status | Evidence | Completion check |
| --- | --- | --- | --- |
| Local development baseline | **Achieved** | Lint, 127 tests across 20 files, strict TypeScript and the Vite production build passed on Dec 23. | Run lint, tests and build after application changes and record the results. |
| Manual rotation in one 3D arena | **Achieved** for the base exercise | [Session](src/classes/priest/session.test.ts) and [UI tests](src/ui/App.test.tsx) cover manual Free practice, the five spells and the shared arena. Timed rotation and priority prompts retain their separate mechanics in the same view. | Cast all five spells manually, finish a timed run and answer an in-arena priority prompt. Advancing time alone must never select an action. |
| Character and practice setup | **Achieved** at placeholder scope | The [title and arena UI](src/ui/App.test.tsx) cover the name, Priest/Shadow selection and preset backpack. [Controls](README.md) document settings, keybinds and camera speed. The talent build and gear are read-only. | Enter as the named Shadow Priest. Open talents, settings and backpack, remap a key and adjust camera speed. Unsupported options stay clearly labeled. |
| Movement, camera and visible targeting | **In progress** | [Input](src/arena/input.test.ts) and [targeting tests](src/arena/targeting.test.ts) cover cursor release, movement and camera-independent selection. Tab prefers visible targets with no snap. Cycling has multiple-candidate tests and the live court has one dummy. | In the browser, move, jump and auto-attack in range. Verify both camera buttons hide and restore the cursor on release, Escape and focus loss. Check that Tab skips an offscreen dummy and selects it in view without turning the player or camera. Check distance and range in simulated yards. |
| Readable combat HUD and settings | **In progress** | [UI tests](src/ui/App.test.tsx) cover cast bars, two binding slots, damage colors and private portraits and icons. The map tracks movement and zoom in [frame tests](src/arena/game.test.ts). | Check compact and desktop layouts in the browser, including portrait masks, cast and cooldown feedback, both bindings, and the map marker as you walk and zoom. |
| Five supplied spell icons in private playtest | **Achieved** at local integration scope | Five lossless PNG crops are present in the private art folder. [UI tests](src/ui/App.test.tsx) check that exact bytes load locally. The [handoff](MORNING-HANDOFF.md) records exclusion from the production build. | Confirm each image stays with its spell across hotbar reordering, casts and effects. Confirm the shared build uses original fallback art. |
| Loopback preview for live feedback | **In progress** | The current server answered HTTP 200 on `127.0.0.1:5173`. Saved browser permissions prevented live visual verification. | Open it in a permitted browser and record a dated playtest result on the current version. |
| Forever spell fidelity and honest damage | **In progress** | The [rank exercise](docs/rank-training.md) uses pinned data matched to Forever 1.60.1.71427. The installed client is now 1.60.1.71619. Tests cover static level and effective Shadow power. | Match the build and compare ranks, timings, resources, range and resolved damage against an independent WoWSims run. |
| Optional WoWSims preset in the arena | **In progress** | The real WASM smoke test passed and the pinned native core matched all 13 trace samples. See the [bridge results](bridge/README.md). | Finish a browser run with the matched preset and check that the live HUD reflects engine stats and damage. |
| Private sounds and Human Priest model | **In progress** | The supplied rigged male Priest has rendered in the title and arena. The user observed movement and a cast pose. [Sound tests](src/arena/sound.test.ts) cover cast phases, footsteps and pause/resume. | Verify the newer motion transitions in the browser and preview and export Whitemane's [resolved NPC appearance](docs/gear-pipeline.md). |
| Expected DPS benchmark and assessment | **Not started** for a usable benchmark | Reference data and assessment scaffolding exist. No matched reference DPS range or pass/fail rule is enabled. The fully buffed 800 DPS example was illustrative. | Match the live build, gear, buffs, target and duration. Record repeatable reference results and agree on a comparison method before scoring. |
| GitHub as shared source for cloud and local work | **In progress** | Local Git is initialized on main with the user-confirmed public origin. [Issues](https://github.com/Lukeoutt/WoW-Proving-Grounds/issues) track the backlog. | Review the eligible staged files and confirm cloud and local work start from the same approved revision. Keep private assets excluded. |

## Future proposals and open decisions

| Item | Status | Evidence and completion check |
| --- | --- | --- |
| Live multi-target practice | **Not started** | Discussed for future enemies. Once in scope, add a separate two-target drill and verify forward and reverse cycling in the browser. |
| Exact Forever target priority | **Unverified** | Current ordering is an arena convention. Compare with recorded Forever behavior on the agreed build before claiming parity. |
| More classes, editable talents, named encounters, networking and direct item import | **Not started** | Deferred in the [roadmap](ROADMAP.md) and discussion. Pick a specific slice and write its acceptance checks before expanding. |

- **Needs input.** Which Forever build and fixed loadout should be the
  reference for spell and DPS validation? Is using WoWSims as a reference
  sufficient for the first milestone, or should the playable bridge be required?
  Building the bridge is pending approval for its toolchain and dependencies.
- **One small next step.** Run one Free practice targeting check on the updated
  loopback preview. Turn away and press Tab, then turn back and press Tab.
  Record whether the dummy is skipped offscreen, selected in view and the
  camera stays put on both presses.
