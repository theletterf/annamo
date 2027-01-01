# Museums

A museum is a scene of its own, like a metro station or a catacomb: one goes in from the street, walks from room to room, and looks at the paintings from close up. The code is in `src/museum/`, the viewer in `src/ui/artViewer.js`. What a museum has is data, in the city's public folder:

| File in `public/museums/` | Holds |
| --- | --- |
| `index.json` | The museums of the city: name, place, sign and door in the street, what is real and what is made up, who may visit, how the pictures may be used |
| `<id>/museum.json` | Rooms, passages and benches as boxes in metres, and the paintings with their facts, their wall and the source of their picture |
| `<id>/<work>/small.webp`, `room.webp` | The painting at 512 and 1400 pixels, for the far end of a room and for standing in front of it |
| `<id>/<work>/<column>_<row>.webp` | The full picture in squares of 1024 pixels. The viewer loads only those in sight |

A city without `index.json` has no museums, and nothing of this shows. Barcelona's files go into `public/museums/`, those of another city into `cities/<city>/public/museums/`. None of them depend on the squares of the map, so nothing has to run again after a rebuild.

## Add a painting

1. Find a picture on Wikimedia Commons and read its page. Take only files whose page says public domain, CC0, CC BY or CC BY-SA. Never NC or ND.
2. Add it to `works` in `museum.json`. `wall` is `n`, `e`, `s` or `w`, and `at` the metres from the middle of that wall to the right, for someone who looks at it. `size` is the painting without its frame, in metres. In `picture`, `file` is the name on Commons, `width` a size Commons keeps ready (1920 or 3840, no wider than the original), and `by` the photographer, unless the picture is in the public domain. If the photograph shows the frame too, `crop` says where the painting is: left, top, right and bottom as parts of the whole.
3. `CITY=<city> python tools/fetch/fetch_museum.py <museum> <work>` fetches the picture and makes the files.
4. `node --test tests/museum.test.mjs` checks the facts, the files, that the painting has the right shape, and that one can walk up to it.

## Galleria Borghese

Thirteen paintings of the real collection, with their titles, sizes and inventory numbers as Wikimedia Commons gives them (January 2027). Made up: the rooms, which are fewer and plainer than the real ones, which painting hangs where, and the frames. Not there yet: the sculptures, among them Bernini's and Canova's, and most of the collection.

The paintings are in the public domain. Italy's code of cultural heritage (articles 107 and 108) still asks for the museum's permission before reproductions are used for profit. The game is free and earns nothing. Whoever reuses the pictures in something that is sold has to ask the museum.
