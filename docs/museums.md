# Museums

A museum is a scene of its own, like a metro station or a catacomb: one goes in from the street, walks from room to room, and looks at the paintings from close up. The code is in `src/museum/`, the viewer in `src/ui/artViewer.js`. What a museum has is data, in the city's public folder:

| File in `public/museums/` | Holds |
| --- | --- |
| `index.json` | The museums of the city: name, place, sign and door in the street, what is real and what is made up, who may visit, how the pictures may be used |
| `<id>/museum.json` | Rooms, passages and benches as boxes in metres, stairs, the sculptures, the photographs of the rooms, and the paintings with their facts, their wall and the source of their picture |
| `<id>/<work>/small.webp`, `room.webp` | The painting at 512 and 1400 pixels, for the far end of a room and for standing in front of it |
| `<id>/rooms/<photo>.webp` | The wall or the ceiling of a real room, straightened from a photograph |
| `<id>/sculptures/<sculpture>.json` | A scan of a sculpture, made light. The game loads it as `.mesh` |
| `<id>/<work>/<column>_<row>.webp` | The full picture in squares of 1024 pixels. The viewer loads only those in sight |

A city without `index.json` has no museums, and nothing of this shows. Barcelona's files go into `public/museums/`, those of another city into `cities/<city>/public/museums/`. None of them depend on the squares of the map, so nothing has to run again after a rebuild.

## Add a painting

1. Find a picture on Wikimedia Commons and read its page. Take only files whose page says public domain, CC0, CC BY or CC BY-SA. Never NC or ND.
2. Add it to `works` in `museum.json`. `wall` is `n`, `e`, `s` or `w`, and `at` the metres from the middle of that wall to the right, for someone who looks at it. `size` is the painting without its frame, in metres. In `picture`, `file` is the name on Commons, `width` a size Commons keeps ready (1920 or 3840, no wider than the original), and `by` the photographer, unless the picture is in the public domain. If the photograph shows the frame too, `crop` says where the painting is: left, top, right and bottom as parts of the whole. If it was taken from the side or from below, give the four `corners` and the `size` to make instead, as for a wall.
3. `CITY=<city> PYTHONPATH=tools/lib python tools/fetch/fetch_museum.py <museum> <work>` fetches the picture and makes the files.
4. `node --test tests/museum.test.mjs` checks the facts, the files, that the painting has the right shape, and that one can walk up to it.

`round` is for a tondo. `y` sets the height of its middle, for a painting too large to hang where the others do.

## Rooms, floors and stairs

A room is a `box` (west, north, east, south, in metres from the middle of the house) with its height `high`, the color of its `walls` and its `level`. All floors lie side by side on one plane; `levels` gives each its name and the `shift` that the maps take off again, so that on paper it lies over the others. A flight in `stairs` is `x, z, yaw` at one end and at the other, each standing before its wall and looking into the room; the lower end comes first. `arches` opens the south wall of a room to the park: how many, how wide, how high.

## Photographs of real walls and ceilings

`photos` lists them. `file`, `width`, `by`, `license` and `terms` are as for a painting. `corners` are the top left, top right, bottom right and bottom left of the wall or ceiling in the photograph, as parts of it, and `size` is the picture to make, in pixels. A wall says in `wide` how many metres it shows: it is repeated along the walls, every second time mirrored. `parts` puts pieces of a photograph one below the other, to leave out paintings that hang there. `hide` is a box to leave out of a ceiling, such as the head of a statue: it is filled from the other end of the room. `inset` is for a picture in the middle of a flat ceiling. A room names its photographs in `panel` and `ceiling`. Only the rooms near by keep theirs in memory (`src/museum/photos.js`).

`fetch_museum.py` with the id of a photograph makes its file.

## Sculptures

`sculptures` has their facts, where they stand (`at`, and `turn`, 0 for facing south), the `plinth` (wide, deep, high) and the `scan` with its author and licence. `tools/fetch/pack_sculpture.py` makes the file from an STL or GLB scan; its first lines say how. At most 30,000 triangles each.

=<city> PYTHONPATH=tools/lib python tools/fetch/fetch_museum.py <museum> <work>` fetches the picture and makes the files.
4. `node --test tests/museum.test.mjs` checks the facts, the files, that the painting has the right shape, and that one can walk up to it.

## Galleria Borghese

**The plan.** The ground floor follows plate XXII of Percier and Fontaine, *Choix des plus célèbres maisons de plaisance de Rome et de ses environs* (Paris 1809), in the public domain, [scanned by the Getty Research Institute](https://archive.org/details/gri_33125008635019). Laid over the outline of the villa on the regional map, it matches to about a metre, and its rooms are those of the museum's digital survey, of which [an article of 2022](https://www.paesaggiourbano.org/wp-content/uploads/2022/12/PaesaggioUrbano2022_2.9-14.pdf) shows a small picture. The survey itself (plans at 1:50, a laser scan, a building model) is not published: the museum and Sapienza University have it. No open plan of the upper floor was found. Its rooms stand on the same walls as those below, in the order of their numbers: 9 (Dido), 10 (Hercules), 14 (the loggia of Lanfranco), 19 (Helen and Paris) and 20 (Psyche). Rooms 11 to 13 and 15 to 18 are not there.

**The walls and ceilings** are photographs from Wikimedia Commons, most of them by Fabrizio Garrisi (CC BY-SA 4.0). Each wall of a room repeats the same stretch, so the statues and doors painted on it are not where they really are.

**The sculptures** are scans by other people: Canova's Paolina, Bernini's David and his goat Amalthea. Of Bernini's Apollo and Daphne, Proserpina and Aeneas only scans with a non-commercial licence or behind a login were found, so they are missing. Do not use the Apollo and Daphne that `apmcrory` put on Sketchfab as CC BY: it has exactly the 1,380,210 triangles of Scan the World's, which is CC BY-NC-SA ([Zenodo 21689297](https://zenodo.org/records/21689297)). The museum's own models on Sketchfab (29, looked at on 1 January 2027) cannot be downloaded and have no licence.

**The paintings** have the titles, sizes and inventory numbers that Wikimedia Commons and the museum's catalogue give (January 2027). 37 of the 46 hang in the room that [the museum's catalogue](https://www.collezionegalleriaborghese.it/collezione/pittura) gives for them (read on 1 January 2027; it can be filtered by room). The catalogue has eight in the store rooms, `man`, `parmigianino`, `barocci`, `scourged`, `preaching`, `lotto`, `sacchetti` and `susanna`, and Rubens's `lament` in room 15, which is not there. Where on the wall each one hangs is made up, and so are the frames.

**The outside** is drawn in `cities/roma/borghese.js` after photographs. Heights of roofs and towers come from the regional map.

The paintings are in the public domain. Italy's code of cultural heritage (articles 107 and 108) still asks for the museum's permission before reproductions are used for profit. The game is free and earns nothing. Whoever reuses the pictures in something that is sold has to ask the museum.
