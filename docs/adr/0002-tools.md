# ADR 2: Tidy up `tools/`

- **Status:** accepted on 29 December 2026. Steps 1 to 6 are done
- **Decided by:** Andrea (@akira28)

## Context

`tools/` turns open data into a city, records sounds, makes models and textures, and checks the game. It grew one script at a time. Together with `cities/roma/tools/` it holds 158 Python files (about 12,700 lines) and 37 JavaScript files (about 2,800 lines). Measured on `main` on 29 December 2026:

| What | How much |
| --- | --- |
| Layout | Most scripts lie side by side. Data passes, fetchers, browser checks, the release script and Barcelona's one-off fixes look alike |
| Dependencies | No file lists the Python packages. There are at least 18, from `shapely` to `torch` and Blender's `bpy` |
| Tests | Four Python test files, which CI never runs. CI has no Python at all. Some Node tools are covered by `tests/*.test.mjs` |
| Importing | 108 Python files have no `__main__` guard, so importing one runs it. That is the main obstacle to testing them |
| Imports | 44 files edit `sys.path` to find each other |
| Repetition | `poly()` is the same in `bike_lanes.py`, `carriageways.py`, `clear_lanes.py`, `mapped_signs.py` and `playgrounds.py`. Smaller helpers repeat too |
| Readability | About 1,000 lines are longer than 160 characters. `build_world.py` is one file of 738 lines |
| Broken | `check_gpu.mjs` calls `loadDisplays`, which no longer exists. `measure_pavement.py` uses `argparse` without importing it |
| Rebuilding a city | The order of the steps lives in `town.sh`, in prose in the README and at the top of single scripts. No one command rebuilds Barcelona or Rome |

Many passes change the finished squares in place (`twins.py`, `restand.py`, `clear_lanes.py` and others). So the order matters, and running one again is not always harmless.

## Proposal

Small pull requests, in this order. Each is useful alone, so we can stop after any of them. No step changes what players see.

### 1. Remove what is broken or finished (done)

- Deleted `measure_pavement.py`.
- Fixed `check_gpu.mjs`. It passes again.
- Deleted `move_to_folders.mjs`: no branch on GitHub from before ADR 1 has work left to merge.
- Deleted `check_travel.py` and `skin/walls.py`, which nothing mentioned.
- `deploy.mjs` is handled by #127.

### 2. Say what the tools need, and check it (done)

