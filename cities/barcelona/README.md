# SimBarna

Play it: https://bike-through-barcelona.algernon.workers.dev/

SimBarna is the Barcelona game of [Annamo](../../README.md), which builds browser games of real cities from open data. It is an independent project, not affiliated with any transport operator, vehicle maker, city council or institution that appears in it.

A browser game: ride an electric scooter through Barcelona, everything between the Ronda de Dalt and the Ronda Litoral and down to the beaches, made from open data. It starts in the middle of Plaça de Catalunya; the city map (M) takes you anywhere else.

Open the map (**M**, or tap the little one) for seven guided tours, among them a Modernisme loop, a climb up Montjuïc and a ridge ride over Collserola. Start at the first stop or join at the nearest one; the next stop becomes your waypoint as you arrive. The search finds streets, stations and public buildings, also by kind: “theatre”, “mercat”, “escuela”. Every tour can drive itself: choose **Autopilot** in its panel or press **P**. Shift goes faster, and steering or braking gives you the wheel back.

## Data and how to rebuild it

Rebuild the city (Python with pyarrow, requests, shapely, scipy, opencv):

    B="2.040 41.305 2.240 41.475"; R=data/raw
    python tools/fetch_city.py $R/city
    python tools/fetch_overture.py $R/bcn $B segment building building_part infrastructure land_use water division_area
    python tools/plan_city.py $R/bcn/segment.json $R/bcn/division_area.json $R/plan.json      # what lies between the Rondas
    python tools/fetch_mtm.py $R/mtm $R/plan.json                    # the city's 1:1000 map, slowly
    python tools/fetch_relief.py $R/relief.npz 13 1.93 41.24 2.35 41.56
    python tools/fetch_ortho.py $R/plan.json $R/ortho.webp 3.4     # for a plan of new ground alone, add public/world/city.json
    python tools/heights.py $R/mtm $R/relief.npz $R/plan.json $R/heights.npz
    python tools/cut_city.py $R/bcn $R/city $R/plan.json $R/cut
    tools/build_all.sh python $R squares                             # some 130 squares, four at a time
    python tools/trim.py squares $R/plan.json $R/bcn/division_area.json $R/bcn/land_use.json trimmed   # off with what lies past the city line
    python tools/audit.py trimmed --fix                              # nothing in a lane, on a crossing or inside a house: what is, goes
    python tools/build_far.py trimmed/plan.json $R/heights.npz $R/relief.npz $R/ortho.webp trimmed public/world
    python tools/facades.py trimmed public/world/facades.json
    python tools/restore_floors.py               # reviewed Catastro corrections for the shipped tiles
    python tools/build_lamps.py                  # cross-tile light spill
    python tools/build_botany.py $R/botany       # register inventory species against the final tiles
    python tools/build_transit.py $R/transit     # GTFS archives, metro entrances and route timetables
    node --test tests/transit.test.mjs
    python tools/build_trades.py                 # refresh the 2024 street-level census
    python tools/fill_gaps.py $R/Barcelona.osm.pbf $R/footprints/*.csv.gz   # buildings the city's map lacks
    python tools/restand.py                      # each separate building on its own ground
    python tools/build_places.py $R/Barcelona.osm.pbf  # schools, hospitals, markets, churches: names and kinds (or an Overpass export)
    python tools/build_uses.py $R/Barcelona.osm.pbf $R/cert*.json $R/eq-*.json   # what each building is for; last, as it reads places.json
    python tools/small_structures.py $R/bcn/building.json --write && python tools/restand.py   # doubtful little blocks go, open roofs become canopies; after places and uses
    python tools/build_tours.py $R/Barcelona.osm.pbf   # guided tours along the streets
    python tools/skin/panes.py                   # after rebuilding skin sheets (Pillow, NumPy, SciPy)
    python tools/skin/balconies.py               # likewise: the balconies in the photographs
    PYTHON=python tools/rondas/build.sh          # the Rondas and the tunnels, into the finished squares; read the note at its top first
    python tools/parking.py $R/trams.json $R/Barcelona.osm.pbf --write   # parked cars only in the city's bays, motorbikes only in mapped parking
    # When room pictures change, build both base sets before packing the alternatives.
    python tools/shop_rooms.py sheet.webp $R/rooms   # 32 original shops
    python tools/home_rooms.py $R/homes   # 12 homes and 8 offices from panoramas
    python tools/room_variants.py $R/rooms public tools/room_sources/{shops,homes}.png
    python tools/shop_scale.py   # update ROOMS in src/buildings/shopRooms.js and FLATS in src/buildings/homeRooms.js
    python tools/carriageways.py $R/kerbs Barcelona.osm.pbf --write   # reopens streets the pavement swallowed; before the signs
    python tools/signs_seen.py $R/signs && python tools/signs.py $R/signs --write   # traffic signs; after everything that moves lamps, trees or houses
    node tools/sign_sheet.mjs   # their faces; always after signs.py
    python tools/bus_stops.py $R/bcn/infrastructure.json --write   # which bus stops have a shelter and which only a post; last
    python tools/beaches.py $R/bcn/land.json --write   # sand on the beaches and their slope into the sea; fetch_overture.py needs the layer `land` for it
    curl -o $R/fountains.json 'https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?resource_id=e395404f-371f-4908-bea1-a5383f6eebc5&limit=1000'
    python tools/water.py $R/bcn/water.json $R/fountains.json --write   # kinds of water, jets and the shoreline; last of all
    python tools/seafront.py $R/bcn/land_use.json --write   # the waterfront on two levels; after beaches.py or anything that moves heights.json; fetch_overture.py needs the layer `land_use`
    python tools/traffic_counts.py $R/counts --write   # how many vehicles a day each street carries; after street names or lines change
    python tools/forest.py $R/bcn            # where the woods' trees may stand (Pillow); needs the Overture layers land, land_use, segment, building, water

Curbs, houses, floors, heights, trees, lamps, signals, benches, parking, bus stops and the aerial photograph: Ajuntament de Barcelona, Mapa Topogràfic Municipal, orthophoto and Open Data BCN (CC BY 4.0). Street names, directions and the rest of the map: OpenStreetMap contributors, Overture Maps Foundation (ODbL; `public/world/` is offered under the same license). Hills beyond the city: Terrain Tiles on AWS (Mapzen; EU-DEM, produced with Copernicus data, and others).
Three corrected floor counts come from Dirección General del Catastro, [INSPIRE Buildings, Barcelona 08900](https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/08/08900-BARCELONA/A.ES.SDGC.BU.08900.zip), 21 August 2026. Run `python tools/audit_heights.py path/to/A.ES.SDGC.BU.08900.zip` to flag single-volume footprints with at least 80% intersection over union and a discrepancy of two or more floors. Review candidates against the municipal orthophoto before updating `tools/restore_floors.py`. Heights use the game's standard storey spacing. The corrections affect the street-level tiles only.

## After changing the world

The tools write into the finished squares, so one change can undo another's work. `WORK` is the folder each tool keeps its downloads in.

| After | Run, in this order |
| --- | --- |
| lanes | `bike_lanes.py WORK --write`, `street_posts.py WORK --write`, `clear_lanes.py --write`, `build_lamps.py` |
| pavements, houses, lanes or street furniture | `terraces.py WORK --write`, `clear_lanes.py --write`, `build_lamps.py` |
| `street_posts.py` | `clear_lanes.py --write`, `build_lamps.py`, `squares.py` |
| anything that changes `units`, or `restand.py` | `twins.py` |
| ponds, lawns, beaches or heights | `water.py` with `--write` |
| `heights.json` or the pavements by the sea | `seafront.py` with `--write` |
| `heights.json` by the Besòs, or `6_-6.json` | `river.py` with `--write` |
| anything that adds or removes trees | `build_botany.py WORK`, or those trees lose their species |
| `carriageways.py` | `signs.py`, then `sign_sheet.mjs` (the order of the faces must match) |
| `clear_lanes.py` | `bus_stops.py`, then `node tools/snap_stops.mjs --write` |
| `build_far.py` | carry the Rondas' `dry` rings in `heights.json` over, or run `rondas/build.sh` again |

On a conflict in `public/world`, take the other side's files and run the tools for your own change again.

The map grew from the Rondas to the city line without a rebuild: `tools/extend.py` plans the new ground, fits the heights and merges fresh squares into the old ones (see the note at its top). After a merge run `clear_lanes.py --write`, `twins.py` and `build_lamps.py`.

Beyond the city line there is no municipal map to build from. `tools/town.sh` adds a town from data that covers all of Spain or Catalonia, and Sant Adrià de Besòs is the first. Streets, bridges, parks, trees and lamps come from Overture Maps. Outlines, floors, years and uses of the houses come from the Catastro. The coast and the names of the shops come from Overture Maps too. How high houses, ground and bridges stand comes from the laser survey of the ICGC. `tools/registry_survey.py` puts all that into the form of the municipal survey, and the usual tools take it from there. `tools/enlarge.py keep` puts back whatever they touched outside the plan. Kerbs are drawn from the class and lanes of a street and not measured; no bar or shop there has a name, and stops without a recording stay silent.

L'Hospitalet de Llobregat was added the same way, from the registry's files of the whole town (`tools/catastro.py whole`), with the laser heights read off pictures of the ICGC's surface model (`tools/outlines.py`). After the town, `tools/build_transit.py --add` gives it its metro exits and the buses the game lacked, leaving the city's as they were; then `open_roads.py`, `build_places.py`, `pitches.py` and `horizon.py edge`. The towers by the Plaça d'Europa and the Gran Via (Porta Fira, Torre Realia, the hotel by Jean Nouvel and the Hyatt) stand on the outlines of the land registry, with their published heights; their looks are drawn by eye (`drawings/hospitalet.js`), as are the ribbed halls of Fira Gran Via and the waving roof beside them, the banded wards of Bellvitge hospital with a helipad, and the hermitage of Bellvitge, all on the registry's outlines; where the walkway's roof runs and how high is a guess. No terrace permits are published there, so its café tables are invented.

The Besòs has a bed of its own, as the waterfront of the Barceloneta has (`river.json`, by `tools/river.py`). Its walls, the meadows between them and the level of the water are read off the ICGC's LiDAR in a section every 12 m, from the Pont del Molinet to the sea. The ramps down and the ways through the park follow OpenStreetMap contributors (ODbL). Nobody surveyed what lies under water: that the river is about a metre deep, over sand and pebbles, is a guess, and so is the sand with its seagrass off the beaches. The reeds, the railings and the width of the ramps are estimates. The footbridge at Passeig d'Antonio Machado is still being built; here it is already open, and its look is made up.

`tools/rondas/build.sh` starts from the squares as they were at commit 078446f, which only the history of the original repository holds. In a repository with a fresh history, put those squares into its `before` folder by hand.

## Metro stations and voices

A station with its real looks is one entry in `PLATFORMS` (`facts.js`); `look()` in `src/subway/stations.js` makes the generic ones. What their walls, floors, ceilings and benches are made of comes from the station descriptions of [Volta](https://github.com/jcllobet/volta), in `platforms.json` (`SURVEY`); `node tools/volta_stations.mjs VOLTA_DIR` makes it anew and `src/subway/surveyed.js` reads it. Platforms between the tracks and platforms one above the other are still drawn as two along the walls. List the photographs you read it from in `public/PHOTOS.md`, and compare game and photograph from the same spot with `__game.below.put('Urgell', x, z, yaw)`. `tools/metro_lines.py` makes the data. A new or renamed station or stop needs a new recording (`tools/metro_voice.mjs`), and a test tells which are missing.

## Photographed fronts

To correct balconies that are wrong, look with `tools/skin/balconies.py --look DIR` and add to its `LEAST` list, not to `balconies.json`. See also [tools/skin](../../tools/skin/README.md).

## Sources and what is estimated

The grass blades (`src/nature/blades.js`, on all green ground), tufts and shrubs in parks (`src/nature/greenery.js`) grow on the park, garden and flowerbed outlines of the city's map, and grow wild where the woodland map has trees. Which shrub stands where is made up.

The outlines of the beaches come from [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL). Their slope into the water is an estimate. `src/nature/beach.js` draws the sand, its wet edge and the waves that run up it.

From Carrer de Pepe Rubianes to the Hotel Arts the waterfront stands on two levels. The wall, its stairs, ramps and footbridge follow OpenStreetMap contributors (ODbL), through Overture Maps, release 2026-12-16. The upper heights are those of the street on the municipal map; the lower ones are read off the beach and good to some 30 cm. Railings, lamps, the long bench, the shade sails and L'Estel Ferit are drawn by eye from photographs. The names and places of the ten restaurants below the wall come from Overture Maps (places, CDLA-Permissive-2.0); their fronts and colors are made up. `tools/seafront.py` writes `public/world/seafront.json`, `src/shared/land.js` lays the two grounds against each other and `cities/barcelona/drawings/seafront.js` draws what stands there.

The Parc de les Glòries, as finished in 2025, is laid by `tools/glories.py`: its paving, great lawn, beds, playgrounds, dog runs and fences follow OpenStreetMap contributors (ODbL), through Overture Maps, release 2026-12-16. `cities/barcelona/drawings/gloriesPark.js` plants the beds and draws the canopy, the raised rings of the playground, the cactus garden and the relief of the Meridian. Paving, lamps, bamboo and rings were compared with street photographs of Panoramax contributors, used as reference only; the canopy, the plants and the play equipment are estimates. Torre Glòries (`cities/barcelona/drawings/glories.js`) has its published height and outline; which square of its skin has which color is an estimate.

All lamp heads and wall lights use the same time-of-day control. Each tile rasterizes their light onto roads, pavements, paint and procedural walls. The lamp field stays fixed as you move.

Public buildings carry their real names, from OpenStreetMap contributors (ODbL), in `public/world/places.json`. The names are not written on the walls: when you pass one of these buildings, its name appears under the street name on the screen (`nearby()` in `src/buildings/places.js`). `src/buildings/places.js` gives each kind its look, which is an estimate. The best-known buildings, among them the Universitat, the Cathedral, Casa Batlló, La Pedrera, the Casa de les Punxes, Sant Pau and the iron markets, are drawn by hand in `src/landmarks/`, after street photographs by Mapillary contributors used as reference only. The landmarks of the skyline (Hotel W, Hotel Arts, Palau Sant Jordi, the Montjuïc tower and others) stand on the outlines of the municipal map; their detail is an estimate. The same goes for the two towers and the red cabins of the port cable car, drawn after published figures and photographs used as reference only, for the City Hall, the Palau de la Generalitat, the royal palace on Plaça del Rei, Sant Pau del Camp and the monastery of Pedralbes, for Santa Maria del Pi, the Columbus monument and the Estació de França, and for the Palau Nacional (MNAC), Park Güell, Casa Vicens, Las Arenas, the waterfall in the Ciutadella park and the Edifici Fòrum. Montjuïc Castle, the Olympic Stadium, CaixaForum, Drassanes Reials, Castell dels Tres Dragons, Palau Güell, Casa Lleó Morera and Fundació Miró are drawn the same way; the outline of the castle and the width of the shipyard halls come from OpenStreetMap contributors (ODbL). The Parlament, L'Auditori, Sants station, Diagonal One, the Hotel Princess and Antares follow outlines from OpenStreetMap contributors (ODbL) and, except for the Parlament, street photographs on Panoramax used as reference only. The Disseny Hub follows [a photograph on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Barcelona_-_Disseny_Hub_Barcelona,_Museu_del_Disseny_de_Barcelona_4.jpg), as reference only. The Casa de les Punxes follows photographs on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Casa_de_les_Punxes) by Enfo (CC BY-SA 3.0), Enric and Michielverbeek (CC BY-SA 4.0), also as reference only. El Corte Inglés on Plaça de Catalunya stands on the municipal map; its heights and windows were measured in two photographs on Wikimedia Commons, [by Felix König](https://commons.wikimedia.org/wiki/File:El_Corte_Ingl%C3%A9s_Barcelona_Pla%C3%A7a_de_Catalunya_2013.jpg) (CC BY 3.0) and [at dusk in 2014](https://commons.wikimedia.org/wiki/File:El_Corte_Ingl%C3%A9s_(Pla%C3%A7a_Catalunya)_-_Barcelona_2014.JPG), and two night pictures there helped with the canopy. All are reference only. Its shop windows and its walls over the Ronda and Carrer de Fontanella are estimates.

The year a building was constructed and its main use come from the Dirección General del Catastro, as collected in [EUBUCCO v0.2](https://eubucco.com) (ODbL): 64,417 of 67,582 houses have an official year. `public/world/ages.json` holds the years in steps of three, `src/buildings/quarters.js` has a set of looks for each period from the 1850s to today, and houses copy the look of a photographed neighbor only if it is of their time. `tools/skin/relend.py` does the same for lent façade photographs. After a major reform the Catastro may give the year of the reform.

What a building is for is settled by fixed rules in `tools/build_uses.py`, not by eye. After the named places the Catastro's main use decides. For the rest it reads the building types of OpenStreetMap ([BBBike extract](https://download.bbbike.org/osm/bbbike/Barcelona/), ODbL), the [energy certificates](https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2) of the Generalitat de Catalunya, which tell homes from workplaces, and the facility lists of Open Data BCN (CC BY 4.0). Offices, hotels, industry and public buildings get no shops, and a look by kind and period; the look itself is an estimate. `public/world/uses.json` holds the result.

The municipal map does not say whether a small outline is a kiosk, a pergola or a house. `tools/small_structures.py` compares each one that stands alone with the buildings of [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, Microsoft, ODbL; Instituto Geográfico Nacional, CC BY 4.0) and takes away what no other map confirms. Known open roofs, such as filling stations, are drawn as canopies (`src/buildings/canopy.js`); their height and posts are estimates.

Café terraces stand where the city has allowed them: [permits for terraces on public ground](https://opendata-ajuntament.barcelona.cat/data/en/dataset/terrasses-comercos-vigents) of the first half of 2026 (Open Data BCN, CC BY 4.0), with their number of tables. `tools/terraces.py` lays the tables out on the free pavement nearest to each address; the exact layout and the furniture are estimates. The same tool sets the street kiosks of `data/kiosks.json`. Those away from the Rambla carry a kiosk's name in Overture Maps' places (release 2026-12-16, CDLA Permissive 2.0) or are kiosks in OpenStreetMap (ODbL). On the Rambla they stand within 3 m of where the city's Mapa Topogràfic Municipal (CC BY 4.0) draws them; that the 11 large boxes sell newspapers and the 13 small ones flowers is inferred from their size and stretch. Tables in the neighboring towns are invented.

Buildings that the municipal map lacks come from OpenStreetMap. [Microsoft's GlobalMLBuildingFootprints](https://github.com/microsoft/GlobalMLBuildingFootprints) (ODbL, release of 12 November 2026) confirms from the air that they stand and gives an average height where the map has none.

The woods, above all those of Collserola, follow the land cover of [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL). `tools/forest.py` keeps the 8 m cells free of roads, paths, buildings and water in `public/world/forest.json`, and `src/nature/forest.js` plants them. The single trees, and whether a stand is pine or holm oak, are invented.

Tree records come from Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), including [street trees](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-viari) from an [October 2026 archive](https://github.com/ariannabalducci/barcelona-heat-relief-kg/blob/13eb03b766d51b657cd6c7d68bbf5be5944eafa0/csv/arbrat-viari.csv), [green areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-zona) and [parks](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-parcs). Tree models share silhouettes, proportions and foliage colors by genus group. A match needs a trunk within 2.6 metres. Unmatched trees retain the original broad classifications.

Select a Metro diamond on the map to ride from the nearest street. [TMB](https://developer.tmb.cat/) provides entrance points and lines. [FGC](https://www.fgc.cat/) supplies station locations for its metro lines. Signs and stairs are fitted to clear pavement around those points. Locations with no safe footprint remain on the map.

Below ground, tracks, platforms and stations of the metro lines come from OpenStreetMap contributors (ODbL), through [Overture Maps](https://overturemaps.org), release 2026-12-16. `tools/metro_lines.py` writes them to `public/world/subway.json`. Urgell and Rocafort follow photographs listed in PHOTOS.md; the other stations have a generic plan (`src/subway/stations.js`) in the materials Volta describes. A city lists the stations it has read from photographs in `PLATFORMS` (`facts.js`). One that is built differently picks a `style` from `src/subway/platforms.js`: `stone`, a broad vault over curved walls; `glass`, glass doors along the tracks; `tube`, a tunnel for each track. A key such as `B Name` tells the platforms of two lines apart.

Buses use GTFS routes, calendars, shapes and stop times from TMB and [AMB](https://www.ambmobilitat.cat/OpenData/google_transit.zip). TMB and FGC static feeds are obtained via [Mobility Database](https://mobilitydatabase.org/). The rider's light setting does not affect the Europe/Madrid service clock. The game follows GTFS shapes, estimates times between timing points by distance and aligns kerbside tracks to nearby lanes going the same way. It skips a bus if it cannot find clear road near the track.

Timetables are a snapshot. `tools/freeze_timetable.py` keeps one typical weekday, one Saturday and one Sunday from December 2026, without dates, so they never run out. Public holidays use the Sunday service. The TMB feed held only holiday Saturdays, so its Saturday matches its Sunday. To refresh the data, run the transit build with a new cache directory. The site has no server code: Cloudflare serves files only.

`src/buildings/shops.js` matches nearby street-level premises to individual façade bays. Photographed shopfronts take priority. Names come from the [2024 census of ground-floor premises](https://opendata-ajuntament.barcelona.cat/data/en/dataset/cens-locals-planta-baixa-act-economica) by Ajuntament de Barcelona, Open Data BCN ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The build script filters for street access, sorts the 78 activities into 26 kinds of business and projects coordinates into the game. `src/buildings/trades.js` gives each kind its own shopfront, sign colors and room; premises to let have papered windows. Locations are approximate and businesses may have changed. Unmatched displays have no business names and do not suggest a trade. Posters and prices are invented.

The rounded street structure on Comte d’Urgell uses its mapped footprint and an estimated low roof based on the municipal orthophoto. Check it with `python tools/check_view.py urgell.png --at 55 250 -1.57 --hour 14` against `npm run preview`.

Time stays fixed while riding. Press **N** or tap the moon or sun beside Pause to switch between day and night. The initial presets are 16:48 and 22:00. Adjust either with the time slider in Pause. The game remembers both settings. Lights fade in from about 20:13 to 21:04, with sunset at 20:45.

Add `?t=21&cam=1&q=high&at=x,z,yaw` to the address to choose the time, view, quality and place (metres east and south of Carrer de Sepúlveda with Carrer de Villarroel).

Traffic signs stand where the city's inventories of [signs](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-senyals) and [their posts](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-suports) put them (Open Data BCN, CC BY 4.0); some face the way [Mapillary](https://www.mapillary.com) saw them (CC BY-SA 4.0). Their pictograms are from [Font Awesome Free](https://fontawesome.com/license/free) (CC BY 4.0).

Which bus stops have a shelter, and the code, name and lines on the signs of the others, come from OpenStreetMap contributors (ODbL), by way of Overture Maps.

How busy each street is comes from the city's [traffic counts](https://opendata-ajuntament.barcelona.cat/data/en/dataset/aforaments-detall) and [where they are taken](https://opendata-ajuntament.barcelona.cat/data/en/dataset/aforaments-descriptiu), the working days of 2025 (Open Data BCN, CC BY 4.0). Cars appear and turn onto streets in proportion to them; a street without a count gets a guess by its lanes (`src/traffic/flow.js`).

Ornamental fountains stand where the city's [list](https://opendata-ajuntament.barcelona.cat/data/en/dataset/fonts-ornamentals) has them (Open Data BCN, CC BY 4.0). Swimming pools come from OpenStreetMap contributors (ODbL), by way of Overture Maps. The pattern and height of the jets are estimates. `src/nature/water.js` draws all water.

Bollards, bike lane separators and dog areas come from the city's inventories of [bollards](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-pilones) and [separators](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-separa-carrils-bici) and its list of [dog areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arees-esbarjo-gossos-bcn) (Open Data BCN, CC BY 4.0). `tools/street_posts.py` writes them into the squares. Which model stands where is known; most shapes are estimates. `tools/bike_lanes.py` reads off the separators where bike lanes run and keeps the car lanes beside them; run it first. `tools/clear_lanes.py` then moves whatever stands in a traffic lane to the nearest free spot (`--check` only looks).

Play areas and what stands in them come from the city's list of [children's play areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/culturailleure-espaisinfantils) (Open Data BCN, CC BY 4.0), which has the kind and place of every swing, slide and rocker. `tools/playgrounds.py WORK --write` puts them into the squares and adds the play areas the map lacked. Play areas the city does not list, such as those of schools and neighboring towns, get the equipment of a listed one of like size. `src/street/playgrounds.js` draws them; shapes, colors and which way they face are estimates.

The plazas where pigeons gather come from the street names in the game and the addresses in the city's list of [park trees](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-zona) (Open Data BCN, CC BY 4.0).

Parked cars stand in the bays of [Open Data BCN](https://opendata-ajuntament.barcelona.cat/data/en/dataset/trams-aparcament-superficie) (CC BY 4.0), parked motorbikes in motorcycle parking from OpenStreetMap contributors (ODbL). The depth of the shop interiors was made with [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small) (Apache 2.0), [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD-3-Clause) and [LaMa](https://huggingface.co/Carve/LaMa-ONNX) (Apache 2.0).

The Rondas, their ramps and the road tunnels follow OpenStreetMap contributors (ODbL) for course, lanes, exits and signs, and the spot heights of the Mapa Topogràfic Municipal (CC BY 4.0). Their look was checked against Mapillary photographs (CC BY-SA 4.0). Tunnel depths between measured points are an estimate.

Sant Adrià de Besòs, with la Mina and la Catalana, stands on [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL), on the INSPIRE buildings of the [Dirección General del Catastro](https://www.catastro.hacienda.gob.es/webinspire/index.html) and on the LiDAR heights of the [Institut Cartogràfic i Geològic de Catalunya](https://www.icgc.cat) (CC BY 4.0), all read in December 2026. A house without a measured height gets one from its number of floors. The three chimneys of the power station (`drawings/xemeneies.js`) have their places and heights from the same sources; their look is drawn by eye. The parish church, the first town hall and the one of today (`drawings/santadria.js`) stand on the outlines of the Catastro and were drawn after public photographs, most of them on Wikimedia Commons and in the heritage inventory of the Diputació de Barcelona; `tools/old_town.py` says which trees on their squares are jacarandas and plums. The shops' names are Overture Maps places (CDLA-Permissive-2.0 and other open licenses). `tools/extend.py shore` lifts the low coast past the city out of the sea, which by height alone was taken for water.

Building looks were read from street photographs by Mapillary contributors (CC BY-SA 4.0); see `tools/facades.md`. Carrer de Sepúlveda between Villarroel and Urgell was measured on photographs of April 2026 and drawn house by house; `tools/sepulveda_street.py` sets its lanes, trees and furniture after a rebuild of the city data. Pieces of some photographs are used in `src/tex/parts.webp` (CC BY-SA 4.0): sources and authors in `PHOTOS.md`. 182 house fronts near the Sagrada Família and 138 in Sant Antoni are merged street photographs, and 57 more in Sant Antoni are at street level only (`public/world/skin/`, CC BY-SA 4.0, same list; made with `tools/skin/`). Most other houses in Sant Antoni wear the upper floors of a similar photographed house, which is not how they really look.

Surface scans and photographed skies: ambientCG (CC0), among them Ground080 (beach sand), Asphalt012, 022 and 031, ManholeCover001, ScatteredLeaves007, LeafSet014 and 021 (the twigs of the trees), DaySkyHDRI065B and EveningSkyHDRI046B, and six indoor panoramas for the rooms of homes and offices (`public/PHOTOS.md`). three.js (MIT).

The municipal inventory in `public/world/botany.json` still selects each tree. Washingtonias have folded fans, while the other palm group uses feathered fronds. Pines have flattened, irregular crowns. The inventory groups several genera together, so these are visual approximations. Only nearby trees draw scanned root detail. The stems and leaves use separate instanced meshes and simpler distant versions.

## Surveyed roofs and fixed views

The citywide [roof survey](../../tools/survey.md#roof-shapes-across-barcelona) fits sloping roofs to the street tiles and produces `roofs.json`. Run it again after changing the footprint data.

The six-sheet pilot adjusts 623 building volumes using [LiDAR Territorial v3r1](https://www.icgc.cat/ca/Geoinformacio-i-mapes/Dades-i-productes/Elevacions/Elevacions-territorial/LiDAR-Territorial), Institut Cartogràfic i Geològic de Catalunya, 2021–2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [survey and benchmark instructions](../../tools/survey.md) for the offline pipeline, filters and five fixed neighbourhood cameras.

## TRAM and bus service

Trambaix and Trambesòs services use TRAM Barcelona's published GTFS schedules, shapes and stop sequences via Mobility Database [1003](https://files.mobilitydatabase.org/mdb-1003/latest.zip) and [1004](https://files.mobilitydatabase.org/mdb-1004/latest.zip). Download both files, then run `python tools/build_tram.py 1003.zip 1004.zip`. The two networks share the bus service clock and frozen days. Tram positions are timetable estimates. `python tools/tram_tracks.py Barcelona.osm.pbf` then moves the routes onto the rails of OpenStreetMap and takes the platforms out of the houses: the municipal map draws them as buildings. `public/world/platforms.json` keeps their outlines and canopies. Stops outside the map get a short platform where there is room. The platforms, canopies and livery follow Mapillary photographs.

Bus arrivals now account for dwell time. A departure index limits each timetable refresh to potentially active trips. Vehicles blend speed changes and sample the route ahead and behind their position. Buses beyond the detailed vehicle range use simplified geometry.

The Sant Antoni canopies use the individual municipal footprint IDs around the historic hall. Their clearances and beam spacing are estimates. The open sides allow passage beneath the covers.

## Paving out of the roads

Run `python tools/fetch_overture.py WORK 2.055 41.31 2.265 41.478 segment`, then `python tools/open_roads.py WORK --write` after anything that moves pavement, lanes or tram platforms, then `tools/clear_lanes.py --write`, `tools/build_lamps.py` and `tools/squares.py WORK --write`. It opens every stretch of a proper street where all lanes lie under paving, cuts back short bulges of paving in single lanes, and moves or drops lanes that lie under paving or run into a tram platform. `tests/openRoads.test.mjs` fails when a new stretch is closed; `tests/pavedStreets.json` lists those that are paved on purpose.

## Auditing pavement against traffic

Run `node tools/check_lanes.mjs > lanes.json` from the project root. It samples each distinct signed lane offset on named edges at one-metre intervals across tile boundaries. The report lists the longest continuous raised run per lane path when at least ten samples are raised. A flag can also mean a shared surface, a bridge, an inaccurate lane centreline or an intentional traffic island.

After generating fresh world tiles, run `python tools/montalegre.py` for the reviewed CCCB alignment. For a conservative second pass use the following commands with NumPy and Shapely 2 installed.

    node tools/check_lanes.mjs --gaps > gaps.json
    python tools/bridge_lanes.py < gaps.json

Review the proposed street names before applying with `python tools/bridge_lanes.py --write < gaps.json`. This offline pass only considers gaps of 4–60 metres with six clear samples on both sides within one tile. It checks the approach width, nearby buildings, park polygons, street furniture and other exclusions. Inspect the map diff and rerun the audit and tests after applying. Do not apply a stale gaps file to a different world version.
