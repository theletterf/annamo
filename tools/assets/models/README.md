# Models

`public/models/` is made by `tools/assets/models/`: `node convert.mjs NAME model.glb OUTDIR` keeps what can be seen of a vehicle, moves its colors into the corners and thins it to a few levels of detail (`rules.mjs` says which part is paint, glass or lamp); `node people.mjs SRCDIR WALKDIR OUTDIR` does the same for people and their walks. `node tools/assets/models/player_clips.mjs ROCKETBOX`, given a copy of the Rocketbox library, makes the player's own movements on foot (`playerClips.json`). `node tools/assets/models/polish.mjs FROMDIR TODIR` then mends the cars that `convert.mjs` made: it closes torn seams between panels, evens out the shading, rounds the wheel arches, gives lamps and grilles their looks and thins the farthest level anew (`fixes.mjs` says what each car needs). Run it once on fresh output, never on models it already mended. Both need `@gltf-transform/core`, `@gltf-transform/extensions`, `draco3dgltf`, `meshoptimizer`, `sharp` and `three`.

A city can also stand open models of its monuments on the map. `node tools/assets/models/monuments.mjs cities/<city>/tools/monuments.mjs MODELS_DIR cities/<city>/public/monuments` thins them twice, from a list that says which parts to keep: a rough shape of each goes into `cities/<city>/monuments.json`, which is part of the game, and a fine one is fetched only when somebody comes near (`Monument` in `src/landmarks/models.js`). Scans of statues go the same way: `turn`, `scale` and `at` in the list set them upright and to size, and their pictures become colors of the surface. A small one also says from how far off it is no longer drawn (`gone`) and what stops a wheel (`stop`). The tool needs `@gltf-transform/core`, `@gltf-transform/extensions`, `meshoptimizer` and `sharp`, which are not among the project's dependencies.

