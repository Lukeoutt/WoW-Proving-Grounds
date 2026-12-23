# Private playtest audio

The playtest loads supplied Ogg Vorbis files from `.local-audio/` in development.
Production excludes these files. The original stone footsteps are synthesized
on the device at grounded movement intervals. Settings offers a saved effects
volume and mute. A keyboard or pointer gesture activates audio.

All supplied clips decoded as mono, 22,050 Hz Vorbis. The two Forever impact
files had the same sample counts as their Wrath equivalents with waveform
correlations of 0.982 (Mind Blast) and 0.991 (Pain). They were not byte-identical.
The comparison identifies closely matching recordings. It does not establish
which clips the Forever client assigns to a spell.

| Action | Clip and trigger | Source and confidence |
| --- | --- | --- |
| Mind Blast | Precast 699 on accepted cast. Cast 1713, a short portion of missile 3327 and MindRotTarget on release. | [Wrath rank-one listing](https://wotlkdb.com/?spell=8092#sounds) supplied by the user. Impact uses [Forever sound 3086](https://www.wowhead.com/forever/sound=3086/mindrottarget). Assignment is provisional. |
| Shadow Word: Pain | ShadowWordPainTarget on application. | [Forever sound 288283](https://www.wowhead.com/forever/sound=288283/shadowwordpaintarget), compared against supplied Wrath 3344. Assignment is provisional. |
| Devouring Plague | CurseOF 4154 on application. | Supplied Wrath lead. Assignment is provisional. |
| Mind Flay | MissileHolyLoop 3324 during the channel. Pausing preserves position. Completing or interrupting stops the cue. | Supplied Wrath lead. Assignment is provisional. The alternative state clip 3326 is unused. |
| Shadow Word: Death | ShadowWordPain_Chest 8993 on acceptance. | Supplied Wrath lead. Assignment is provisional. |
| Shoot | ShootWandLaunchArcane on successful ranged auto-attacks. | Supplied [Forever sound 5414](https://www.wowhead.com/forever/sound=5414/shootwandlauncharcane). The chosen wand effect is representative. |

The base exercise reports simulated wand and melee hits separately from spell
damage. Shoot uses [the Forever spell's 30-yard range](https://www.wowhead.com/forever/spell=5019/shoot)
and the trainer's existing sandbox cadence. No wand item damage is inferred.
