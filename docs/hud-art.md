# Arena HUD art

The original [spell sheet](../src/ui/spells.jpg) is a 384 × 384 JPEG with
nine 128-pixel tiles. [Icons](../src/ui/Icons.tsx) maps each action to one
tile for the bar, target effects, cast display, settings and damage report.
The hotbar uses an original compact beveled rail inspired by the supplied
2005 vanilla gameplay screenshot. These illustrations are original game art.
No official spell textures were
extracted from the installed client.

## Private development replacements

A square PNG supplied in `.local-art/` at the project root overrides the
corresponding tile during local development. Use artwork you have permission
to use. Keep the folder private and restart the local Vite server after
adding new filenames if the overlay has not refreshed. Remove an override
to restore the built-in art. No external URLs are requested.

| File | Display |
| --- | --- |
| `pain.png` | Shadow Word: Pain |
| `plague.png` | Devouring Plague |
| `blast.png` | Mind Blast |
| `death.png` | Shadow Word: Death |
| `flay.png` | Mind Flay |
| `attack.png`, `target.png` | Auto-attack and target |
| `hero.png`, `dummy.png` | Unit portraits |
| `priest.png`, `bag.png` | Class and backpack |
| `priest-frame.png` | Circular player portrait using the supplied Priest class icon |
| `bag-classic.jpg` | Preferred local backpack art from the supplied [Traveler's Backpack source image](https://wow.zamimg.com/images/wow/icons/large/inv_misc_bag_08.jpg) |

Only these names are supported. The five local spell icons are lossless
46 × 46 crops of the supplied action-bar screenshot. The class and bag icons
from ForeverBuffAdvisor also stay in the ignored folder, along with the Shoot
crop and Priest class portrait. The target portrait draws the arena dummy's
face geometry. Production drops both the
image imports and the lookup. There is no dependency on a WoW installation.

## Original artwork record

The built-in image generator produced a single sheet from the following
text prompt. The project uses a compact export with each tile packed into
one grid cell. The source game, private icons and account data were never
inputs to image generation.

```text
A production sprite atlas for an original fantasy roleplaying game. A SQUARE image with exactly three equal columns by three equal rows, nine square tiles, grid lines at exact thirds. Each icon is a tiny richly hand-painted oil illustration in the tradition of early 2000s high fantasy PC roleplaying game ability icons. Vivid saturated pigments, thick dramatic brushstrokes, deep black shadows, electric highlights, strong simple silhouettes, bright rims. Exaggerated painterly detail yet each power instantly recognizable at 48 pixels. Each different subject fills its own tile, centered. Edge-to-edge painted backgrounds in each tile, touching adjacent tiles. Absolutely NO padding or gaps or borders, NO frames, NO rounded corners, no text, lettering, numbers, symbols of existing brands, no signature, no complete UI screenshot. Nine original designs in this exact layout.
Top row left: shadow curse, a single large ominous glowing golden eye with black vertical pupil twisting through purple flame and violet smoke.
Top row center: devouring disease, a bright acid-green spectral skull with open jaw swirling in poisonous emerald smoke against near-black.
Top row right: mental explosion, a dark indigo head in profile facing left with an enormous white-hot starburst detonating out of the forehead, sharp violet-magenta psychic shards fanning out, strong starburst as focal point.
Middle row left: lethal word, a highly legible ivory screaming ghost face melting into rising blood-red spectral flames against wine black.
Middle row center: mind drain, three brilliant cyan crackling energy streams streaking diagonally from bottom left toward a ghostly blue head at upper right in deep navy darkness.
Middle row right: melee attack, a pair of broad silver swords crossed in an X with ornate gold guards and red leather grips on a burnt orange background, spark in the middle.
Bottom row left: a tightly cropped frontal portrait of a mysterious shadow priest in ornate purple hood with gold trim, glowing lavender eyes in shadow, deeply saturated violet tones.
Bottom row center: a tightly cropped portrait of a small mischievous vivid lime-green dragon with amber horns, broad square snout and intense gold eyes, red backdrop.
Bottom row right: a bulging brown leather adventurer's backpack with a gold buckle, side straps and an ivory rolled scroll, warm backlight against a very dark brown backdrop.
This is a single square sprite sheet. No extra objects or decoration outside the nine paintings. Strict even 3 by 3 matrix.
```
