# SimBarna

[Explore Barcelona in your browser](https://bike-through-barcelona.algernon.workers.dev/). You start in Plaça de Catalunya. Take the metro to your old neighbourhood, ride a bicycle along the Badalona waterfront, or glide over the rooftops of the Eixample.

Press **J** to choose a game mode. In **Courier**, you might find yourself racing across town with a box of costumes from Teatre Goya. In **The last van**, the streets have emptied and somewhere out there a driver is honking. Turn up the sound.

Open the map (**M**, or tap the little one) for seven guided tours, among them a Modernisme loop, a climb up Montjuïc and a ridge ride over Collserola. Start at the first stop or join at the nearest one; the next stop becomes your waypoint as you arrive. The search finds streets, stations and public buildings, also by kind: “theatre”, “mercat”, “escuela”. Every tour can drive itself: choose **Autopilot** in its panel or press **P**. Shift goes faster, and steering or braking gives you the wheel back.

SimBarna runs on [Annamo](../../README.md). It's an independent project with no affiliation to the transport operators, vehicle makers, city councils, or institutions that appear in it.

## Rebuild the Barcelona core

From the repository root, use the [pinned Python environment](../../tools/README.md). Barcelona is rebuilt by the same runner as every city, from the [steps of every city](../../tools/rebuild.toml) and what [rebuild.toml](rebuild.toml) says of this one. The first command checks the shipped map without downloading anything. The second lists the steps. The third checks your local survey files before any work begins.

    uv run --project tools python tools/checks/check_tiles.py public/world public/world/city.json
    uv run --project tools python tools/rebuild.py barcelona --list
    uv run --project tools python tools/rebuild.py barcelona --check

What the municipal fetchers below do not bring (the OpenStreetMap extract, building outlines, the land registry, energy certificates and facility lists, some 250 MB to keep) comes with one command:

    uv run --project tools python tools/fetch/fetch_barcelona.py data/raw

Once you have the source data, choose a **new directory** for each build. Add `--to map` for the base map alone.

    uv run --project tools python tools/rebuild.py barcelona --build /tmp/barna-core

The runner checks that each step left what it should and that no square is missing. A run that stops goes on where it was when you give the same command again, and each step's output is in `/tmp/barna-core/log`. Results go to `/tmp/barna-core/public/world`. The build saves the pre-Rondas world in `/tmp/barna-core/.rondas/before`. To stop at that snapshot, add `--to before`. To reuse tree inventories and road levels, put their caches in `data/raw/botany` and `data/raw/rondas/mtm`. Missing records are fetched into the build directory. Downloads elsewhere than `data/raw` are named with `--set work=FOLDER`.

The core covers the original municipal plan, building corrections, street geometry, the Rondas, tours, and woods. The metropolitan extensions, transport, roof survey, and finishing passes below still need their own data and review. Keep the staged city separate from the published metropolitan map.

## Data sources and individual passes

The first seven lines prepare the municipal survey. The graph also needs the local files listed by `--check`. See [building uses](tools/uses.py) and [missing buildings](../../tools/passes/fill_gaps.py) for the cadastral, energy, facility, and footprint sources. The remaining commands document individual operations, many of which write directly to the checkout.

    B="2.040 41.305 2.240 41.475"; R=data/raw
    python tools/fetch/fetch_city.py $R/city
    python tools/fetch/fetch_overture.py $R/bcn $B segment building building_part infrastructure land_use land water division_area
    python cities/barcelona/tools/plan.py $R/bcn/segment.json $R/bcn/division_area.json $R/plan.json      # what lies between the Rondas
    python tools/fetch/fetch_mtm.py $R/mtm $R/plan.json                    # the city's 1:1000 map, slowly
    python tools/fetch/fetch_relief.py $R/relief.npz 13 1.93 41.24 2.35 41.56
    python tools/fetch/fetch_ortho.py $R/plan.json $R/ortho.webp 3.4     # for a plan of new ground alone, add public/world/city.json
    python tools/world/heights.py $R/mtm $R/relief.npz $R/plan.json $R/heights.npz
    python tools/world/cut_city.py $R/bcn $R/city $R/plan.json $R/cut
    tools/world/build_all.sh python $R squares                             # some 130 squares, four at a time
    python tools/world/trim.py squares $R/plan.json $R/bcn/division_area.json $R/bcn/land_use.json trimmed   # off with what lies past the city line
    python tools/world/audit.py trimmed --fix                              # nothing in a lane, on a crossing or inside a house: what is, goes
    python tools/world/build_far.py trimmed/plan.json $R/heights.npz $R/relief.npz $R/ortho.webp trimmed public/world
    python cities/barcelona/tools/facades.py trimmed public/world/facades.json
    python tools/world/apply_fixes.py floors --write      # reviewed Catastro corrections for the shipped tiles
    python tools/passes/build_lamps.py                  # cross-tile light spill
    python tools/world/build_botany.py $R/botany       # register inventory species against the final tiles
    python tools/world/build_transit.py lines $R/transit   # by tools/transit.py here: GTFS archives, metro entrances and route timetables
    node --test tests/transit.test.mjs
    python tools/world/build_trades.py                 # refresh the 2024 street-level census (tools/trades.py here)
    python tools/passes/fill_gaps.py $R/Barcelona.osm.pbf $R/footprints/*.csv.gz   # buildings the city's map lacks
    python tools/passes/restand.py                      # each separate building on its own ground
    python tools/world/build_places.py $R/Barcelona.osm.pbf  # schools, hospitals, markets, churches: names and kinds (or an Overpass export; tools/places.py here)
    python tools/world/build_uses.py $R/Barcelona.osm.pbf $R/catastro.parquet $R/cert*.json $R/eq-*.json   # what each building is for (tools/uses.py here); last, as it reads places.json
    python tools/passes/small_structures.py $R/bcn/building.json --write && python tools/passes/restand.py   # doubtful little blocks go, open roofs become canopies; after places and uses
    python tools/world/build_tours.py $R/bcn     # guided tours along the streets, to the stops of cities/barcelona/tours.json
    PYTHON=python tools/world/rondas/build.sh          # requires a matching pre-Rondas snapshot, as described below
    python tools/passes/open_bridges.py --write && python tools/passes/medians.py --write   # walls under bridges, the earth between carriageways; right after the Rondas
    python tools/world/apply_fixes.py ronda --write   # the palms, masts, columns and wall lights of the Ronda Litoral by the Besòs, after photographs
    python tools/passes/parking.py $R/trams.json $R/Barcelona.osm.pbf --write   # parked cars only in the city's bays, motorbikes only in mapped parking
    # When room pictures change, build both base sets before packing the alternatives.
    python tools/assets/shop_rooms.py sheet.webp $R/rooms   # 32 original shops
    python tools/assets/home_rooms.py $R/homes   # 12 homes and 8 offices from panoramas
    python tools/assets/room_variants.py $R/rooms public tools/assets/room_sources/{shops,homes}.png
    python tools/assets/shop_scale.py   # update ROOMS in src/buildings/shopRooms.js and FLATS in src/buildings/homeRooms.js
    python tools/passes/carriageways.py $R/kerbs Barcelona.osm.pbf --write   # reopens streets the pavement swallowed; before the signs
    python tools/fetch/signs_seen.py $R/signs && python tools/passes/signs.py $R/signs --write   # traffic signs; after everything that moves lamps, trees or houses
    node tools/assets/sign_sheet.mjs   # their faces; always after signs.py
    python tools/passes/bus_stops.py $R/bcn/infrastructure.json --write   # which bus stops have a shelter and which only a post; last
    python tools/passes/beaches.py $R/bcn/land.json --write   # sand on the beaches and their slope into the sea; fetch_overture.py needs the layer `land` for it
    curl -o $R/fountains.json 'https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?resource_id=e395404f-371f-4908-bea1-a5383f6eebc5&limit=1000'
    python tools/world/build_water.py $R/bcn/water.json $R/fountains.json --write   # kinds of water, jets and the shoreline (tools/water.py here); last of all
    python tools/passes/seafront.py $R/bcn/land_use.json --write   # the waterfront on two levels; after beaches.py or anything that moves heights.json; fetch_overture.py needs the layer `land_use`
    python tools/world/build_traffic.py $R/counts     # by the city's counts (tools/traffic.py here): how many vehicles a day each street carries; after street names or lines change
    python tools/world/forest.py $R/bcn            # where the woods' trees may stand (Pillow); needs the Overture layers land, land_use, segment, building, water
    python cities/barcelona/tools/port.py $R/bcn              # the port's cranes, container stacks, tanks and ships
    python cities/barcelona/tools/port_photo.py               # the finer photograph on the port's ground
    python cities/barcelona/tools/port_detail.py $R/bcn       # quays, rails, pipes, parked cars, masts and more ships; needs the two before it

Curbs, houses, floors, heights, trees, lamps, signals, benches, parking, bus stops and the aerial photograph: Ajuntament de Barcelona, Mapa Topogràfic Municipal, orthophoto and Open Data BCN (CC BY 4.0). Street names, directions and the rest of the map: OpenStreetMap contributors, Overture Maps Foundation (ODbL; `public/world/` is offered under the same license). Hills beyond the city: Terrain Tiles on AWS (Mapzen; EU-DEM, produced with Copernicus data, and others).
Three corrected floor counts come from Dirección General del Catastro, [INSPIRE Buildings, Barcelona 08900](https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/08/08900-BARCELONA/A.ES.SDGC.BU.08900.zip), 21 August 2026. Run `python tools/world/audit_heights.py path/to/A.ES.SDGC.BU.08900.zip` to flag single-volume footprints with at least 80% intersection over union and a discrepancy of two or more floors. Review candidates against the municipal orthophoto before updating `cities/barcelona/fixes/floors.json`. Heights use the game's standard storey spacing. The corrections affect the street-level tiles only.

In the port, cranes, stacks, car parks and trailer parks are traced by hand from the city's photograph, and which places in the car parks are taken is read off it. The cruise ships, the ferries, the boats under way and the ships at anchor stand where ships usually do; no data says so. Heights of cranes, stacks, masts and walls are estimates.

## After changing the world

The tools write into the finished squares, so one change can undo another's work. `WORK` is the folder each tool keeps its downloads in.

| After | Run, in this order |
| --- | --- |
| lanes | `bike_lanes.py WORK --write`, `street_posts.py WORK --write`, `clear_lanes.py --write`, `build_lamps.py` |
| pavements, houses, lanes or street furniture | `terraces.py WORK --write`, `clear_lanes.py --write`, `build_lamps.py` |
| `street_posts.py` | `clear_lanes.py --write`, `build_lamps.py`, `squares.py` |
| anything that changes `units`, or `restand.py` | `twins.py` |
| ponds, lawns, beaches or heights | `build_water.py` with `--write` |
| `heights.json` or the pavements by the sea | `seafront.py` with `--write` |
| `heights.json` by the Besòs, or `6_-6.json` | `river.py` with `--write` |
| `heights.json` by the canal or the marina of Badalona | `harbor.py WORK --write`, `apply_fixes.py badalona quay_roads --write`, `restand.py`, `twins.py --write` |
| anything that adds or removes trees | `build_botany.py WORK`, or those trees lose their species |
| `carriageways.py` | `signs.py`, then `sign_sheet.mjs` (the order of the faces must match) |
| `clear_lanes.py` | `bus_stops.py`, then `node tools/transit/snap_stops.mjs --write` |
| the tiles of the port (ground, houses) | `port_detail.py WORK`, or quays, masts and cars no longer fit |
| `build_far.py` | carry the Rondas' `dry` rings in `heights.json` over, or run `rondas/build.sh` again |

On a conflict in `public/world`, take the other side's files and run the tools for your own change again.

The map grew from the Rondas to the city line without a rebuild: `tools/world/extend.py` plans the new ground, fits the heights and merges fresh squares into the old ones (see the note at its top). After a merge run `clear_lanes.py --write`, `twins.py` and `build_lamps.py`.

Beyond the city line there is no municipal map to build from. `tools/world/town.sh` adds a town from data that covers all of Spain or Catalonia, and Sant Adrià de Besòs is the first. Streets, bridges, parks, trees and lamps come from Overture Maps. Outlines, floors, years and uses of the houses come from the Catastro. The coast and the names of the shops come from Overture Maps too. How high houses, ground and bridges stand comes from the laser survey of the ICGC. `tools/world/registry_survey.py` puts all that into the form of the municipal survey, and the usual tools take it from there. `tools/world/enlarge.py keep` puts back whatever they touched outside the plan. Kerbs are drawn from the class and lanes of a street and not measured; no bar or shop there has a name, and stops without a recording stay silent.

Badalona came in two goes: first la Mora, el Remei, Gorg, Progrés and the Centre, then the rest, from Llefià and Sant Roc up to Canyet, Can Ruti and the Serralada de Marina and along the beach to the line with Montgat. The town reaches past the northern and the eastern edge of the photograph, so `widen.py` made room on both sides first: `widen.py BASE 9200 land.json -13600`. The survey answers one point at a time, too slow for a whole town, so the heights come from its pictures (`outlines.py tall` and `level`). Kinds of street trees are those that OpenStreetMap names: `build_botany.py towns OVERTURE BASE`. The land register comes as one file for the whole town, which `tools/fetch/catastro.py whole` reads. The quays of the canal and of the marina lie some three metres under the streets round them; `tools/passes/harbor.py` reads that off the coastal LiDAR in a grid of 4 m and writes `harbor.json`, a second ground as by the Besòs. Where the survey shows a gentle way down there is no wall. `cities/barcelona/fixes/badalona.json` says where palms and tamarisks stand along the promenade, where its ochre concrete and its walk of boards lie, and takes away the plain bridge that the map has in place of the Pont del Petroli. The houses from the marina to the pier (`drawings/passeig.js`) and along both banks of the canal (`drawings/gorg.js`) are drawn by hand over the map's outlines and heights; `drawings/badalonaKit.js` is what both are put together from.

What a town from open data still lacks goes on once its squares are finished. In this order, each with `WORK PLAN --write`: `land_cover.py` (woods, scrub, meadows and bare earth where the map draws nothing, from the ICGC's land cover of 2024 and its infrared photograph), `mapped_crossings.py` (zebra crossings and stop lines, at the crossings of OpenStreetMap), `under_houses.py` (streets that run beneath a building, as under the Màgic center: the lanes come back and the building begins above the traffic), then `clear_lanes.py --write`, `mapped_signs.py` (stop, give way and no entry), `build_lamps.py`, `enlarge.py keep BASE PLAN` and `mapped_uses.py` (shopping centers, works and schools that the registry does not tell from homes). Badalona has had all of them. `mend_quays.py --write` gives the quays of its canal the ground back that the bridges took. How high a building stands over a street is an estimate, 4.6 m over the roadway at the least. OpenStreetMap places the signs; which way a sign faces is worked out from the nearest junction. How wide a crossing is, and which of the mixed plots are green, are estimates.

The Palau Municipal d'Esports of Badalona (Esteve Bonell and Francesc Rius, 1991) has its outline and heights from the LiDAR of the ICGC: seven saw teeth between 21 and 24 m above the sea, over an oval drum. Stone, glass, doors, masts and lettering are drawn by eye after photographs on Wikimedia Commons (`drawings/palauEsports.js`); the flight of steps before the door is left out, for the ground there is a slope.

The market of Sant Adrià (Manrique Planas Arquitectes and Àgata Vila, 2016) follows the drawings and photographs its architects [published](https://divisare.com/projects/335376-manrique-planas-arquitectes-agata-vila-arquitecta-public-market-in-sant-adria-de-besos): the outline, the hall, the piers and the skylights are fitted to their plan, to about half a metre. In the tile the house is only its ground floor, so one can walk under the wooden box. The brick block at Mossèn Cinto Verdaguer 2 has the volumes of the Catastro and fronts after photographs; its side towards the courtyard is made up. The street market on Avinguda de la Platja, which is there on Tuesday mornings, stands every day here: the place comes from photographs, the stalls and the pines behind them are made up. That the evergreens of Avinguda de Catalunya are kurrajongs is read off photographs too.

L'Hospitalet de Llobregat was added the same way, from the registry's files of the whole town (`tools/fetch/catastro.py whole`), with the laser heights read off pictures of the ICGC's surface model (`tools/fetch/outlines.py`). After the town, `tools/transit/build_transit.py --add` gives it its metro exits and the buses the game lacked, leaving the city's as they were; then `open_roads.py`, `build_places.py`, `pitches.py` and `horizon.py edge`. The towers by the Plaça d'Europa and the Gran Via (Porta Fira, Torre Realia, the hotel by Jean Nouvel and the Hyatt) stand on the outlines of the land registry, with their published heights; their looks are drawn by eye (`drawings/hospitalet.js`), as are the ribbed halls of Fira Gran Via and the waving roof beside them, the banded wards of Bellvitge hospital with a helipad, and the hermitage of Bellvitge, all on the registry's outlines; where the walkway's roof runs and how high is a guess. No terrace permits are published there, so its café tables are invented.

Santa Coloma de Gramenet came next, by the same steps. Where it meets the Ronda de Dalt at the Nus de la Trinitat, its squares need care: square `7_-20` keeps the finished roads it had (rebuilt from Overture they left steps of several metres), and the town's paving is cut back from the Ronda where it covered it. The Besòs runs between Santa Coloma and the city, so run `river.py` again after the town.

Cornellà de Llobregat, Esplugues, Sant Just Desvern and Sant Joan Despí were built in one go (`registry_survey.py plan` takes several towns). They reach past the western edge of the map, so `tools/world/widen.py` moved it from -8400 to -11200 first. Their kerbs are estimates, and in their squares alone paving was cut back where it still ran into a driven lane, and eleven short barriers that stood across a lane of the new junctions were taken out. The tram platforms there, placed roughly while the stops lay outside the map, were placed anew; a stop without room for one has none. The Llobregat is flat water here, without a bed of its own.

El Prat de Llobregat came next, with the airport. It reaches past the southern edge of the map, so `tools/world/widen.py base s12000` moved that from 8000 to 12000 first. Before the town, `cities/barcelona/tools/airfield.py` turns the airfield of Overture's map into grass and takes out the service roads across its aprons; after it, `cities/barcelona/tools/airport.py` writes `airport.json` (runways, parked planes, control tower) and levels the airfield in `heights.json` (then `restand.py`), and `port_photo.py` gives its ground the city's aerial photograph, with the photographed planes painted out. The planes stand where planes stood in that photograph, in colors of our own; the two that land and take off fly a made-up timetable. The terminals are the land registry's outlines with glass walls drawn by eye (`drawings/airport.js`), and the tower's height is read off the laser survey.

The blocks of la Catalana are drawn in `drawings/catalana.js`. Outlines and heights are the map's. The two long blocks on the square, the one on the avenue, the sandstone-colored one and the one with steel posts are drawn by eye after photographs from the street; their backs and the blocks with white bands are estimates. The beds and the walk of the park are in `fixes/catalana_park.json`, read off the ICGC's orthophoto.

The round brick building over Plaça de la Clota, in el Carmel, is drawn in `drawings/carmelRing.js`. Its outline is the map's, its heights are from the ICGC's laser survey and its roofs from the ICGC's orthophoto. The side towards the square is drawn by eye after photographs from the street; the north side, the court and the words sprayed on it are made up. `fixes/carmel.json` has the looks of the streets round it, after photographs of December 2026, and the path and the olives on the slope.

Carrer de Josep Sangenís, below it, is two roads with a brick wall between them. `tools/split_street.py` asks the ICGC's laser survey for the ground on either side and adds the lower one to `public/world/harbor.json`; where the wall and its stairs run is OpenStreetMap's (ODbL). `drawings/sangenis.js` has the stairs, the oleanders and the ivy, by eye after photographs of December 2026, and the fronts of three houses above the wall are in `fronts.json`. Run the script again after `tools/passes/harbor.py`, which writes only the quays.

The Besòs has a bed of its own, as the waterfront of the Barceloneta has (`river.json`, by `tools/passes/river.py`). Its walls, the meadows between them and the level of the water are read off the ICGC's LiDAR in a section every 12 m, from the Pont del Molinet to the sea. The ramps down and the ways through the park follow OpenStreetMap contributors (ODbL). Nobody surveyed what lies under water: that the river is about a metre deep, over sand and pebbles, is a guess, and so is the sand with its seagrass off the beaches. The reeds, the railings and the width of the ramps are estimates. The footbridge at Passeig d'Antonio Machado is still being built; here it is already open, and its look is made up.

The standalone `tools/world/rondas/build.sh` expects a matching pre-Rondas snapshot at `$RONDAS_WORK/before` (default `.rondas/before`) and `Barcelona.osm.pbf` in the work directory. Use a fresh work directory when the map or extract changes. The script checks tile placement and rejects already processed streets before writing. Run it from the staged checkout to keep the current metropolitan map intact.

## A town too far off for the city's map

Vic, 61 km to the north, has a world of its own in `public/towns/vic/`: the same metric frame as Barcelona, but its own heights, map, photograph and horizon, so that nothing of it is loaded in the city. The game opens it with `?place=vic`, which is what "Go to Vic" on the big map does. `TOWNS` in `facts.js` says where one starts there and which houses are drawn by hand.

`tools/world/faraway.sh` builds such a town (its header says what it needs); `public/world` is not touched. It uses the Catastro's INSPIRE buildings and parcels of the whole town (08299, files of 21 August 2026), the LiDAR heights and the aerial photograph of the ICGC (CC BY 4.0), Overture Maps (release 2026-12-16; OpenStreetMap contributors, ODbL) and Terrain Tiles for the country around. The register gives churches and towers no floors, so those stand where the laser found something high. `towns/places-ca.json` holds the words for public buildings, and `towns/cleared-vic.json` the ground where the register's volumes give way to the Roman temple.

`drawings/vic.js` draws the arcades of the Plaça Major, the cathedral and the Roman temple on the registry's outlines. The temple's measures are those of the [Patronat d'Estudis Osonencs](https://www.patronatestudisosonencs.cat); the looks of all three are drawn from memory and published descriptions and are estimates. Kerbs are estimated, and Vic has no courier or van modes.

## Metro stations and voices

A station with its real looks is one entry in `PLATFORMS` (`facts.js`); `look()` in `src/subway/stations.js` makes the generic ones. What their walls, floors, ceilings and benches are made of is in `platforms.json` (`SURVEY`; license in `public/metro-stations-license.txt`), which `src/subway/surveyed.js` reads. Platforms between the tracks and platforms one above the other are still drawn as two along the walls. List the photographs you read it from in `public/PHOTOS.md`, and compare game and photograph from the same spot with `__game.below.put('Urgell', x, z, yaw)`. `python tools/world/build_transit.py metro CACHE` makes the data, from the lines in `transit.json`. A new or renamed station or stop needs a new recording (`tools/assets/metro_voice.mjs`), and a test tells which are missing.

## Fronts read from photographs

`public/world/fronts.json` holds house fronts near the Sagrada Família and in Sant Antoni, read by eye from street photographs: floors, bays, balconies, openings, color and ornament, which the game builds in 3D. The format is at the top of `src/buildings/readFronts.js`. A house that is wrong is corrected there, one front a line. The readings are estimates: where a photograph was hidden by a tree or blurred, floors and balconies were inferred from their neighbors.

## Sources and what is estimated

The grass blades (`src/nature/blades.js`, on all green ground), tufts and shrubs in parks (`src/nature/greenery.js`) grow on the park, garden and flowerbed outlines of the city's map, and grow wild where the woodland map has trees. Which shrub stands where is made up.

The outlines of the beaches come from [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL). Their slope into the water is an estimate. `src/nature/beach.js` draws the sand, its wet edge and the waves that run up it.

From Carrer de Pepe Rubianes to the Hotel Arts the waterfront stands on two levels. The wall, its stairs, ramps and footbridge follow OpenStreetMap contributors (ODbL), through Overture Maps, release 2026-12-16. The upper heights are those of the street on the municipal map; the lower ones are read off the beach and good to some 30 cm. Railings, lamps, the long bench, the shade sails and L'Estel Ferit are drawn by eye from photographs. The names and places of the ten restaurants below the wall come from Overture Maps (places, CDLA-Permissive-2.0); their fronts and colors are made up. `tools/passes/seafront.py` writes `public/world/seafront.json`, `src/shared/land.js` lays the two grounds against each other and `cities/barcelona/drawings/seafront.js` draws what stands there.

The Parc de les Glòries, as finished in 2025, is laid by `cities/barcelona/tools/glories.py`: its paving, great lawn, beds, playgrounds, dog runs and fences follow OpenStreetMap contributors (ODbL), through Overture Maps, release 2026-12-16. `cities/barcelona/drawings/gloriesPark.js` plants the beds and draws the canopy, the raised rings of the playground, the cactus garden and the relief of the Meridian. Paving, lamps, bamboo and rings were compared with street photographs of Panoramax contributors, used as reference only; the canopy, the plants and the play equipment are estimates. Torre Glòries (`cities/barcelona/drawings/glories.js`) has its published height and outline; which square of its skin has which color is an estimate.

All lamp heads and wall lights use the same time-of-day control. Each tile rasterizes their light onto roads, pavements, paint and procedural walls. The lamp field stays fixed as you move.

The houses round Plaça de Catalunya are drawn one by one in `drawings/plaza.js`, with the shops that OpenStreetMap contributors (ODbL) list in them. Their fronts follow photographs on Wikimedia Commons, used as reference only; no picture is part of the game. Plaça de Catalunya 6 had no photograph and is a guess.

The houses round Plaça de la Universitat, Plaça de Francesc Macià and Plaça d'Urquinaona are in `drawings/plazas.js`, with the OpenStreetMap shops of `drawings/plazaShops.js` (ODbL). Where Wikimedia Commons has a photograph of a house its front follows it, as reference only; many have none, and those are fronts of their time with made-up colors.

Public buildings carry their real names, from OpenStreetMap contributors (ODbL), in `public/world/places.json`. The names are not written on the walls: when you pass one of these buildings, its name appears under the street name on the screen (`nearby()` in `src/buildings/places.js`). `src/buildings/places.js` gives each kind its look, which is an estimate. The best-known buildings, among them the Universitat, the Cathedral, Casa Batlló, La Pedrera, the Casa de les Punxes, Sant Pau and the iron markets, are drawn by hand in `src/landmarks/`, after street photographs by Mapillary contributors used as reference only. The landmarks of the skyline (Hotel W, Hotel Arts, Palau Sant Jordi, the Montjuïc tower and others) stand on the outlines of the municipal map; their detail is an estimate. The same goes for the two towers and the red cabins of the port cable car, drawn after published figures and photographs used as reference only, for the City Hall, the Palau de la Generalitat, the royal palace on Plaça del Rei, Sant Pau del Camp and the monastery of Pedralbes, for Santa Maria del Pi, the Columbus monument and the Estació de França, and for the Palau Nacional (MNAC), Park Güell, Casa Vicens, Las Arenas, the waterfall in the Ciutadella park and the Edifici Fòrum. Montjuïc Castle, the Olympic Stadium, CaixaForum, Drassanes Reials, Castell dels Tres Dragons, Palau Güell, Casa Lleó Morera and Fundació Miró are drawn the same way; the outline of the castle and the width of the shipyard halls come from OpenStreetMap contributors (ODbL). The Parlament, L'Auditori, Sants station, Diagonal One, the Hotel Princess and Antares follow outlines from OpenStreetMap contributors (ODbL) and, except for the Parlament, street photographs on Panoramax used as reference only. The Disseny Hub follows [a photograph on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Barcelona_-_Disseny_Hub_Barcelona,_Museu_del_Disseny_de_Barcelona_4.jpg), as reference only. The Casa de les Punxes follows photographs on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Casa_de_les_Punxes) by Enfo (CC BY-SA 3.0), Enric and Michielverbeek (CC BY-SA 4.0), also as reference only. El Corte Inglés on Plaça de Catalunya stands on the municipal map; its heights and windows were measured in two photographs on Wikimedia Commons, [by Felix König](https://commons.wikimedia.org/wiki/File:El_Corte_Ingl%C3%A9s_Barcelona_Pla%C3%A7a_de_Catalunya_2013.jpg) (CC BY 3.0) and [at dusk in 2014](https://commons.wikimedia.org/wiki/File:El_Corte_Ingl%C3%A9s_(Pla%C3%A7a_Catalunya)_-_Barcelona_2014.JPG), and two night pictures there helped with the canopy. All are reference only. Its shop windows and its walls over the Ronda and Carrer de Fontanella are estimates.

The year a building was constructed and its main use come from the Dirección General del Catastro, as collected in [EUBUCCO v0.2](https://eubucco.com) (ODbL): 64,417 of 67,582 houses have an official year. `public/world/ages.json` holds the years in steps of three, `src/buildings/quarters.js` has a set of looks for each period from the 1850s to today, and houses copy the look of a photographed neighbor only if it is of their time. `tools/assets/skin/relend.py` does the same for lent façade photographs. After a major reform the Catastro may give the year of the reform.

What a building is for is settled by fixed rules in `tools/uses.py`, which overrides `tools/world/build_uses.py`, not by eye. After the named places the Catastro's main use decides. For the rest it reads the building types of OpenStreetMap ([BBBike extract](https://download.bbbike.org/osm/bbbike/Barcelona/), ODbL), the [energy certificates](https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2) of the Generalitat de Catalunya, which tell homes from workplaces, and the facility lists of Open Data BCN (CC BY 4.0). Offices, hotels, industry and public buildings get no shops, and a look by kind and period; the look itself is an estimate. `public/world/uses.json` holds the result.

The municipal map does not say whether a small outline is a kiosk, a pergola or a house. `tools/passes/small_structures.py` compares each one that stands alone with the buildings of [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, Microsoft, ODbL; Instituto Geográfico Nacional, CC BY 4.0) and takes away what no other map confirms. Known open roofs, such as filling stations, are drawn as canopies (`src/buildings/canopy.js`); their height and posts are estimates.

Café terraces stand where the city has allowed them: [permits for terraces on public ground](https://opendata-ajuntament.barcelona.cat/data/en/dataset/terrasses-comercos-vigents) of the first half of 2026 (Open Data BCN, CC BY 4.0), with their number of tables. `tools/passes/terraces.py` lays the tables out on the free pavement nearest to each address; the exact layout and the furniture are estimates. The same tool sets the street kiosks of `cities/barcelona/kiosks.json`. Those away from the Rambla carry a kiosk's name in Overture Maps' places (release 2026-12-16, CDLA Permissive 2.0) or are kiosks in OpenStreetMap (ODbL). On the Rambla they stand within 3 m of where the city's Mapa Topogràfic Municipal (CC BY 4.0) draws them; that the 11 large boxes sell newspapers and the 13 small ones flowers is inferred from their size and stretch. Tables in the neighboring towns are invented.

Buildings that the municipal map lacks come from OpenStreetMap. [Microsoft's GlobalMLBuildingFootprints](https://github.com/microsoft/GlobalMLBuildingFootprints) (ODbL, release of 12 November 2026) confirms from the air that they stand and gives an average height where the map has none.

The woods, above all those of Collserola, follow the land cover of [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL). `tools/world/forest.py` keeps the 8 m cells free of roads, paths, buildings and water in `public/world/forest.json`, and `src/nature/forest.js` plants them. The single trees, and whether a stand is pine or holm oak, are invented.

Tree records come from Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), including [street trees](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-viari) from an [October 2026 archive](https://github.com/ariannabalducci/barcelona-heat-relief-kg/blob/13eb03b766d51b657cd6c7d68bbf5be5944eafa0/csv/arbrat-viari.csv), [green areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-zona) and [parks](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-parcs). Tree models share silhouettes, proportions and foliage colors by genus group. A match needs a trunk within 2.6 metres. Unmatched trees retain the original broad classifications.

Select a Metro diamond on the map to ride from the nearest street. [TMB](https://developer.tmb.cat/) provides entrance points and lines. [FGC](https://www.fgc.cat/) supplies station locations for its metro lines. Signs and stairs are fitted to clear pavement around those points. Locations with no safe footprint remain on the map.

Below ground, tracks, platforms and stations of the metro lines come from OpenStreetMap contributors (ODbL), through [Overture Maps](https://overturemaps.org), release 2026-12-16. `python tools/world/build_transit.py metro CACHE` writes them to `public/world/subway.json`. Urgell and Rocafort follow photographs listed in PHOTOS.md; the other stations have a generic plan (`src/subway/stations.js`) in the materials `platforms.json` lists. A city lists the stations it has read from photographs in `PLATFORMS` (`facts.js`). One that is built differently picks a `style` from `src/subway/platforms.js`: `stone`, a broad vault over curved walls; `glass`, glass doors along the tracks; `tube`, a tunnel for each track. A key such as `B Name` tells the platforms of two lines apart.

Buses use GTFS routes, calendars, shapes and stop times from TMB and [AMB](https://www.ambmobilitat.cat/OpenData/google_transit.zip). TMB and FGC static feeds are obtained via [Mobility Database](https://mobilitydatabase.org/). The rider's light setting does not affect the Europe/Madrid service clock. The game follows GTFS shapes, estimates times between timing points by distance and aligns kerbside tracks to nearby lanes going the same way. It skips a bus if it cannot find clear road near the track.

Timetables are a snapshot. `tools/transit/freeze_timetable.py` keeps one typical weekday, one Saturday and one Sunday from December 2026, without dates, so they never run out. Public holidays use the Sunday service. The TMB feed held only holiday Saturdays, so its Saturday matches its Sunday. To refresh the data, run the transit build with a new cache directory. The site has no server code: Cloudflare serves files only.

`src/buildings/shops.js` matches nearby street-level premises to individual façade bays. Photographed shopfronts take priority. Names come from the [2024 census of ground-floor premises](https://opendata-ajuntament.barcelona.cat/data/en/dataset/cens-locals-planta-baixa-act-economica) by Ajuntament de Barcelona, Open Data BCN ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The build script filters for street access, sorts the 78 activities into 26 kinds of business and projects coordinates into the game. `src/buildings/trades.js` gives each kind its own shopfront, sign colors and room; premises to let have papered windows. Locations are approximate and businesses may have changed. Unmatched displays have no business names and do not suggest a trade. Posters and prices are invented.

The rounded street structure on Comte d’Urgell uses its mapped footprint and an estimated low roof based on the municipal orthophoto. Check it with `node tools/checks/check_view.mjs urgell.png --at 55 250 -1.57 --hour 14` against `npm run preview`.

Time stays fixed while riding. Press **N** or tap the moon or sun beside Pause to switch between day and night. The initial presets are 16:48 and 22:00. Adjust either with the time slider in Pause. The game remembers both settings. Lights fade in from about 20:13 to 21:04, with sunset at 20:45.

Add `?t=21&cam=1&q=high&at=x,z,yaw` to the address to choose the time, view, quality and place (metres east and south of Carrer de Sepúlveda with Carrer de Villarroel).

Traffic signs stand where the city's inventories of [signs](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-senyals) and [their posts](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-suports) put them (Open Data BCN, CC BY 4.0); some face the way [Mapillary](https://www.mapillary.com) saw them (CC BY-SA 4.0). Their pictograms are from [Font Awesome Free](https://fontawesome.com/license/free) (CC BY 4.0).

Which bus stops have a shelter, and the code, name and lines on the signs of the others, come from OpenStreetMap contributors (ODbL), by way of Overture Maps.

How busy each street is comes from the city's [traffic counts](https://opendata-ajuntament.barcelona.cat/data/en/dataset/aforaments-detall) and [where they are taken](https://opendata-ajuntament.barcelona.cat/data/en/dataset/aforaments-descriptiu), the working days of 2025 (Open Data BCN, CC BY 4.0). Cars appear and turn onto streets in proportion to them; a street without a count gets a guess by its lanes (`src/traffic/flow.js`).

Ornamental fountains stand where the city's [list](https://opendata-ajuntament.barcelona.cat/data/en/dataset/fonts-ornamentals) has them (Open Data BCN, CC BY 4.0). Swimming pools come from OpenStreetMap contributors (ODbL), by way of Overture Maps. The pattern and height of the jets are estimates. `src/nature/water.js` draws all water.

Bollards, bike lane separators and dog areas come from the city's inventories of [bollards](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-pilones) and [separators](https://opendata-ajuntament.barcelona.cat/data/en/dataset/infraestructures-inventari-separa-carrils-bici) and its list of [dog areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arees-esbarjo-gossos-bcn) (Open Data BCN, CC BY 4.0). `tools/passes/street_posts.py` writes them into the squares. Which model stands where is known; most shapes are estimates. `tools/passes/bike_lanes.py` reads off the separators where bike lanes run and keeps the car lanes beside them; run it first. `tools/passes/clear_lanes.py` then moves whatever stands in a traffic lane to the nearest free spot (`--check` only looks).

Play areas and what stands in them come from the city's list of [children's play areas](https://opendata-ajuntament.barcelona.cat/data/en/dataset/culturailleure-espaisinfantils) (Open Data BCN, CC BY 4.0), which has the kind and place of every swing, slide and rocker. `tools/passes/playgrounds.py WORK --write` puts them into the squares and adds the play areas the map lacked. Play areas the city does not list, such as those of schools and neighboring towns, get the equipment of a listed one of like size. `src/street/playgrounds.js` draws them; shapes, colors and which way they face are estimates.

The plazas where pigeons gather come from the street names in the game and the addresses in the city's list of [park trees](https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-zona) (Open Data BCN, CC BY 4.0).

Parked cars stand in the bays of [Open Data BCN](https://opendata-ajuntament.barcelona.cat/data/en/dataset/trams-aparcament-superficie) (CC BY 4.0), parked motorbikes in motorcycle parking from OpenStreetMap contributors (ODbL). The depth of the shop interiors was made with [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small) (Apache 2.0), [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD-3-Clause) and [LaMa](https://huggingface.co/Carve/LaMa-ONNX) (Apache 2.0).

The Rondas, their ramps and the road tunnels follow OpenStreetMap contributors (ODbL) for course, lanes, exits and signs, and the spot heights of the Mapa Topogràfic Municipal (CC BY 4.0). Their look was checked against Mapillary photographs (CC BY-SA 4.0). Tunnel depths between measured points are an estimate.

Sant Adrià de Besòs, with la Mina and la Catalana, stands on [Overture Maps](https://overturemaps.org) (release 2026-12-16; OpenStreetMap contributors, ODbL), on the INSPIRE buildings of the [Dirección General del Catastro](https://www.catastro.hacienda.gob.es/webinspire/index.html) and on the LiDAR heights of the [Institut Cartogràfic i Geològic de Catalunya](https://www.icgc.cat) (CC BY 4.0), all read in December 2026. A house without a measured height gets one from its number of floors. The three chimneys of the power station (`drawings/xemeneies.js`) have their places and heights from the same sources; their look is drawn by eye. The parish church, the first town hall and the one of today (`drawings/santadria.js`) stand on the outlines of the Catastro and were drawn after public photographs, most of them on Wikimedia Commons and in the heritage inventory of the Diputació de Barcelona; `cities/barcelona/fixes/old_town.json` says which trees on their squares are jacarandas and plums. The shops' names are Overture Maps places (CDLA-Permissive-2.0 and other open licenses). `tools/world/extend.py shore` lifts the low coast past the city out of the sea, which by height alone was taken for water.

Badalona stands on the same sources, read on 29 December 2026: Overture Maps, the Catastro's INSPIRE buildings and the ICGC's LiDAR of the land and of the coast (CC BY 4.0). The line of the Pont del Petroli (`drawings/petroliPlan.js`) and of the jetties (`marinaPlan.js`) is OpenStreetMap's (ODbL). The fronts of the houses along the promenade and the canal follow photographs taken in December 2026: how many panes there are, how deep a balcony is and the sides that no picture shows are estimates. The monkey with its bottle at the foot of the pier is a work of 2012 by the sculptor Susana Ruiz Blanch; the one in the game was modelled anew after photographs, and its bench is measured by eye. The wholesalers' halls, the flats across the railway and the row of shops on the quay (`drawings/gorgSouth.js`) follow photographs too, on the register's outlines; the shops in them are invented and carry no names, and which of the sheds inland is the red one is a guess. The boatyard, its hoist, the kiosk and the parking bays (`drawings/gorgSouthPlan.js`) stand where the aerial photograph shows them, and their sizes are by eye. The pier's railing, every boat, every stone of the breakwater and the kind of each tree on the promenade were drawn by eye or made up.

The coast railway through Sant Adrià and Badalona (`drawings/coastRailPlan.js`) has the tracks, sidings and platforms of OpenStreetMap (ODbL, read on 29 December 2026). Masts, shelters, fences, the train and its timetable are drawn by eye. The game has no dips under the line, so boards cross the tracks where a street really runs beneath them. The town hall, the station, the museum and Santa Maria of Badalona (`drawings/badalonaTown.js`) follow public photographs on the outlines of the Catastro, with heights from the ICGC's LiDAR. The beds of Plaça del Vaixell and Plaça Rosa Bové are read off the ICGC's aerial photograph (CC BY 4.0).

Building looks were read from street photographs by Mapillary contributors (CC BY-SA 4.0); see `tools/world/facades.md`. Carrer de Sepúlveda between Villarroel and Urgell was measured on photographs of April 2026 and drawn house by house; `cities/barcelona/fixes/sepulveda.json` sets its lanes, trees and furniture after a rebuild of the city data. Pieces of some photographs are used in `src/tex/parts.webp` (CC BY-SA 4.0): sources and authors in `PHOTOS.md`. The fronts in `public/world/fronts.json` were read from Mapillary photographs (CC BY-SA 4.0), listed in `PHOTOS.md`; no photograph of a front is part of the game.

Surface scans and photographed skies: ambientCG (CC0), among them Ground080 (beach sand), Asphalt012, 022 and 031, ManholeCover001, ScatteredLeaves007, LeafSet014 and 021 (the twigs of the trees), DaySkyHDRI065B and EveningSkyHDRI046B, and six indoor panoramas for the rooms of homes and offices (`public/PHOTOS.md`). three.js (MIT).

The municipal inventory in `public/world/botany.json` still selects each tree. Washingtonias have folded fans, while the other palm group uses feathered fronds. Pines have flattened, irregular crowns. The inventory groups several genera together, so these are visual approximations. Only nearby trees draw scanned root detail. The stems and leaves use separate instanced meshes and simpler distant versions.

## Surveyed roofs and fixed views

The citywide [roof survey](../../tools/world/survey.md#roof-shapes-across-barcelona) fits sloping roofs to the street tiles and produces `roofs.json`. Run it again after changing the footprint data.

The six-sheet pilot adjusts 623 building volumes using [LiDAR Territorial v3r1](https://www.icgc.cat/ca/Geoinformacio-i-mapes/Dades-i-productes/Elevacions/Elevacions-territorial/LiDAR-Territorial), Institut Cartogràfic i Geològic de Catalunya, 2021–2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [survey and benchmark instructions](../../tools/world/survey.md) for the offline pipeline, filters and five fixed neighbourhood cameras.

## TRAM and bus service

Trambaix and Trambesòs services use TRAM Barcelona's published GTFS schedules, shapes and stop sequences via Mobility Database [1003](https://files.mobilitydatabase.org/mdb-1003/latest.zip) and [1004](https://files.mobilitydatabase.org/mdb-1004/latest.zip). Download both files, then run `python tools/transit/build_tram.py 1003.zip 1004.zip`. The two networks share the bus service clock and frozen days. Tram positions are timetable estimates. `python tools/transit/tram_tracks.py Barcelona.osm.pbf` then moves the routes onto the rails of OpenStreetMap and takes the platforms out of the houses: the municipal map draws them as buildings. `public/world/platforms.json` keeps their outlines and canopies. Stops outside the map get a short platform where there is room. The platforms, canopies and livery follow Mapillary photographs.

Bus arrivals now account for dwell time. A departure index limits each timetable refresh to potentially active trips. Vehicles blend speed changes and sample the route ahead and behind their position. Buses beyond the detailed vehicle range use simplified geometry.

The Sant Antoni canopies use the individual municipal footprint IDs around the historic hall. Their clearances and beam spacing are estimates. The open sides allow passage beneath the covers.

## Paving out of the roads

Run `python tools/fetch/fetch_overture.py WORK 2.055 41.31 2.265 41.478 segment`, then `python tools/passes/open_roads.py WORK --write` after anything that moves pavement, lanes or tram platforms, then `tools/passes/clear_lanes.py --write`, `tools/passes/build_lamps.py` and `tools/passes/squares.py WORK --write`. It opens every stretch of a proper street where all lanes lie under paving, cuts back short bulges of paving in single lanes, and moves or drops lanes that lie under paving or run into a tram platform. `tests/openRoads.test.mjs` fails when a new stretch is closed; `tests/pavedStreets.json` lists those that are paved on purpose.

## What is set by hand

`cities/barcelona/fixes/*.json` holds what somebody set on the finished squares after photographs or a register: a street repainted, the kinds of the trees, the ground of a park, corrected floors. `python tools/world/apply_fixes.py NAME --write` writes one of them in again after the squares are built anew; without `--write` it only tries. A new fix goes into one of these files, not into a script of its own; the steps it can take are listed in `tools/world/apply_fixes.py`.

## Auditing pavement against traffic

Run `node tools/checks/check_lanes.mjs > lanes.json` from the project root. It samples each distinct signed lane offset on named edges at one-metre intervals across tile boundaries. The report lists the longest continuous raised run per lane path when at least ten samples are raised. A flag can also mean a shared surface, a bridge, an inaccurate lane centreline or an intentional traffic island.

After generating fresh world tiles, run `python tools/world/apply_fixes.py montalegre --write` for the reviewed CCCB alignment. For a conservative second pass use the following commands with NumPy and Shapely 2 installed.

    node tools/checks/check_lanes.mjs --gaps > gaps.json
    python tools/passes/bridge_lanes.py < gaps.json

Review the proposed street names before applying with `python tools/passes/bridge_lanes.py --write < gaps.json`. This offline pass only considers gaps of 4–60 metres with six clear samples on both sides within one tile. It checks the approach width, nearby buildings, park polygons, street furniture and other exclusions. Inspect the map diff and rerun the audit and tests after applying. Do not apply a stale gaps file to a different world version.

## Street routines

Pedestrian numbers, terrace activity, and home lights follow the in-game hour.
The city calendar supplies the day type when a session begins. Sunday and public
holiday hours close some shops. To preview a routine, use the time slider or
the `t` URL parameter, and set `day=weekday`, `day=saturday`, or `day=sunday`.
The benchmark always uses a weekday.
