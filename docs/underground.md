# Places below ground

Catacombs, shelters, tombs and sanctuaries under a city. Each has a sign in the street, a mark on the map and a card that says who may visit it. Where an open survey has the outline of a place, one can go down and walk through it. Where there is none, the place is only marked: no layout is ever invented.

## Adding a place

Places are listed in `cities/<city>/underground.json`:

| Field | Says |
| --- | --- |
| `id`, `name`, `sign` | A short id, the name in the game, and the words on the sign |
| `kind`, `period`, `about` | What it is: a catacomb, a mithraeum, a shelter, or any other word |
| `at`, `street` | The way in from the street (longitude, latitude), and the street the sign stands in |
| `access`, `note` | `open`, `booking`, `rare` (special openings), `unsure` or `closed`, and a sentence on it. `checked`, once for the file, is the day this was looked up |
| `source` | One of the file's `sources`, each with a name, link and license |
| `plan` | Only with an open survey, see below |

`plan` names the records to build from: `survey` for what was measured, `hypothesis` for what the archaeologists suppose, each a list of record numbers in the WFS layer of the source. `way` is where the door is, `depth` and `height` are in metres, and `sure` and `guess` tell the player what is real and what is not.

Then run `CITY=<city> python tools/fetch/fetch_underground.py`. It writes `underground.json`, which loads with the city, and one `underground-<id>.json` for each plan, which loads only when somebody goes down. A plan has one list of floors and walls, each marked as surveyed or supposed. Only one level can be drawn so far; several would need stairs between plans.

`node --test tests/underground.test.mjs` walks through each plan: all of it has to be reached from the door, and no wall may let anyone through.

## Rome

The plan is the Jewish catacomb of Vigna Randanini, from [SITAR](https://www.archeositarproject.it/open-data/), the archaeological map of the Soprintendenza Speciale di Roma (WFS `https://repositar.archeositarproject.it/geoserver/ows`, layer `sitar:v_st_archaeo_part`).

| | |
| --- | --- |
| Find 17087 | The galleries as surveyed in the campaign of 1984. SITAR calls the drawing detailed and its position certain |
| Find 17088 | How the archaeologists complete the galleries. SITAR calls it schematic. In the game: smooth pale walls and a notice |
| License | CC BY-SA 4.0 on SITAR's map, CC BY 4.0 in its questions and answers. The stricter one is kept |

What the survey does not say, and the game makes up:

- The heights. Ceilings are about 2 m at the walls, the floor is level.
- The two levels that SITAR's text speaks of: the drawing does not tell them apart, so they are one.
- Where each tomb lies. The shelves are a pattern, and the painted chambers are not drawn.
- The door. It is at the end of the galleries nearest to the street, and not the real entrance.

All places were looked up on 1 January 2027. Opening hours change, and some sources disagree, so the game gives none.

### Looked at and not used

| Source | Why |
| --- | --- |
| Roma Capitale, GeoRoma, layer `DIPPC:308_01_CavitaSotterranee` | 164 outlines of cavities without names, kinds or a license |
| ISPRA, map of Rome's underground cavities, 2026 | A PDF. No download of the shapes or license was found |
| 3D scans | None of a Rome catacomb under an open license was found |
| Other outlines in SITAR: the mithraeum of the Circus Maximus (finds 15047 and 3669), the tomb of the Scipios (12562 and 12563) | Open, and the next ones to try. The tomb's outline lacks its pillars |

Utility tunnels and closed cavities are left out on purpose.
