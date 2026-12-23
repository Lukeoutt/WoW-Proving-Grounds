# Working in WoW Proving Grounds

- Keep changes within the requested phase in Lukeoutt/WoW-Proving-Grounds.
  Check the working tree first and preserve existing edits.
- Ask before installing software or dependencies, pushing, merging, deploying,
  or changing sharing. Identify proposed packages and sources.
- Use React, strict TypeScript and Vite. Keep production output static and
  compatible with GitHub Pages project paths. Avoid root-relative asset URLs.
- Keep React out of combat, class data, encounters, assessment and benchmark
  adapters. Keep specialization rules out of the shared engine.
- Require WoW Forever evidence with a version and source before implementing
  mechanics. Record unknowns explicitly. Classic behavior and example values
  are unverified. Never fill gaps with guessed constants or scoring thresholds.
- Keep WoWSims data separate until validated against the same mechanics,
  encounter and loadout. Leave unmatched runs unscored.
- Add tests for changed behavior. Run `npm run lint`, `npm test` and
  `npm run build`. Report failures or skipped checks and update the roadmap
  when scope changes.
