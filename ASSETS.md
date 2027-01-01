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
| `underground-vigna-randanini.json` in the same folder: the plan of the catacomb | Soprintendenza Speciale Archeologia Belle Arti e Paesaggio di Roma, [SITAR](https://www.archeositarproject.it/open-data/), finds 17087 and 17088 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). SITAR's map says so, its questions and answers say CC BY 4.0: the stricter one is kept. The file built from it is offered under the same license |
| `underground-priscilla.json` in the same folder, and `cities/roma/priscilla-1864.json`: the plan of the catacomb | G. B. and M. S. de Rossi, [La Roma sotterranea cristiana, volume I](https://archive.org/details/laromasotterrane01ross), Rome 1864, second part, page 32, traced by hand | Public domain |
| `underground-san-callisto.json` in the same folder, and `cities/roma/san-callisto-1873.json`: the plan of three levels of the catacomb | F. X. Kraus, [Roma sotterranea](https://archive.org/details/romasotterranead00ross), Freiburg 1873, after G. B. and M. S. de Rossi | Public domain |
| `underground-sant-agnese.json` in the same folder, and `cities/roma/sant-agnese-1880.json`: the plan of the catacomb | M. Armellini, [Il cimitero di S. Agnese sulla via Nomentana](https://archive.org/details/ilcimiterodisagn00arme), Rome 1880, plate XVII, traced | Public domain |
| `underground-marcellino-pietro.json` in the same folder, and `cities/roma/marcellino-pietro-1905.json`: the historic centre of the catacomb | O. Marucchi, [Le catacombe romane](https://archive.org/details/lecatacomberoman00maru), Rome 1905, page 268, traced by hand | Public domain |
| `underground-san-sebastiano.json` in the same folder, and `cities/roma/san-sebastiano.json`: galleries of the catacomb | A printed plan on a lantern slide of [KU Leuven](https://www.europeana.eu/item/2024903/photography_ProvidedCHO_KU_Leuven_9989483870101488), traced by hand | Public domain |
| `underground-porta-maggiore.json` and `underground-villa-torlonia.json` in the same folder, and the files of the same names in `cities/roma/` | Made for this game from published measurements, see `docs/underground.md` | Facts only, nothing copied |
| `underground-scipioni.json`, `-circo-massimo`, `-domitilla`, `-colosseo` and `-domus-tiberiana` in the same folder | SITAR, as above, finds 12562 and 12563, 15998, 18704, 17128, 11176 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the same for the files built from them |
| `cities/roma/public/museums/galleria-borghese/`: 6 pictures | Sailko, Wikimedia Commons: [Diana and her Nymphs](https://commons.wikimedia.org/wiki/File:Domenichino%2C_la_caccia_di_diana%2C_1616-17%2C_01.jpg), [Portrait of a Man](https://commons.wikimedia.org/wiki/File:Raffaello%2C_ritratto_d%27uomo%2C_1502_circa.jpg), [Danaë](https://commons.wikimedia.org/wiki/File:Correggio%2C_danae%2C_1530-31%2C_01.jpg), [Madonna and Child with Saint John and Angels](https://commons.wikimedia.org/wiki/File:Sandro_botticelli_e_aiuti%2C_madonna_col_bambino%2C_san_giovannino_e_angeli%2C_1488_ca._01.jpg), [Portrait of a Boy](https://commons.wikimedia.org/wiki/File:Gianlorenzo_bernini%2C_ritratto_di_fanciullo%2C_1623-24_(gall._borghese)_02.jpg), [Gallery of the Emperors, wall](https://commons.wikimedia.org/wiki/File:Roma%2C_galleria_borghese%2C_galleria_degli_imperatori_01.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Changed: cut to what they show, straightened, made smaller |
| `cities/roma/public/museums/galleria-borghese/`: 1 pictures | Daderot, Wikimedia Commons: [Madonna and Child](https://commons.wikimedia.org/wiki/File:Madonna_and_Child_by_Perugino%2C_c._1498%2C_oil_on_panel_-_Galleria_Borghese_-_Rome%2C_Italy_-_DSC04630.jpg) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Changed: cut to what they show, straightened, made smaller |
| `cities/roma/public/museums/galleria-borghese/`: 31 pictures | Fabrizio Garrisi, Wikimedia Commons: [Country Dance](https://commons.wikimedia.org/wiki/File:60-_Guido_Reni%2C_Danza_campestre%2C_circa_1601-02.jpg), [Sibyl](https://commons.wikimedia.org/wiki/File:55-_Domenico_Zampieri_il_Domenichino%2C_Sibilla%2C_1616-17_-FG55.jpg), [The Concert](https://commons.wikimedia.org/wiki/File:46-_Gerrit_van_Honthorst_(Gherardo_delle_Notti)%2C_Il_Concerto%2C_1610-21_-FG01.jpg), [Concert](https://commons.wikimedia.org/wiki/File:48-_Lionello_Spada%2C_Il_Concerto%2C_circa_1614_-FG01.jpg), [Portrait of Marcello Sacchetti](https://commons.wikimedia.org/wiki/File:60-_Pietro_Berrettini_da_Cortona%2C_Ritratto_di_Marcello_Sacchetti%2C_circa_1626_-FG60.jpg), [Spring: The Toilet of Venus](https://commons.wikimedia.org/wiki/File:55-_Francesco_Albani%2C_La_toletta_di_Venere_(la_Primavera)%2C_1616-17_-FG01.jpg), [Summer: Venus in Vulcan’s Forge](https://commons.wikimedia.org/wiki/File:55-_Francesco_Albani%2C_Venere_nella_fucina_di_Vulcano_(l%27Estate)%2C_1616-17_-FG02.jpg), [Autumn: Venus and Adonis](https://commons.wikimedia.org/wiki/File:55-_Francesco_Albani%2C_Venere_e_Adone_(l%27Autunno)%2C_1616-17_-FG03.jpg), [Winter: The Triumph of Diana](https://commons.wikimedia.org/wiki/File:55-_Francesco_Albani%2C_Il_trionfo_di_Diana_(l%27Inverno)%2C_1616-17_-FG04.jpg), [Mariano Rossi hall, ceiling](https://commons.wikimedia.org/wiki/File:Mariano_Rossi%2C_Affreschi_della_volta_del_Salone_d%27ingresso_FG01.jpg), [Paolina, ceiling](https://commons.wikimedia.org/wiki/File:20-_Galleria_Borghese%2C_volta_della_Sala_della_Paolina_-FG00.jpg), [David, ceiling](https://commons.wikimedia.org/wiki/File:01-_Galleria_Borghese%2C_Volta_della_Sala_del_David_-FG04.jpg), [Apollo and Daphne, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_volta_della_Sala_di_Apollo_e_Dafne_-FG10.jpg), [Gallery of the Emperors, ceiling](https://commons.wikimedia.org/wiki/File:08-_Galleria_Borghese%2C_volta_della_Sala_degli_Imperatori_-FG08.jpg), [Hermaphrodite, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_Volta_della_Sala_dell%27Ermafrodito_-FG03.jpg), [Aeneas and Anchises, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_volta_della_Sala_di_Enea_e_Anchise_-FG03.jpg), [Egyptian room, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_Volta_della_Sala_Egizia_-FG10.jpg), [Silenus, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_Volta_della_Stanza_del_Sileno_-FG10.jpg), [Dido, ceiling](https://commons.wikimedia.org/wiki/File:07-_Galleria_Borghese%2C_volta_della_Sala_di_Didone_-FG01.jpg), [Hercules, ceiling](https://commons.wikimedia.org/wiki/File:30-_Volta_della_Sala_di_Ercole_della_Galleria_Borghese_FG06.jpg), [Lanfranco’s loggia, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_Volta_della_Loggia_del_Lanfranco_-FG10.jpg), [Helen and Paris, ceiling](https://commons.wikimedia.org/wiki/File:10-_Galleria_Borghese%2C_Volta_della_Sala_di_Paride_e_Elena_-FG10.jpg), [Psyche, ceiling](https://commons.wikimedia.org/wiki/File:10-_Volta_della_Sala_di_Psiche%2C_Pietro_Novelli_e_Giovanni_Battista_Marchetti_-FG10.jpg), [Mariano Rossi hall, wall](https://commons.wikimedia.org/wiki/File:Galleria_Borghese%2C_Salone_d%27ingresso_%27Mariano_Rossi%27_-FG01.jpg), [Paolina, wall](https://commons.wikimedia.org/wiki/File:10-_Paolina_Room_-_Galleria_Borghese_Rome_-_FG10.jpg), [David, wall](https://commons.wikimedia.org/wiki/File:01-_Galleria_Borghese%2C_Sala_II%2C_Sala_del_David_-FG01.jpg), [Apollo and Daphne, wall](https://commons.wikimedia.org/wiki/File:05-_Galleria_Borghese%2C_Sala_III%2C_Stanza_di_Apollo_e_Dafne_-FG05.jpg), [Hermaphrodite, wall](https://commons.wikimedia.org/wiki/File:01-_Galleria_Borghese%2C_Sala_dell%27Ermafrodito_-FG00.jpg), [Aeneas and Anchises, wall](https://commons.wikimedia.org/wiki/File:01-_Galleria_Borghese%2C_Sala_di_Enea_e_Anchise%2C_ex_Stanza_del_Gladiatore_-FG01.jpg), [Egyptian room, wall](https://commons.wikimedia.org/wiki/File:01-_Galleria_Borghese%2C_Sala_Egizia_-FG01.jpg), [Silenus, wall](https://commons.wikimedia.org/wiki/File:06-_Galleria_Borghese%2C_Stanza_del_Sileno_-FG06.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changed: cut to what they show, straightened, made smaller |
| the other 27 paintings in the same folder | Wikimedia Commons, the file of each is named in `museum.json` | Public domain. For uses that earn money, Italian law asks for the museum's permission: see `docs/museums.md` |
| `sculptures/paolina.json` in the same folder | [Venus Victrix 3D Printable (Raw)](https://zenodo.org/records/10318358) by adelin, a 3D scan | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: cut, turned, reduced to fewer triangles |
| `sculptures/david.json` in the same folder | [Bernini’s David](https://archive.org/details/thingiverse-2885108) by Ashley (Pink_Iguanas), a 3D scan | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: cut, turned, reduced to fewer triangles |
| `sculptures/amaltea.json` in the same folder | [La capra Amaltea con Giove bambino e un faunetto](https://zenodo.org/records/10226994) by pablomarroquin, a 3D scan | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: cut, turned, reduced to fewer triangles |
| The plan of its ground floor | Percier and Fontaine, *Choix des plus célèbres maisons de plaisance de Rome et de ses environs*, 1809, plate XXII, [scan of the Getty Research Institute](https://archive.org/details/gri_33125008635019) | Public domain |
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
