# Places below ground

Catacombs, shelters, tombs and sanctuaries under a city. Each has a sign in the street, a mark on the map and a card that says who may visit it. Where an open survey or an old printed plan has the outline of a place, one can go down and walk through it. Where there is neither, the place is only marked: no layout is ever invented.

## Adding a place

Places are listed in `cities/<city>/underground.json`:

| Field | Says |
| --- | --- |
| `id`, `name`, `sign` | A short id, the name in the game, and the words on the sign |
| `kind`, `period`, `about` | What it is: a catacomb, a mithraeum, a shelter, or any other word |
| `at`, `street` | The way in from the street (longitude, latitude), and the street the sign stands in |
| `access`, `note` | `open`, `booking`, `rare` (special openings), `unsure` or `closed`, and a sentence on it. `checked`, once for the file, is the day this was looked up |
| `source` | One of the file's `sources`, each with a name, link and license |
| `plan` | Only with an open survey or a printed plan free of rights, see below |

`plan` names the records to build from: `survey` for what was measured, `hypothesis` for what the archaeologists suppose, each a list of record numbers in the WFS layer of the source. `way` is where the door is, `depth` and `height` are in metres, and `sure` and `guess` tell the player what is real and what is not.

Instead of `survey`, a plan may say:

- `walls`, where the survey drew the walls and not the floor. An outline is laid round them, closer the smaller `hull` is (1 is the widest), and the floor is what lies between. Edges without a wall count as unsure.
- `pillars`, next to `survey`: the side in metres of four pillars that a source speaks of and its drawing leaves out. They count as unsure.

`look` is `tuff` (if not said) or `brick`. The door goes to the spot in the outer wall nearest to `way` that has room behind it. `depth` may be left out where no source gives it. `room` is the width in metres from which a gallery has bare walls instead of shelves for the dead (2.6 if not said), and `unsure` is what the player reads on stepping into a stretch that is not certain.

While one is down there, the little map and the big one show the plan instead of the city, with the stretches that are not certain in grey (`src/ui/caveMap.js`).

### From a printed plan

A plan printed long ago, with a scale on it, can be traced by hand. `drawing` then takes the place of `survey`, `hypothesis` and `way`, and names a file in `cities/<city>/`:

| Field | Says |
| --- | --- |
| `about`, `scan`, `image` | What was traced, and where to see it |
| `up` | The bearing of the top of the sheet, from its compass |
| `floor` | The open space as an outline and its holes, in metres by the sheet's own scale: x to the right, y down |
| `closed` | Lines where the drawing breaks off though the gallery went on. The game puts a smooth pale wall there |
| `frayed` | Boxes round hollows with a ragged edge, which the drawing leaves unsure |
| `way` | The door. It comes to lie at `lies` (longitude, latitude), or else at the place's `at` |

Galleries in the drawing that do not join the rest stay out: no link is made up for them.

Then run `CITY=<city> python tools/fetch/fetch_underground.py`. It writes `underground.json`, which loads with the city, and one `underground-<id>.json` for each plan, which loads only when somebody goes down. A plan has one list of floors and walls, each marked as surveyed or supposed. Only one level can be drawn so far; several would need stairs between plans.

`node --test tests/underground.test.mjs` walks through each plan: all of it has to be reached from the door, and no wall may let anyone through.

## Rome

### Vigna Randanini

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

### Priscilla

The central region of the Catacomb of Priscilla, about 50 by 68 metres, is traced from the plan on page 32 of Michele Stefano de Rossi's analysis in [La Roma sotterranea cristiana, volume I](https://archive.org/details/laromasotterrane01ross), Rome 1864 (image 398 of the scan). Both authors died before 1900 and the book is in the public domain. The pages around it say what it shows: a quarry for pozzolana (A), narrow galleries dug for the dead (C), and the quarry's shaft, later a large skylight (B).

What the plan does not say, or the game leaves out:

- Where it lies. No street is on the sheet. Its steps are put under the way in from Via Salaria, which is a guess; scale and direction are the sheet's. The book does not say whether its compass shows true or magnetic north.
- Anything dug or measured after 1864, and the rest of the catacomb with its lower level.
- Heights. The shaft is roofed over, the steps are not built, and masonry has the look of rock.
- A short stretch of galleries at the top left of the sheet, which the drawing does not join to the rest.

### San Callisto

The second level of the catacomb, with the sand quarries it runs into, from the coloured plan in F. X. Kraus, [Roma sotterranea](https://archive.org/details/romasotterranead00ross), Freiburg 1873 (image 641 of the scan), drawn after the de Rossi brothers and in the public domain. It was found by its pink colour, and only the stretch that hangs together is kept: about 3,900 square metres. The Via Appia on the sheet was laid on the Via Appia of today, which gives the direction and the distance from the road; along the road it may be tens of metres off.

Left out: the first level, the third (though parts of it, shaded much like the second, may be among the galleries), everything the sheet does not join to this stretch, and the difference between rock and masonry. Ends at a road or a letter on the sheet may be the printer's, not the catacomb's.

### More from SITAR

| Place | Finds | What to know |
| --- | --- | --- |
| Tomb of the Scipios | 12562, 12563 | The text speaks of four great pillars, the drawing leaves them out: theirs are an estimate |
| Mithraeum of the Circus Maximus | 15998 | Walls. A reconstruction by archaeologists of its last phase |
| Domitilla | 18704 | Only the hypogeum of the Flavii, 36 square metres |
| Underground of the Colosseum | 17128 | Walls. Roofed over, though much of it is open to the sky |
| Cryptoporticus of the Domus Tiberiana | 11176 | SITAR lists it as not on view |

All places were looked up on 1 January 2027. Opening hours change, and some sources disagree, so the game gives none.

### Looked at and not used

| Source | Why |
| --- | --- |
| Roma Capitale, GeoRoma, layer `DIPPC:308_01_CavitaSotterranee` | 164 outlines of cavities without names, kinds or a license |
| ISPRA, map of Rome's underground cavities, 2026 | A PDF. No download of the shapes or license was found |
| Pontificia Commissione di Archeologia Sacra, photo archive | General plans of 12 Rome catacombs, but small, with a watermark, and only to be reproduced with leave and for a fee |
| Geoportale Nazionale per l'Archeologia | CC BY 4.0. What it has on Rome's catacombs comes from SITAR for the most part, and no large plan is new |
| 3D scans | None of a Rome catacomb under an open license was found |
| SITAR, galleries under the Baths of Caracalla (find 21225) | One outline round whole halls, not the galleries |
| SITAR, mithraeum of Santa Prisca (8541) | Too many walls missing to tell rooms from ground |
| SITAR, quarries of the Caelian Hill (3752), the friars' tunnels below the Pincian side (2017), the Codini columbaria (9044, 11471) | Closed or private |
| Jewish catacombs of Villa Torlonia | The article on them is CC BY 4.0, but its plans are other people's, without a scale, and the place is closed for bad air |

Utility tunnels and closed cavities are left out on purpose.
