# The city of other times

The mode Time travel lays ground plans of a period over the streets of today. They stand as low walls, show faintly through houses, and are on the little map and the big one. From a roof or the drone they show clearly through the roofs. Nothing is invented: a place without an outline in the survey is not drawn.

`?past=empire` in the address starts the mode with that period.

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

### Not used so far

| Source | Why |
| --- | --- |
| Carta dell'Agro, heights of 1872 and 1909 (also SITAR) | Outside the centre, or only the lie of the land |
| Nolli's map of 1748 | The rights to the scans that are placed on the map were not checked |
| Aerofototeca of Roma Capitale | The license of each flight would have to be checked. Pictures, not plans |
| Forma Romae | Behind a login, no open license found |
| [res-publicae/roma](https://github.com/res-publicae/roma) | MIT, but models made by image tools, not a survey |
