# Browser engine evaluation

Keep React and Vite for the title, hotbar, settings and static build. The
current 3D renderer is custom WebGL 2. The recommended first comparison is
**Babylon.js** with `@babylonjs/core` and `@babylonjs/loaders` from npm, on a
separate local branch after approval. Use its WebGL 2 path for the first
comparison. Keep the current playtest as the fallback.

## Current stack and evidence

- [package.json](../package.json) declares React, Vite and TypeScript.
  [App.tsx](../src/ui/App.tsx) runs the UI and preview.
  [view.ts](../src/arena/view.ts) opens the WebGL 2 context.
  [exportedAvatar.ts](../src/arena/exportedAvatar.ts) implements GPU skinning
  and plays prepared poses. The working game has no Rust renderer.
- [game.ts](../src/arena/game.ts) reads the input state through
  `requestAnimationFrame`, advances movement and draws the world before
  sending changed HUD values to React. [input.ts](../src/arena/input.ts)
  handles keyboard, mouse, targeting and focus loss. The fixed-profile
  [WoWSims bridge](../bridge/README.md) uses Go/WASM separately.
- The current renderer intentionally skips draws when idle. The frame
  monitor samples animation-frame callbacks, so it can miss intentional
  draw skips and cannot diagnose GPU stalls by itself. Active frame pacing
  and physical input-to-visible response have no measured browser baseline
  for the latest build. Walk and cast poses were seen in an earlier manual
  playtest. The newer stride and jump transitions still need review.
- Maintaining shaders, skinning, asset and texture lifetimes, context
  recovery and equipment attachments in-house becomes more expensive as
  the wardrobe and roster expand. An engine can own that rendering layer
  while the existing yard scale, combat rules and input behavior stay in TypeScript.

## Alternatives

| Candidate | Benefits | Cost for this game |
| --- | --- | --- |
| Babylon.js | Browser-first scene engine with glTF skins and animations, picking, a debugger and timing instrumentation. | Requires a scene adapter and a test of exported materials, blend transitions and attached gear. Keeps React, Vite, the combat code and the JS/WASM integration. [Loader](https://doc.babylonjs.com/features/featuresDeepDive/importers/glTF), [instrumentation](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/) |
| Three.js | Established renderer with glTF, skeletons, animation mixing and statistics. | A good renderer comparison, with more game-scene lifecycle and input coordination left to our code. [Animation system](https://threejs.org/manual/pages/animation-system.html), [renderer metrics](https://threejs.org/docs/pages/WebGLRenderer) |
| Rust and Bevy | Full engine, ECS, animation graphs, skinned glTF and browser WASM examples. A stronger candidate if desktop delivery or larger scenes become priorities. | New Rust/Cargo and WASM build, JS integration and browser target validation. Frame pacing still depends on browser and GPU behavior. Existing Vite UI and Go/WASM hook would need an adapter. [WebGL2 examples](https://bevy.org/examples/), [WebGPU examples](https://bevy.org/examples-webgpu/) |
| Godot | Full editor and engine for scene and animation authoring. | A larger UI and delivery change. Godot 4's browser export uses the WebGL 2 Compatibility renderer. [Web export requirements](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |

The [separate Azeroth Survivors RE build](https://github.com/OutThisLife/azeroth-survivors-re)
demonstrates a Rust/Bevy approach with a WoW 1.12.1 data path. Its asset
separation and data-driven scene composition are useful references. Its client
version and browser integration differ from our Forever game. The original
browser game's engine remains unverified.

## Comparison plan

1. Capture three runs of the same idle, move/turn, jump/land, cast and
   equipment-change sequence. Hold browser, device, resolution and render
   scale fixed. Record actual draw intervals and animation-frame intervals
   separately, p50/p95, frames over 33.3 ms, cold start, and frame timing from
   input receipt to first visible response. Record camera feel and transition
   quality with the same clips and route.
2. After approval, pin Babylon.js core and loader versions on a separate
   branch. Build a browser comparison with one arena, one animated Priest,
   one target and one attached item. Keep the existing simulation as the
   state source and use the same camera, collision and input rules. Load
   private assets only in the local comparison. Keep the default renderer
   and production asset policy intact.
3. Compare recorded traces and live play. Require the same movement distance,
   aiming, target selection, cast and cancel behavior and supported poses.
   Check hair and attachment alignment in idle, walk, jump and cast. Adopt
   the engine only if the supported browsers pass, responsiveness and active
   frame pacing hold up, and the adapter removes maintenance we currently own.
   If Babylon.js falls short, use the same scene and acceptance checks for a
   separate Bevy WebGL 2/WASM comparison before considering a larger port.

This plan adds no engine dependencies and changes no application behavior.
