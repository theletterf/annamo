# The city of other times

The mode Time travel lays ground plans of a period over the streets of today. They stand as low walls, show faintly through houses, and are on the little map and the big one. From a roof or the drone they show clearly through the roofs. Nothing is invented: a place without an outline in the survey is not drawn.

`?past=empire` in the address starts the mode with that period.

From the Empire one can also drive a two-horse chariot, a biga, through the city itself: see [The ancient city](#the-ancient-city).

## Colors

| Color | Means |
| --- | --- |
| Brick red | Surveyed |
| Yellow | Supposed: a reconstruction by archaeologists, or a plan drawn only roughly |
| Blue gray | A road |
| White | Lines of the ancient marble plan of Rome |

## Adding a place or a period

Both are in `cities/<city>/history.json`:

| Field | Says |
| --- | --- |
| `source` | The WFS, its layers, and the name, link and license of the source |
| `box` | West, south, east and north of the area |
| `periods` | `id`, `name`, `from`, `to` (years, BC below zero), `about`. `marble: true` adds the marble plan |
| `places` | `name` and `about` in the game, and what belongs to it: `found`, names in the survey's field `def_interpretativa`, or `records`, numbers of its records. `periods` limits a place to some of them, where the survey's dates are wider than history |
| `kinds` | The survey's kinds of remains, in the game's words |
| `roads`, `below`, `christian` | Kinds that are roads, that ran below ground and are left out, and that cannot be older than AD 200 |
| `undated` | A span so wide that it says nothing: all of Roman times |

Then run `CITY=roma uv run --project tools python tools/fetch/fetch_history.py` and `node --test tests/history.test.mjs`. Each period is a file of its own and loads only when somebody travels there.

## Rome

The plans come from [SITAR](https://www.archeositarproject.it/open-data/), the archaeological map of the Soprintendenza Speciale di Roma: the layers `sitar:v_st_archaeo_part` (remains) and `sitar:forma_urbis` (marble plan), fetched on 1 January 2027, CC BY-SA 4.0. The area runs from the Mausoleum of Augustus to the Caelian Hill and from Trastevere to the Esquiline.

What to know:

- **Dates.** A plan shows in every period its years reach into by ten years or more. For many records the years are those of the building work and not of the whole life of a building. The Pantheon, for example, is drawn only under the Empire.
- **Gaps.** Only what has an outline and a date is there. The Middle Ages have few. An empty street does not mean that nothing stood there.
- **Heights.** The survey has none that the game uses. All walls are about a metre high, a choice made so that one can look over them.
- **Depth.** The ground of ancient Rome often lay metres below today's. The plans lie on the ground of today.
- **Several reconstructions.** Where they overlap within a period, the latest is drawn.
- **The marble plan.** Only its lines, where SITAR has placed its pieces. The broken edges of the pieces are left out. The letters cut into it can be read on the big map.

## The ancient city

`past.html` is a page of its own: Rome about AD 320, between the Tiber, the Baths of Diocletian and those of Caracalla, seen from a biga. Nothing of it is fetched before somebody asks for it in the mode Time travel, and the game of today is not in memory meanwhile, so that a phone holds one city at a time. `?from=x,z,yaw` starts at a place of today's map, and the way back leads to the same spot.

| What | Real or made up |
| --- | --- |
| Place, direction and size of the large monuments | Mostly read from the SITAR plans, some set by hand from what is known of them |
| Main streets, bridges, aqueduct | Their course is known; drawn by hand with few points |
| Ten monuments above their plans | The reconstruction of [Roma · AD 180](https://github.com/res-publicae/roma) (MIT), 140 years older than the city around it |
| What else stood above the ground plans | A simplified guess from the kind of building: columns, roof, rows of seats, vaults |
| Houses, the lanes between them, trees, people | Made up, always the same ones. What a street front looks like follows the houses of Roma · AD 180 |
| Ground and river | Those of today, smoothed. The ancient ground lay lower |

| File | Holds |
| --- | --- |
| `cities/roma/ancient.json` | Written by hand: the area, 80 monuments, squares, greens, streets, bridges, the aqueduct and the river |
| `cities/roma/public/ancient/city.json` | Built from it: the same, and the heights of the ground, houses and trees |
| `cities/roma/public/ancient/ground.webp` | What lies on the ground: basalt, pale stone, grass or earth |
| `cities/roma/public/ancient/models.json` | The shapes of ten monuments, packed into `models.mesh` by the build |
| `cities/roma/tools/ancient_models.mjs` | Which ten, how each is turned, scaled and cut, and the color of each stuff |
| `src/antiquity/` | The page's code: one file for each part, no pictures and no recordings |

To change or add something, edit `ancient.json`. A monument has `name`, `about`, `kind`, `at`, `size` (width, length, height in metres) and `front`, the compass direction it looks in; `src/antiquity/monuments.js` has a function for each kind. Then run:

```sh
CITY=roma PYTHONPATH=tools/lib uv run --project tools python tools/world/build_ancient.py
node --test tests/antiquity.test.mjs
```

The tests drive from the start to every large monument, and fail if `city.json` is older than `ancient.json`. Run the tool again when the heights or the river of today's map change. A city without `ancient.json` gets no such page.

### The houses

Blocks of flats have shops on the street, brick or plaster above, balconies and lean-to roofs, after the examples of Roma · AD 180, in our own code. Town houses stay nearly bare outside, as they were. Nothing of this is downloaded:

- `src/antiquity/surface.js` draws the walls: the rooms behind the shops, the depth of the windows, bricks and worn plaster. Each house has its own number, and the shader throws its dice with it.
- `src/antiquity/fronts.js` adds what stands out from a wall, only for houses near the rider. It throws the same dice, so a shutter hangs by a window that is open.

Nobody bumps into what stands out.

### The ten models

The Colosseum, the Circus Maximus, the Pantheon, the Theatre of Marcellus, the Basilica Julia, the Senate House and the temples of Saturn, of Castor and Pollux, of Vesta and of Venus and Roma come from [res-publicae/roma](https://github.com/res-publicae/roma), which builds them in code. Our tool runs that code in a browser with no network, looks at each monument from the streets around it and from where one can drive inside, and keeps only the triangles one sees. Textures and figures stay behind. With a copy of that project at commit `c25624d`:

```sh
node tools/assets/models/ancient.mjs cities/roma/tools/ancient_models.mjs PATH_TO_ITS_COPY cities/roma/public/ancient/models.json
```

A monument with a `model` in `ancient.json` is drawn with that shape. What one bumps into is still our own simple shape of its `kind`, so the two must match: the test checks their sizes. If the file does not load, our own shape is drawn. The ways into the Colosseum are wider than in the model, the gates of the circus are open, and the arch at its curved end has steps, so that a biga cannot pass there.

### Not used so far

| Source | Why |
| --- | --- |
| Carta dell'Agro, heights of 1872 and 1909 (also SITAR) | Outside the centre, or only the lie of the land |
| Nolli's map of 1748 | The rights to the scans that are placed on the map were not checked |
| Aerofototeca of Roma Capitale | The license of each flight would have to be checked. Pictures, not plans |
| Forma Romae | Behind a login, no open license found |
| The other sixty monuments of res-publicae/roma | MIT too. Each would make the page heavier for a phone |