- `tools/pyproject.toml` and `tools/uv.lock`, managed by [uv](https://docs.astral.sh/uv/). They sit in `tools/`, not at the top, so that building the website never installs them. `torch`, `onnxruntime`, `laspy` and `playwright` are in optional groups. `bpy` is left to Blender, which brings its own.
- [Ruff](https://docs.astral.sh/ruff/) with the rules that find mistakes (`F`), set in `ruff.toml`. Unused imports and variables and `import *` are let through until the scripts have tests. No reformatting.
- [pytest](https://docs.pytest.org/) for the Python tests, and a CI job (`.github/workflows/tools.yml`) that runs when `tools/` or `cities/*/tools/` change. It fails on what it finds.

See `tools/README.md`.

### 3. Add tests before touching code (done)

- `tools/tests/test_shared.py` tests the frame of both cities and the helpers that pack and read the rings of a square. Our UTM series is up to 2 cm from pyproj's in Rome.
- `tools/tests/test_passes.py` runs eleven passes on a 200 m square of Barcelona put out of order, and expects the same bytes and messages as before: `twins`, `restand`, `clear_lanes`, `road_audit`, `open_roads`, `bike_lanes`, `build_lamps`, `mapped_signs`, `playgrounds`, `terraces` and `squares`.
- `tools/tests/compare_passes.py` runs the same passes on the whole of both cities, with the tools of `main` and with those on disk. Run it before merging a change to a pass.
- The other passes are not covered yet: those that need downloads which the fixtures do not stand in for, and the fixes for single places. A test comes with the first change to each.
- The tests run the scripts as they are, so no script had to be edited. Most still do their work as soon as they are imported; each gets its `main()` and `__main__` guard when its code is next worked on.

### 4. Share code, then sort into folders (done)

A small folder, `tools/lib/`, for the frame, the geometry helpers and the reading and writing of tiles. Then folders by job:

| Folder | Holds |
| --- | --- |
| `lib/` | Code the other tools import |
| `fetch/` | Downloading source data |
| `world/` | Building squares and what a city needs as a whole |
| `passes/` | Changes to finished squares |
| `transit/` | Metro, trams and buses |
| `assets/` | Models, textures, rooms, photographs, sounds |
| `checks/` | Browser checks and benchmarks |

`city.mjs` and `version.mjs` are part of the build, not of the data pipeline. They can stay where they are.

Scripts that only know one place (`glories.py` and others) move to `cities/barcelona/tools/`, as ADR 1 did with drawings and as Rome already does. What is only set by hand on a few squares is data, not a script: `cities/<city>/fixes/*.json`, read by `tools/world/apply_fixes.py`.

Moving files touches the README, the tests, `ci.yml`, `package.json` and comments in `src/`. It is one pull request with nothing else in it, at a quiet moment.

What went into `lib/` is what was the same everywhere: the frame, the UTM series, `poly` and `pack`, and the path of the repository. Reading and writing whole squares stayed in each script at first; it is now in `finished.py`, with the other parts that several scripts had a copy of (see the table in `tools/README.md`). The scripts still import each other by plain name: `uv run` puts each folder on the path.

### 5. One command to rebuild a city (done)

Each city lists its steps in order in one file, and one runner executes them, can resume, and logs each step. For example `uv run tools/rebuild.py roma --from transit`.

We suggest our own short runner over Snakemake or doit. Those tools decide what to run by comparing input and output files, and our passes rewrite their own input. We can reconsider once the passes write new files.

The steps of every city are in one list, `tools/rebuild.toml`. `cities/<city>/rebuild.toml` says which of them the city has the data for and gives its own commands for what it does its own way. `tools/rebuild.py` runs them, for example `uv run --project tools python tools/rebuild.py roma --from transit`. A step is a few commands. It can name the steps it needs, the files that must be fetched first and what it has to leave behind. The runner does not decide from the files what to run, it only remembers which steps have finished. Barcelona is built in a new folder (`--build`).

### 6. Use existing tools where they fit (done)

| Ours | Instead | Suggestion |
| --- | --- | --- |
| `fetch_overture.py`, its own Parquet range reader | The official [overturemaps](https://pypi.org/project/overturemaps/) client, behind a short wrapper that writes the files we read today | **Replace**, after comparing the rows for one bounding box |
| Browser checks in Python Playwright (`check_view.py`, `check_stream.py`, `ride_benchmark.py` and others) | The Node `playwright-core` we already use | **Port or delete** those that `start_check.mjs` and `speed_check.mjs` cover |
| Our UTM formulas in `fetch_mtm.py` and `frame.py` | [pyproj](https://pyproj4.github.io/pyproj/) | **Keep** for now. Another last digit can move points and break rings. Test ours against pyproj |
| `freeze_timetable.py`, `build_transit.py` | [gtfs-kit](https://github.com/araichev/gtfs_kit) | **Keep.** Ours is short and does one specific thing |
| `release.sh` | `gh release create --generate-notes` | **Keep.** Our notes are commit lines, written for players |
| `models/pack.mjs` | [glTF Transform](https://gltf-transform.dev/) | **Keep.** The game reads our own mesh format |

`fetch_overture.py` now asks the client, and gave the same rows in the same order on a box of central Barcelona, in all nine layers. `check_view.py` and `room_people.py` are now `.mjs`; `check_stream.py` and `ride_benchmark.py` are gone, as `start_check.mjs` rides, crosses squares and turns the zombies on, and `speed_check.mjs` measures a ride. Python no longer needs Playwright.

### 7. Split the large files

`build_world.py` first (done: its thirteen parts are in `tools/world/square/`), then the passes over 250 lines, one at a time and only under the tests from step 3. `clear_lanes.py`, `open_roads.py`, `bike_lanes.py`, `terraces.py` and `signs.py` have their longest functions in parts; what they do at the top of the file is still to be put into functions, as are the scripts of the Rondas (`tools/world/rondas/`), which have no tests yet.

## Not proposed

- Rewriting the Python tools in JavaScript or the other way round.
- Reformatting everything at once, which would hide the history of most lines.
- Changing the format of the tiles.

## Open questions

1. Are the photograph tools in `photos/` and `skin/` still used? If the photographs are final, those two folders could be archived.