The [Codriver library](https://github.com/codriver-io/codriver-3d-assets) has landmarks of many cities, in metres and already turned as the world is. To add one, or to take over a newer version:

1. Clone the library. Its models are in `public/models/buildings`, which is the MODELS_DIR. Look at `NAME.json` there: `origin` is its place (`metres` in `src/shared/frame.js` turns that into the city's own), and `bounds` its size.
2. Add it to the city's list with `id: 'NAME-near.glb'` and `heading: 180`, and run the tool with the names of the models to make at the end, since other models come from other folders. The rough shape is made from the same file, not from Codriver's `-far.glb`.
3. Place it in the city's `monuments.js` with the number of the house it replaces, and take out what the game drew there, domes as well.
4. Compare both in the game before you keep it: a drawing by hand may show more, such as words on a front.
5. Credit it in `credits.html`: the model's name, Codriver / 9570-6198 Québec inc., CC BY 4.0, what was changed, and OpenStreetMap contributors for the outline.

The ancient city of `past.html` takes ten monuments from a project that builds them in code: `node tools/assets/models/ancient.mjs cities/<city>/tools/ancient_models.mjs CLONE cities/<city>/public/ancient/models.json`. [docs/history.md](../../../docs/history.md#the-ten-models) tells how.

For additional walkers, unpack the low-detail archive from [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs/releases) and run `node tools/assets/models/neighbours.mjs UNPACKED_DIR` from the repository root with `three`, `sharp` and `meshoptimizer` installed. Keep the Rocketbox license and credits alongside the generated files. The game selects six extra adults and four children at load time. The original walkers and rider work independently if those files are unavailable.

The tram: The tram is based on [Adelaide Alstom Citadis 302 (original)](https://sketchfab.com/3d-models/adelaide-alstom-citadis-302-original-6ee414e9f05347ca9b3f1e0e062b99c0) by [MiguelRamos](https://sketchfab.com/MiguelNevesRamos), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed here: split into sections, thinned out, interior and lettering removed, repainted in Barcelona's livery. `node tools/assets/models/tram.mjs scene.gltf public/models` makes `citadis.json` from the download.

## On the way to the player

Run `node tools/assets/models/lower_lods.mjs FROMDIR TODIR alto coupe` after polishing a fresh conversion of those cars. It rebuilds their two distant bodies from the closest mesh and keeps their wheels and triangle targets.

The JSON files are for the tools and tests. The build, and the development server, turn each into a `.mesh` with [Meshopt](https://github.com/zeux/meshoptimizer) and deflate (`tools/assets/models/pack.mjs`), and the game opens it again (`src/shared/packed.js`). Nothing is rounded: `tests/packed.test.mjs` compares every triangle. A model added to these folders needs nothing else, but the game must ask for `NAME.mesh`.

## The bicycle

`city-bike.bin`, the player's bicycle, is [Mountain Bike [Unibike Mission 2010]](https://blendswap.com/blend/11678) by hilux (Blend Swap, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). `python -I tools/assets/models/mountain_bike.py rowercolor.blend` converts it with Blender's `bpy` module: it thins it to about 60,000 triangles, repaints the frame and turns a new rim. The game adds the chain, a bell and a rack.

## Vehicle sources

The Fiat 500 and the Vespa are CC BY, as the table says. Their uploaders listed the other vehicles as CC0 when they were downloaded. Only the optimized game assets ship. The keys are the game's slots, so a key does not always name the car in it; `tools/assets/models/rules.mjs` says how each was converted, and `tools/assets/models/candidates.json` lists what else was downloaded. Blend Swap files are `.blend` and were exported to GLB with Blender first; the Golf and the motorbike are drawn along x and are turned by their rules.

| Key | Model | Uploader | Site |
| --- | --- | --- | --- |
| `estate` | [Volkswagen Golf Mk4](https://blendswap.com/blend/3469) | Jay-Artist | Blend Swap |
| `coupe` | [BMW M4](https://www.blenderkit.com/asset-gallery-detail/ade0d0cf-a3ec-4c9c-b242-a7b6abb27a9d/) | Seatla Morake | BlenderKit |
| `deux` | [Citroën 2CV](https://www.blenderkit.com/asset-gallery-detail/6c5dcc73-59a9-4b4e-b24a-e904cf01a3ab/) | FLIGHTS GEAR | BlenderKit |
| `kombi` | [Volkswagen T1 camper van](https://blendswap.com/blend/28688) | dj3dim | Blend Swap |
| `q3` | [Land Rover Defender](https://www.blenderkit.com/asset-gallery-detail/c8c7fcaa-9bbe-4233-af38-a750f3e568b5/) | F.Z Studio | BlenderKit |
| `tesla` | [Suzuki Jimny](https://www.blenderkit.com/asset-gallery-detail/4553ec8d-8a86-4c80-b53f-e7209c354cbe/) | Denis Nikolaichuk | BlenderKit |
| `alto` | [Honda Civic](https://www.blenderkit.com/asset-gallery-detail/0586459d-b9c9-490e-8138-e87c45bf5a32/) | Alejandro Arias Zorrilla | BlenderKit |
| `fiat5` | [1973 Fiat 500](https://blendswap.com/blend/19230), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), recolored, with new wheels | b3dModeling | Blend Swap |
| `vespa` | [Vespa](https://blendswap.com/blend/5256), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), simplified and recolored | danikreuter | Blend Swap |
| `sedan` | [Mercedes Benz S-class](https://www.blenderkit.com/asset-gallery-detail/d55ba252-83d6-409d-aca8-b6a3cdbc6485/) | Jayrenn Reeve | BlenderKit |
| `roadster` | [Aprilia Mana 850](https://blendswap.com/blend/19568) | astrowhiz | Blend Swap |

The buses (`cityBus`, `bendy`), vans (`van`, `highVan`) and everyday cars (`city` hatchback, `saloon`, `wagon`, `mpv`) are our own models, drawn by `node tools/assets/models/bus.mjs`, `node tools/assets/models/vans.mjs` and `node tools/assets/models/cars.mjs`. They copy no downloaded mesh and no maker's design. All are sculpted: `sculpt.mjs` takes a smooth field that says where the body is, paints windows, lamps and trim on it and thins it to each level of detail (needs `meshoptimizer`).

Taxis use the saloon body with the city's taxi paint and a roof sign.

No vehicle uses the BlenderKit Royalty Free license anymore.


The assets below were listed as [CC0](https://www.blenderkit.com/docs/licenses/) at download. The repository contains optimized derivatives. The game makes no BlenderKit requests and needs no API key.

| Asset | Contributor | Use |
| --- | --- | --- |
| [Renault 4CV](https://www.blenderkit.com/asset-gallery-detail/6b5c8290-5a9a-4712-a699-89e98e22cda2/) | FLIGHTS GEAR | `quatre` classic |
| [Metal Bench](https://www.blenderkit.com/asset-gallery-detail/17208e80-4a12-4509-ac48-ed20ea923f87/) | Seatla Morake | Shortened to fit existing bench placements, simplified to 498 triangles |
| [Asphalt](https://www.blenderkit.com/asset-gallery-detail/7701b217-7af5-429f-80fe-a28ad42eab50/) | PBRPX | Secondary asphalt albedo and normal, resized to 1024 px |
| [Honda VRX 400](https://www.blenderkit.com/asset-gallery-detail/f663dcde-dc47-41a5-8bb0-f15449ff6f7a/) | Denis Nikolaichuk | `vrx` motorcycle with separate wheel meshes |
| [Urban Trash Bin](https://www.blenderkit.com/asset-gallery-detail/c5ffd9bb-9663-4653-83df-325f9d5ff5b2/) | ALEX SAMUSENKO | Street litter bin with custom lid and trim |
| [Outdoor Table Chair Set 01](https://www.blenderkit.com/asset-gallery-detail/c35fd7a7-7aa0-4940-94f4-f8eab073981f/) | Poly Haven | Café table and folding chairs |

Use the glTF binary versions for the vehicles. Run `tools/assets/models/convert.mjs` with the names above and verify all detail levels with `node --test tests/rolling.test.mjs`. Wheel faces behind the fenders must survive conversion because they rotate into view.

Rebuild the street props from the project root using `node tools/assets/models/terrace.mjs bin.glb cafe.glb` with the same offline dependencies as the vehicle converter. The output encodes millimetres. Keep chair centres aligned with the seated poses in `src/people/streetLife.js`.

## Trees and planting

All new library sources are CC0. The game ships the converted files, so builds and players need no store account.

- [Palm Tree Medium Dense](https://www.blenderkit.com/asset-gallery-detail/f9c65ca8-8ad7-4b2b-80c1-b3634862da1d/) by Amanpreet Bajwa, BlenderKit. Use the original blend file with [Pine Roots](https://polyhaven.com/a/pine_roots) by Rob Tuytel, Poly Haven. The Blender command in `tools/assets/models/trees.py` creates `src/nature/treeMeshes.json` from the two models. The frond atlas uses the original Leaf_01 BC and OP maps for colour and alpha at 1024 px.
- [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) and [Bark Platanus](https://polyhaven.com/a/bark_platanus), Poly Haven. The diffuse and OpenGL normal maps are WebP at 512×1024 and 768×768 respectively. The original lighter mottled bark remains on plane trees. The darker scan covers other trunks and roots.
- [Park Dirt](https://polyhaven.com/a/park_dirt) by Christopher Melani, Poly Haven. The soil bed uses a 384 px diffuse texture with vertex shading beneath the root collar.

## People and vehicles

Vehicles are made from models by others (the originals are not in this repository; see Vehicle sources above). People and walks: Microsoft Rocketbox Avatar Library, © Microsoft Corporation (MIT, `public/models/ROCKETBOX-LICENSE.txt`). Not affiliated with any vehicle maker.
