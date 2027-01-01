# Places below ground

Catacombs, shelters, tombs and sanctuaries under a city. Each has a sign in the street, a mark on the map and a card that says who may visit it. Where an open survey or an old printed plan has the outline of a place, one can go down and walk through it. Where there is neither but the measurements are published, a plain version is built from them and says so. Everything else is only marked: no layout is ever invented.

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

- `walls`, where the survey drew the walls and not the floor. An outline is laid round them, closer the smaller `hull` is (1 is the widest), and the floor is what lies between. Edges without a wall count as unsure. Where no hull would do, `outline` runs along those walls by hand instead (longitude, latitude).
- `pillars`, next to `survey`: the side in metres of four pillars that a source speaks of and its drawing leaves out. They count as unsure.

`look` is `tuff` (if not said) or `brick`. From a `height` of 4 metres on, the lamp grows stronger. The door goes to the spot in the outer wall nearest to `way` that has room behind it. `depth` may be left out where no source gives it. `room` is the width in metres from which a gallery has bare walls instead of shelves for the dead (2.6 if not said), and `unsure` is what the player reads on stepping into a stretch that is not certain.

While one is down there, the little map and the big one show the plan instead of the city, with the stretches that are not certain in grey (`src/ui/caveMap.js`).

### Rats, bats and webs

Every place has up to five rats and three bats, fewer in a small one. They turn up in the dark ahead of whoever walks there, run or fly off when somebody comes near, and never pass a wall. Webs, spiders and crumbs of rock are in the same spots on every visit. What they do is in `src/underground/dwellers.js`, how they look in `src/underground/vermin.js`. They are made up, and the card of each place says so. They make no sound.

### From a printed plan

A plan printed long ago, with a scale on it, can be traced by hand. `drawing` then takes the place of `survey`, `hypothesis` and `way`, and names a file in `cities/<city>/`:

| Field | Says |
| --- | --- |
| `about`, `scan`, `image` | What was traced, and where to see it |
| `up` | The bearing of the top of the sheet, from its compass |
| `floor` | The open space as an outline and its holes, in metres by the sheet's own scale: x to the right, y down |
| `closed` | Lines where the drawing breaks off though the gallery went on. The game puts a smooth pale wall there |
| `frayed` | Boxes round hollows with a ragged edge, which the drawing leaves unsure |
| `sure` | `false` for a place built from published measurements and not from a drawing: all of it is then smooth pale walls. `link` says where the measurements are |
| `way` | The door. It comes to lie at `lies` (longitude, latitude), or else at the place's `at` |

Galleries in the drawing that do not join the rest stay out: no link is made up for them.

Then run `CITY=<city> python tools/fetch/fetch_underground.py`. It writes `underground.json`, which loads with the city, and one `underground-<id>.json` for each plan, which loads only when somebody goes down. A plan has one list of floors and walls, each marked as surveyed or supposed.

### Several levels

Every level is a plan of its own, and one sees only the level one is on. A traced sheet may have, next to `floor`:

| Field | Says |
| --- | --- |
| `level` | Number (1 is the highest) and name of the stretch in `floor`, where one comes in |
| `levels` | The other stretches: number, name and floor of each. A level that does not hang together is several stretches |
| `stairs` | Each joins two stretches: number of the stretch (0 is `floor`, then `levels` in their order) and the spot, twice |
| `guess` | An outline of what is only supposed in `levels` |

In the built plan these become `more` and `stairs`. A flight of stairs stands in the wall nearest to its spot, as the door does. Stepping onto it darkens the lamp for a moment, and one stands on the other level (`storeys` in `src/underground/cave.js`, `#stairs` in `src/underground/index.js`). Both maps show the level one is on, with its stairs up and down.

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

