# Annamo

## Versions

Versions and releases are automatic. Every push to `main` that passes the checks becomes a release named after its commit's time in Barcelona, such as `2026.12.24.1953`; `tools/version.mjs` works it out and the pause menu shows it. Do not add a version number to any file, and do not create tags or releases yourself. The one exception is a finished map: `npm run map -- offer <city>` names it in `maps.json`, and merging that makes its release ("Where the maps are" in the README). Never commit the files of a map that `maps.json` names. The first line of each commit becomes a line of the release notes, so say there what changed for the player.

## Cities

The game in `src/` serves every city in `cities/`. Put names, places and words of a city into its folder, not into `src/`, and never let one city's page mention another's. See "More than one city" in the README. Drawings of a city's own places also belong to its folder. They use the tools in `src/landmarks/` and `src/shared/`, and leave the page, keys, sounds and storage to the game; `tests/drawings.test.mjs` checks that.

## Data first

Write code for one city only when data cannot say it. Before you do, look for what is already there, in this order:

1. A fact or a list in the city's folder that the shared code already reads: `facts.js`, `known.json`, `tours.json` and the like.
2. A kind that is drawn from a description, in `src/landmarks/`: the market hall (`market.js`), the domed church and its bell tower (`church.js`), the round fountain and its water (`fountain.js`), a monument that comes as a 3D model with its coordinates (`placeModels` in `models.js`). Parish churches, newer markets and public buildings are already drawn from the map (`common.js`).
3. For what is set by hand on finished squares, a step in `cities/<city>/fixes/*.json`, read by `tools/world/apply_fixes.py`, not a script of its own.
4. For a tool that does something a city's own way, the shared step with a small override (`cities/<city>/rebuild.toml` and `cities/<city>/tools/`), not a copy of the script.

A second place of one kind is the time to move its drawing into `src/landmarks/` and describe both. A new drawing says where it goes in its `PIECE` (`src/landmarks/pieces.js`).

## Folders

Each file of `src/` lies in the folder of the part of the game it serves; only `main.js` stands outside. `docs/adr/0001-folders-and-typescript.md` says which folder holds what. Imports go from `main.js` to the features, to `render`, to `shared`, never back, and never round in a circle: `npm run check:imports` lists those that do, by the rules in `.dependency-cruiser.js`, and GitHub fails on them.

## Houses are closed

No house may look open or hang in the air: every main outline is closed from the ground to the roof. Balconies, open roofs (`u.open`), walk-through drawings (`open` of a drawing) and other openings are the exception, and have to be marked as such. `src/buildings/closeUp.js` does this for ordinary houses, `factory.js` for halls, and `src/landmarks/ground.js` takes the one great drawing down to the street. A new way of drawing houses has to do the same.
