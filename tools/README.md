# Tools

Scripts that turn open data into a city, make its models, pictures and sounds, and check the game. The plan for tidying them up is [ADR 2](../docs/adr/0002-tools.md). What each step of a city needs is in the [README](../README.md) and at the top of each script.

## Rebuilding a city

    uv run --project tools python tools/rebuild.py roma
    uv run --project tools python tools/rebuild.py barcelona --build NEW_DIRECTORY

`rebuild.toml` here lists the steps of every city, in order. `cities/<city>/rebuild.toml` says which of them the city has: it names under `data` those it has the data for, and gives a command of its own for what it does its own way. It also names what you have to fetch first. The runner looks for those files before it begins (`--check` does only that), checks what each step left, keeps a log of each and goes on where the last run stopped. `rebuild.py --help` says how to run a part again. Rome is written into the city, so do it on a branch, or give `--build`. Barcelona is only built in a new folder: see [its README](../cities/barcelona/README.md).

## Where things are

| Folder | What is in it |
| --- | --- |
| `lib/` | Code the other tools import: the city's frame, the rings of a square, where the repository is |
| `fetch/` | Downloading open data |
| `world/` | Building squares and the far country from it |
| `passes/` | Changes to finished squares |
| `transit/` | Metro, trams, buses and their timetables |
| `assets/` | Models, textures, rooms, photographs, signs' pictures and sounds |
| `checks/` | Checks of the built game, in a browser |
| `tests/` | Tests of the tools |

`city.mjs` and `version.mjs`, which the build of the game imports, stay at the top, as do `release.sh` and `deploy.mjs`. Scripts that know one place only are in `cities/<city>/tools/`. What is only set by hand on some squares (a repainted street, the kinds of trees, the ground of a park) is not a script but data, `cities/<city>/fixes/*.json`, read by `world/apply_fixes.py`.

Before writing a loop over the squares, look in `lib/`:

| File | What it has |
| --- | --- |
| `finished.py` | The finished squares of a city: `Squares` to change them, `each` to read them one at a time, `rewrite` for the city's other files |
| `tiles.py` | Steps to points and back, the polygons of outlines, the streets on the ground and their lanes, the walls of a volume, the tile of a place |
| `relief.py` | The heights of the ground |
| `volumes.py` | Volumes that touch, and what the lists say of a house that goes |
| `overture.py` | The rows that `fetch_overture.py` saved, their names and tags |
| `routing.py` | The streets of Overture as a network, and the shortest way from place to place on them |
| `ckan.py` | Tables of an open data portal, such as Barcelona's |
| `canvas.py` | Polygons painted on a grid of cells |

## Python

[uv](https://docs.astral.sh/uv/) installs the packages listed in `pyproject.toml`, in the versions of `uv.lock`, into `tools/.venv`. Python 3.12 or later. From the top of the repository:

    uv run --project tools python tools/passes/measure_roads.py

Where these pages say `python`, that is the Python to use: a script imports modules of the other folders by their name, which `uv run` sets up (`dev-mode-dirs` in `pyproject.toml`). A new folder of scripts that others import goes on that list. A few scripts need large packages that are left out unless you ask:

| Group | For |
| --- | --- |
| `lidar` | `lidar_grid.py`, `roof_points.py`, `fit_roofs.py` |
| `models` | `home_rooms.py`, `shop_rooms.py`, `room_variants.py` |

    uv run --project tools --group lidar python tools/world/fit_roofs.py WORK

The scripts in `models/` that import `bpy` run with [Blender](https://www.blender.org/), which brings its own. Some scripts also call programs such as `curl`, `ffmpeg` or `basisu`.

To add a package, `uv add --project tools NAME`, and commit `uv.lock` with it.

## Checks

GitHub runs these when a script changes:

    uv run --project tools ruff check .
    uv run --project tools --group lidar pytest -c tools/pyproject.toml tools

`tests/test_passes.py` expects each pass over finished squares to write what it wrote before; its first lines say how to renew what it expects. Before you merge a change to a pass, also compare it on both whole cities (this takes a while):

    uv run --project tools python tools/tests/compare_passes.py

The Node tools are tested with the game, by `npm test`.
