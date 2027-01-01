# What the code license does not cover

The [MIT license](LICENSE) covers the code of Annamo and the models, drawings and pictures made for it. The data, photographs, models, fonts and recordings below come from others, or are built from what others made, and keep their own terms. If you reuse a file listed here, follow its terms, not MIT. [Barcelona's notes](cities/barcelona/README.md), [the models' notes](tools/assets/models/README.md) and each city's `credits.html` say in more detail where things come from.

## Map and city data

| Files | Source | Terms |
| --- | --- | --- |
| `cities/barcelona/roofs.json` | Institut Cartogràfic i Geològic de Catalunya, [LiDAR Territorial v3r1, 2021–2023](https://www.icgc.cat/ca/Geoinformacio-i-mapes/Dades-i-productes/Elevacions/Elevacions-territorial/LiDAR-Territorial), fitted to the municipal map by Annamo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/world/`, `src/world-*.json` | OpenStreetMap contributors, Overture Maps Foundation, EUBUCCO, Microsoft building footprints | ODbL; the built map is offered under the same license |
| the same | Ajuntament de Barcelona (municipal map, orthophoto, Open Data BCN), Instituto Geográfico Nacional | CC BY 4.0 |
| the same | Institut Cartogràfic i Geològic de Catalunya (LiDAR heights in Sant Adrià de Besòs) | CC BY 4.0 |
| the same | Dirección General del Catastro (buildings in Sant Adrià de Besòs, INSPIRE service) | Free reuse, naming the source |
| the same | Terrain Tiles on AWS (Mapzen, including Copernicus EU-DEM) | [Their attribution terms](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| the same | Overture Maps places | CDLA-Permissive-2.0 and other open licenses |
| `edge.json` in each `world/`, `data/beyond-*.json`: the far houses past the city limit | Overture Maps buildings (OpenStreetMap contributors and others) | ODbL |
| `public/world/beyond.webp` | Ajuntament de Barcelona / ICGC orthophoto | CC BY 4.0 |
| `cities/barcelona/platforms.json`: what the metro's platforms and halls are made of | Shortened from a work of others, see the license | [MIT](public/third-party-license.txt) |
| `cities/barcelona/kiosks.json` | Overture Maps places, OpenStreetMap and the municipal map | CDLA-Permissive-2.0, ODbL and CC BY 4.0 |
| `data/seen-*.txt` and `data/index-*.json` | Notes made from Mapillary photographs, and the walls they belong to | CC BY-SA 4.0 and ODbL |
| bus and tram timetables, routes and stops in `public/world/` | TMB, AMB, FGC and TRAM Barcelona GTFS feeds | The terms of each publisher |
| `cities/roma/public/world/` | OpenStreetMap contributors and Overture Maps | ODbL |
| `cities/*/pitches.js` | OpenStreetMap contributors and Overture Maps | ODbL |
| the same | Regione Lazio, Carta Tecnica Regionale | CC BY 4.0 |
| `places.json` and `uses.json` in the same folder: churches, schools and other special buildings | Roma Capitale, [GeoRoma](https://geoportale.comune.roma.it/), Carta per la Qualità, layer of special buildings | The layer names no license. Used as open data under art. 52 of Italy's Codice dell'amministrazione digitale, naming the source; the city website's [legal notes](https://www.comune.roma.it/web/it/note-legali.page) keep the rights to its own contents |
| `places.json` in the same folder: the city's nurseries and preschools | Roma Capitale, [open data](https://dati.comune.roma.it/), datasets d158 and d156, school year 2022-23, updated 2023-02-21 | CC BY (the portal names no version) |
| the same: where their street numbers are | Overture Maps, addresses (OpenAddresses, Italy) | CC BY 4.0 |
| `history-kings.json`, `-republic`, `-empire` and `-middle` in the same folder: ground plans of other times, and the ancient marble plan | Soprintendenza Speciale Archeologia Belle Arti e Paesaggio di Roma, [SITAR](https://www.archeositarproject.it/open-data/), layers `v_st_archaeo_part` and `forma_urbis`, fetched 2027-01-01 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the same for the files built from them |
| `cities/roma/ancient.json` and `cities/roma/public/ancient/`: the city of AD 320, with places and sizes of monuments read from the survey's plans. Houses, lanes, trees and most of what stands above the plans are made up | SITAR, as above; the ground is the game's own height map | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `cities/roma/public/ancient/models.json`: the shapes of ten monuments of that city | [Roma · AD 180](https://github.com/res-publicae/roma) by res-publicae, thinned, turned and fitted to the plans. Its textures and figures are not used. The made-up houses follow its examples in our own code (`src/antiquity/fronts.js`, `surface.js`) | [MIT](cities/roma/public/ancient/LICENSE.txt) |
| `underground-vigna-randanini.json` in the same folder: the plan of the catacomb | Soprintendenza Speciale Archeologia Belle Arti e Paesaggio di Roma, [SITAR](https://www.archeositarproject.it/open-data/), finds 17087 and 17088 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). SITAR's map says so, its questions and answers say CC BY 4.0: the stricter one is kept. The file built from it is offered under the same license |
| `underground-priscilla.json` in the same folder, and `cities/roma/priscilla-1864.json`: the plan of the catacomb | G. B. and M. S. de Rossi, [La Roma sotterranea cristiana, volume I](https://archive.org/details/laromasotterrane01ross), Rome 1864, second part, page 32, traced by hand | Public domain |
| `underground-san-callisto.json` in the same folder, and `cities/roma/san-callisto-1873.json`: the plan of three levels of the catacomb | F. X. Kraus, [Roma sotterranea](https://archive.org/details/romasotterranead00ross), Freiburg 1873, after G. B. and M. S. de Rossi | Public domain |
| `underground-sant-agnese.json` in the same folder, and `cities/roma/sant-agnese-1880.json`: the plan of the catacomb | M. Armellini, [Il cimitero di S. Agnese sulla via Nomentana](https://archive.org/details/ilcimiterodisagn00arme), Rome 1880, plate XVII, traced | Public domain |
| `underground-marcellino-pietro.json` in the same folder, and `cities/roma/marcellino-pietro-1905.json`: the historic centre of the catacomb | O. Marucchi, [Le catacombe romane](https://archive.org/details/lecatacomberoman00maru), Rome 1905, page 268, traced by hand | Public domain |
| `underground-san-sebastiano.json` in the same folder, and `cities/roma/san-sebastiano.json`: galleries of the catacomb | A printed plan on a lantern slide of [KU Leuven](https://www.europeana.eu/item/2024903/photography_ProvidedCHO_KU_Leuven_9989483870101488), traced by hand | Public domain |
| `underground-porta-maggiore.json` and `underground-villa-torlonia.json` in the same folder, and the files of the same names in `cities/roma/` | Made for this game from published measurements, see `docs/underground.md` | Facts only, nothing copied |
| `underground-scipioni.json`, `-circo-massimo`, `-domitilla`, `-colosseo` and `-domus-tiberiana` in the same folder | SITAR, as above, finds 12562 and 12563, 15998, 18704, 17128, 11176 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the same for the files built from them |
| Rome's timetables in the same folder | Roma Servizi per la Mobilità | CC BY-SA 4.0 |

## Photographs

| Files | Source | Terms |
| --- | --- | --- |
| `src/tex/parts.webp`, and the house fronts described in `public/world/fronts.json` | Mapillary contributors, listed in [PHOTOS.md](PHOTOS.md) and each city's `PHOTOS.md` | CC BY-SA 4.0 |
| surface scans, leaves and skies in `src/tex/`, rooms behind the windows of homes and offices | ambientCG; some tree and soil textures from Poly Haven and BlenderKit | CC0 |
| Rome's sky, roof tiles and plaster in `cities/roma/tex/` (`sky_day`, `roofTiles`, `roofTiles_h`, `plaster`, `plaster_n`, and the same in `small/`) | Poly Haven: [Circus Maximus 1](https://polyhaven.com/a/circus_maximus_1) and [2](https://polyhaven.com/a/circus_maximus_2), [Clay Roof Tiles 02](https://polyhaven.com/a/clay_roof_tiles_02), [Red Plaster Weathered](https://polyhaven.com/a/red_plaster_weathered), changed | CC0 |

## Generated pictures

| Files | What they are | Terms |
| --- | --- | --- |
| shop interiors (`public/shopRooms.webp`, `shopBehind.webp`, `shopDepth.webp`, the same under `cities/`, `tools/assets/room_sources/shops.png`), 16 apartment layouts (in `public/homeRooms.webp` and `homeDepth.webp`, `tools/assets/room_sources/homes.png`) | Made with an AI image generator for this game | MIT, as far as they can be protected at all |
| bus shelter posters (`src/tex/shelterAds.webp`) | Made with an AI image generator, with invented brands and events | the same |

## Models

| Files | Source | Terms |
| --- | --- | --- |
| ways of building, beach furniture and lines of hulls in Badalona (`cities/barcelona/facts.js`, `cities/barcelona/drawings/sand.js`, `marina.js`) | drawn anew after [Volta](https://github.com/jcllobet/volta), © 2026 jcllobet | MIT |
| people and their walks in `public/models/`, and `public/roomPeople.webp` | Microsoft Rocketbox Avatar Library, © Microsoft Corporation | [MIT](public/models/ROCKETBOX-LICENSE.txt) |
| `public/models/citadis.json` | [Adelaide Alstom Citadis 302](https://sketchfab.com/3d-models/adelaide-alstom-citadis-302-original-6ee414e9f05347ca9b3f1e0e062b99c0) by MiguelRamos, changed | CC BY 4.0 |
| other vehicles in `public/models/` | see [Vehicle sources](tools/assets/models/README.md#vehicle-sources); the buses, vans, hatchback, sedan, wagon and MPV are our own | CC0, except those below; our own are MIT |
| Barcelona's landmarks in `public/monuments/` | Shapes made from a work of others, changed; measured with ICGC laser scans (CC BY 4.0). The statues on the two monuments are by the authors named in `cities/barcelona/credits.html` | [MIT](public/third-party-license.txt); ICGC and statues CC BY 4.0 |
| `public/models/city-bike.bin` | [Mountain Bike [Unibike Mission 2010]](https://blendswap.com/blend/11678) by hilux (Blend Swap), simplified, repainted, with a new rim | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/fiat5.json` | [1973 Fiat 500](https://blendswap.com/blend/19230) by b3dModeling (Blend Swap), recolored, with new wheels | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/vespa.json` | [Vespa](https://blendswap.com/blend/5256) by danikreuter (Blend Swap), simplified and recolored | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| trees, palms and street furniture | BlenderKit and Poly Haven, listed in [tools/assets/models](tools/assets/models/README.md) | CC0 |
| Rome's monuments in `cities/roma/public/monuments/` | [Offlined Landmarks 3D](https://github.com/Aruvaro-Chulvi/OfflinedLandmarks3D) by Álvaro C. Chulvi, changed | CC BY 4.0 |
| Rome's statues and fountains in the same folders | Scans from Objaverse 1.0 and Sketchfab by way of Zenodo, each named in `cities/roma/credits.html`, changed | CC BY 4.0 |

## Speed of graphics cards

The tables that tell a slow Android phone from a quick one come with [detect-gpu](https://github.com/pmndrs/detect-gpu) (MIT), made from results of [GFXBench](https://gfxbench.com).

## Fonts, icons and sound

| Files | Source | Terms |
| --- | --- | --- |
| `public/fonts/` | Oswald, Pacifico, Playfair Display | SIL Open Font License, next to each font |
| pictograms on traffic signs | Font Awesome | CC BY 4.0 |
| sound effects and engines, `public/audio/fx-*` and `motor-*`, and `public/sfx/` | Freesound recordings, each listed in [docs/sounds.md](docs/sounds.md) | CC0 |
| voices and announcements: the other recordings in `public/audio/`, those in `public/metro/`, `public/stops/` and the same folders under `cities/` | Generated with [ElevenLabs](https://elevenlabs.io/) | Not licensed for reuse here; [ElevenLabs' terms](https://elevenlabs.io/terms-of-use) apply |

## Names and marks

Annamo is an independent project. It is not affiliated with or endorsed by TMB, any other transport operator, vehicle maker, broadcaster, restaurant chain, city council or institution that appears in the game. Their names, logos and liveries belong to their owners, and the MIT license grants no right to them.
