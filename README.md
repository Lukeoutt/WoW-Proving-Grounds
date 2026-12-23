# WoW Proving Grounds

A local 3D rotation trainer for WoW Forever. Use a keyboard, mouse and WebGL 2.
Choose a name and enter Starfall Court as a Shadow Priest. Click the training
dummy or press Tab to select it while looking toward it. Tab and the hotbar
skip targets outside the camera view and leave your character's facing,
camera angle and movement unchanged. Look away after acquiring a target to
keep it selected. Click the map diamond to select the dummy directly.
Right-click the dummy for melee swings. Press T or click Shoot for repeated
wand shots within 30 yards. Use 1–5 for manual spells.

| Default | Action |
| --- | --- |
| W / S | Forward / back |
| A / D | Turn, or strafe while steering with the right button |
| Q / E | Strafe |
| Space | Jump |
| Left drag / right drag | Orbit camera / steer avatar and camera |
| Both mouse buttons / wheel | Move forward / zoom |
| 1 / 2 / 3 / 4 / 5 | Pain / Plague / Mind Blast / Death / Mind Flay |
| B | Inspect the candidate loadout in the backpack |
| T | Toggle ranged Shoot |
| R | Reset position, camera, target and auto-attack counter |
| Esc | Interrupt a local cast, clear selection or open the game menu |

Either mouse button hides the cursor while held over the arena. Release the last button,
press Escape or leave focus to release the camera. Drag travel is bounded
by screen edges. The minimap stays north-up. The arrow pivots in place with
the character, the cone follows the camera and the red diamond marks the dummy.

Drag a spell onto another spell to exchange them. The keys stay with their
slots. **Settings → Spell order** also lets you select any two slots to
swap them. In **Key bindings**, choose an action and press the desired key.
An occupied key offers a swap. Escape cancels a pending rebind. The browser
remembers controls, turn speed and spell order when local storage is available.
The character name and active run stay in memory. Talents and gear are read-only.

## Practice in the arena

- **Free practice** and **Timed rotation** use the [level 60 base-rank
  exercise](docs/rank-training.md). The clock starts with the first accepted
  spell. Stand still to cast Mind Blast or channel Mind Flay. Damage estimates
  exclude gear, talents and buffs. Health and mana are placeholders. Hover a
  spell for rank, range, cast time and base effects. A gold bar fills for
  Mind Blast. A blue bar drains for Mind Flay with marks between ticks.
  Devouring Plague applies instantly. Active effects appear under the target.
- **Priority prompts** begins when the dummy is targeted. Use the four keys
  shown for [independent Auto Shadow prompts](docs/shadow-priest.md).
  The choice number advances and the meter tracks matches. No damage model runs.
- **WoWSims preset · Beta** requires the optional [Go bridge](bridge/README.md).
  It uses the original player export, resources, accepted actions and occupancy
  review. The bridge does not report damage.

Timed modes support 60, 120 or 180 seconds. Menus and the backpack pause
practice. Otherwise background time counts. Returning to the title ends
the session. One horizontal unit equals one simulated yard. The 34-yard
radius, collision, movement, melee interval and reach are sandbox choices.
Melee and Shoot hits are visual and excluded from spell DPS. No rotation is
automated. See [local audio](docs/local-audio.md) for sound sources and controls.
Expected DPS and pass/fail scoring remain disabled. See [the roadmap](ROADMAP.md).

## Local development

Use Node.js 24 and npm. After approval to install packages, run `npm ci`
from the repository root. Dependencies come from https://registry.npmjs.org/
and their exact versions are recorded in package-lock.json.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite locally |
| `npm run lint` | Check code with ESLint |
| `npm test` | Run Vitest unit and UI checks once |
| `npm run build` | Check strict TypeScript and build dist/ |
| `npm run preview` | Serve the production build locally |

## Source layout

- `src/main.tsx` mounts React. `src/ui/` owns presentation and user input.
- `src/arena/` owns movement, input, the camera, geometry and WebGL.
- `src/classes/priest/` holds rank data, prompts and practice sessions.
- [HUD art](docs/hud-art.md) covers the original icon sheet and private
  development overrides. Keep `.local-art/` out of commits and shared builds.
- [Combat](src/combat/README.md), [encounters](src/encounters/README.md),
  [assessment](src/assessment/README.md) and [benchmarks](src/benchmarks/README.md)
  describe separate responsibilities. The optional bridge supplies simulation state.

## GitHub Pages

Vite generates relative asset URLs so the static output can live under
`/WoW-Proving-Grounds/`. No server or history fallback is required.
The [Pages workflow](.github/workflows/pages.yml) runs only on manual dispatch
from main. It installs locked dependencies, checks lint, tests and build,
then publishes dist/ using GitHub's Pages actions. Publishing requires the
workflow on the default branch and GitHub Actions selected as the Pages
source in repository settings. Obtain approval before changing settings or publishing.