Three levels of the catacomb, with the sand quarries the second runs into, from the coloured plan in F. X. Kraus, [Roma sotterranea](https://archive.org/details/romasotterranead00ross), Freiburg 1873 (image 641 of the scan), drawn after the de Rossi brothers and in the public domain. The sheet colours the levels: grey for the first, pink for the second, pink with dark outlines for the third.

| Level | How it was traced | Floor |
| --- | --- | --- |
| First | By hand, along the middle of each gallery, a metre wide as drawn | Two stretches, 990 and 170 m² |
| Second | By its colour | Two stretches, 2,070 m² (where one comes in) and 1,360 m² to the east |
| Third | By hand, like the first | 300 m² |

Only the stairs by the crypt of Eusebius (area VI, number 2) are on the sheet. The other three stand where a gallery of one level ends at one of another, which is an estimate. On the third level a gap of a metre and a half between two galleries is closed with a supposed stretch. Without the third level the two halves of the second do not meet on the sheet. The Via Appia on the sheet was laid on the Via Appia of today, which gives the direction and the distance from the road; along the road it may be tens of metres off.

Left out: everything the sheet does not join to these stretches, such as the area of Lucina and its galleries on the third level, and the difference between rock and masonry. Ends at a road or a letter on the sheet may be the printer's, not the catacomb's.

### Sant'Agnese

The whole plan (plate XVII) in Mariano Armellini, [Il cimitero di S. Agnese sulla via Nomentana](https://archive.org/details/ilcimiterodisagn00arme), Rome 1880, in the public domain: about 1,800 square metres, found by its colours. Short stretches the sheet gives only in outline were drawn in by hand. Scale and direction are the sheet's own; it lies as far from the Via Nomentana as on the sheet, level with the basilica. Left out: the sand quarry, drawn without walls, and one chapel that joins nothing.

### Santi Marcellino e Pietro

The historic centre, plan 2 on page 268 of Orazio Marucchi, [Le catacombe romane](https://archive.org/details/lecatacomberoman00maru), Rome 1905, in the public domain (he died in 1931). Traced by hand. It is a sketch with an arrow to the north and no scale: galleries were taken to be a metre wide, so every size is an estimate.

### San Sebastiano

A printed plan of the basilica, its mausoleums and the galleries below, on a lantern slide of the university of Leuven ([Europeana](https://www.europeana.eu/item/2024903/photography_ProvidedCHO_KU_Leuven_9989483870101488), marked as public domain; full size at [lib.is](https://lib.is/IE2356797/representation)). Traced by hand, about 970 square metres. The slide does not name the book the plan comes from.

- **Scale and place:** the scale bar fits, because the basilica on the sheet is as wide as the one in the map. So the sheet is laid on the walls of today's basilica. Its arrow is about 15 degrees off from that.
- **Levels:** the sheet draws galleries of several levels over each other as one, and so does the game.
- **Supposed:** a gap of a metre to the eastern galleries is closed with pale walls.
- **Left out:** everything the sheet does not join to these galleries, such as those under the western mausoleums, and the three tombs in the old quarry (the Piazzuola), which the sheet does not show clearly.

### Domus Aurea

The west wing, about 2,900 square metres, from plate II of Antonio de Romanis, [Le antiche camere esquiline](https://archive.org/details/leantichecameree00roma), Rome 1822 (image 69 of the scan), in the public domain. He drew it after the digs of 1811 to 1814, with a scale in metres. The open floor was found by its brightness; numerals and dotted lines were taken out.

- **Place:** the front runs as SITAR's portico by the pentagonal court does (find 2650). Plate I of the book shows the wing and that court together, and the court's eastern wall is SITAR's find 2643. That puts the wing in its place to about ten metres along the front.
- **Left out:** rooms still full of earth then (shaded on the sheet), rooms and galleries one could only reach over the open ground, and the octagonal hall and the east wing, which were dug out later. The basin in the court is level floor.
- **Not on the sheet:** heights. The halls are some ten metres high; the game makes them 8.

### Built from measurements

No open plan of these two was found, so everything in them counts as supposed.

| Place | What the sources give | What is estimated |
| --- | --- | --- |
| Underground Basilica of Porta Maggiore | A hall of 12 by 9 m, 7 m high, three naves, two rows of three pillars, an apse of 1.55 m radius, a vestibule of 3.6 m square. One source says 7 m wide | Thickness and spacing of the pillars, the passage between the rooms, direction, door |
| Bunker of Villa Torlonia | Galleries 15 m long and 2.5 m across that meet in a cross, 6 m down ([Turismo Roma](https://turismoroma.it/en/places/bunker-and-air-raid-shelters-villa-torlonia)) | Direction, where the stairs come down. The round section is not built |

### More from SITAR

| Place | Finds | What to know |
| --- | --- | --- |
| Tomb of the Scipios | 12562, 12563 | The text speaks of four great pillars, the drawing leaves them out: theirs are an estimate |
| Mithraeum of the Circus Maximus | 15998 | Walls. A reconstruction by archaeologists of its last phase |
| Mithraeum of Santa Prisca | 8541 | Walls, its place only roughly known. An outline by hand joins the sanctuary and three rooms; the hall comes out at 11.3 by 4.6 m, and guides give 11 by 4.5. Walls further south and west are left out, as nothing joins them to these rooms |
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
| F. Weege, Das goldene Haus des Nero, 1913 | In the public domain, with a folded plan that also has the east wing. The scan at archive.org shows it folded; Heidelberg has it (doi 10.11588/diglit.44288) but refuses programs, so somebody has to download it by hand |
| Wikimedia Commons | Free photos of several places, each with its own license. The tombs in the walls were painted after looking at photos of Domitilla and San Callisto; no photo is in the game |
| International Catacomb Society | An album of photos of Vigna Randanini. The page gives no license |
| Library of Congress | Nearly all photos are of the Capuchin crypt |
| SITAR, galleries under the Baths of Caracalla (find 21225) | One outline round whole halls, not the galleries |
| Catacomb of Calepodio | SITAR has only a square for it (15772). It was dug in the 1960s, so no old book has a plan. The diaries and plans are with the Pontificia Commissione di Archeologia Sacra, to be asked for |
| 3D models of the Domus Aurea | The park has had surveys made, but none was found to download. Two models of the room of Achilles on Sketchfab are CC BY-NC |
| SITAR, quarries of the Caelian Hill (3752), the friars' tunnels below the Pincian side (2017), the Codini columbaria (9044, 11471) | Closed or private |
| Jewish catacombs of Villa Torlonia | The article on them is CC BY 4.0, but its plans are other people's, without a scale, and the place is closed for bad air |

Utility tunnels and closed cavities are left out on purpose.
