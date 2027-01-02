# Annamo

*Annamo* (an-NAH-mo) is how Romans say *andiamo*: let's go! It's what you say before you hop on a bike and see where the streets take you.

Annamo turns open maps, municipal surveys, and public transport timetables into cities you can explore in a browser. Take a train across town, pedal down a street you used to live on, or climb high enough to see the whole city from a hang glider.

In [SimBarna](https://simbarna.com/), pick up a chocolate dragon at the Museu de la Xocolata and see how fast you can deliver it. For a quieter afternoon, let the autopilot take you along the Collserola ridge. [How Barcelona was built](cities/barcelona/README.md).

[SimRoma](https://simroma.com/) takes the same engine to Rome.

Annamo is an independent project, not affiliated with any transport operator, vehicle maker, city council or institution that appears in it.

    npm install && npm run dev     # play Barcelona locally
    npm run build                  # -> dist/

## How it is laid out

| Folder | Holds |
| --- | --- |
| `src/` | The game all cities share, in a folder for each part of it: `traffic`, `people`, `street` and so on ([which holds what](docs/adr/0001-folders-and-typescript.md#1-folders-by-feature)) |
| `cities/<city>/` | What makes one city itself |
| `public/` | Shared models, pictures and sounds, and Barcelona's data |
| `tools/` | Scripts that turn open data into a city, and checks ([how to run them](tools/README.md)) |
| `tests/` | Unit tests |

### Where the maps are

A finished map is heavy and every rebuild writes most of it anew, so it lives outside git: as an archive on a [release](../../releases) of its own, such as `map-roma-2027.01.02.1218`, named after the moment it was published as the versions of the game are after theirs. `maps.json` says for each city which one belongs to the code, with its checksum, so that an old commit still gets the map it was made with. Rome's map is kept this way. Barcelona's is still in git, in `public/world/`, as is that of any city `maps.json` does not name. The plan is in [ADR 3](docs/adr/0003-maps-outside-git.md).

`npm run dev`, `npm run build` and `npm test` fetch a map that is missing by themselves, and `npm run map` does only that (`tools/maps.mjs`). A map that you have changed is never replaced; delete the folder to get the one of `maps.json`.

After a rebuild, offer the new map:

    npm run map -- offer <city>

This packs it, names it in `maps.json` and says where the archive is. Put that in the waiting room, then open a pull request with the changed `maps.json`:

    npx wrangler r2 object put annamo-maps/<release>/<city>.tar.gz --file <archive> --remote

The waiting room is a bucket on Cloudflare that anyone can read. The checks and the preview of the pull request fetch the map from there, and when it is merged **Publish a map** (`.github/workflows/maps.yml`) checks it against `maps.json` and makes the release. Nobody has to delete anything: the bucket drops its copy after 60 days, so a pull request that waits longer has to offer its map again. Only Andrea's Cloudflare account can write to it.

Without access to that, `npm run map -- publish <city>` makes the release at once; it needs the [GitHub CLI](https://cli.github.com/) and the right to write to the repository. Both also say what changed on the map, for the pull request, because the files themselves do not show there. Never delete the release of a map: older commits need it.

The city is cut into 400 m tiles that are fetched and built round the player (`src/street/tiles.js`), with a plain skyline beyond them (`src/buildings/far.js`). A faint curtain of light marks the limit of what is built, and past it stand the towns to come, a block for each patch of houses (`src/buildings/limit.js`). More on [controls, drawing and checks](docs/engine.md) and on [models](tools/assets/models/README.md).

## The 1990s look

The pause menu, under Picture, offers a second look, after early DOS flight and adventure games: plain house fronts, trees made of a few blobs, people and cars with far fewer faces, and 256 dithered colors. The picture is drawn some 360 dots high and each dot is shown as a sharp square, so edges are jagged as they were then. `?retro` in the address turns it on for one visit and `?retro=0` turns it off. It lives in `src/render/retro.js` and `src/render/retroShapes.js` and works for every city.

## Start a new city

1. Copy the files of `cities/roma/` that you need into `cities/<city>/` and replace what they say. You need `facts.js`, `site.js`, `credits.html`, `frame.json` and `public/` with its own `PHOTOS.md`, `social.jpg` and favicons. `scenery.js` can be one line until you draw landmarks. Leave out of `facts.js` what the city lacks: `npm test` says which names it cannot do without.
2. Set the frame: `frame.json` holds `lat`, `lon` and the UTM `zone`. Every meter in the city counts from that point, x east and z south.
3. Get the data. OpenStreetMap, through Overture, gives streets and much else anywhere: `python tools/fetch/fetch_overture.py OUT W S E N segment infrastructure land_use ...`. Hills come from `tools/fetch/fetch_relief.py`. Houses with heights and roadway areas need a local survey with a license you can use.
4. Write the city's own survey step. `cities/roma/tools/survey.py` turns a regional map into what `tools/world/build_world.py` reads: `survey.pkl`, `plan.json` and `heights.npz`. It is the file to adapt.
5. Build the squares: `tools/world/cut_city.py`, then `tools/world/build_world.py` for every square (`tools/world/build_all.sh` runs them four at a time), then `tools/world/build_far.py` for what the city needs as a whole.
6. Say in `cities/<city>/rebuild.toml` what the city has, as `cities/roma/rebuild.toml` does. `tools/rebuild.toml` lists the steps of every city in order: the city names under `data` those it has the data for, and gives a command of its own where it does something its own way. So that `uv run --project tools python tools/rebuild.py <city>` makes the city again from its sources and goes on where it stopped.
7. Add what needs finished squares: shops (`tools/world/build_trades.py`), public buildings (`tools/world/build_places.py`, with the words for them in the city's `places.json`), guided tours (`tools/world/build_tours.py`, to the stops of the city's `tours.json`), the marathon (`tools/world/build_marathon.py`, through the places in the city's `marathon.json`), metro, trams and buses (`tools/world/build_transit.py`, with what the city knows in its `transit.json`), street details and traffic (below). The top of each tool says what it takes and in what order.
8. Run it with `CITY=<city> npm run dev`, and check it with `npm test` and `npm run check:others`.

## More than one city

The game in `src/` is shared. What makes it Barcelona is in `cities/barcelona/`, and another city is another folder beside it:

| File | Holds |
| --- | --- |
| `facts.js` | Values only, no functions. What the city has no data for is left out, and the game goes without it: no radio stations, no radio button; no `COAST`, no sea. In `src/`, a fact that every city must have is imported by name, one that a city may lack is read as `FACTS.NAME`. Here are names, words on signs, clock and holidays, start, sights, parks, coast, metro colors, trains, liveries and signs of metro, trams and buses (`METRO`, `TRAM`, `BUSES`: also which buses can be boarded), radio (`RADIO`, from `radio.js`), what quarters were built as (`QUARTERS`), and houses that photographs tell more about (`PHOTO_TOPS`, `CHURCHES`, `BRICK_MARKETS`), and how houses, pavements and water look and which languages are heard. Also what the shared drawings differ in: words over shops (`WORDS`, `TRADES`, `DINING`), taxis, number plates, flags on balconies (`FLAG`) and before public buildings (`POLES`), rules for the fronts of older houses (`FRONTS`), drinking fountains (`TAP`), squares with pigeons, writing on shop glass (`GLASS`), other pictures for rooms (`INSIDE`), how schools, police stations and other public buildings look (`CIVIC`, by the kinds in `src/buildings/places.js`), marble street plates (`PLAQUES`) and a noon gun (`NOON`). No drawing |
| `scenery.js` | Landmarks drawn by hand. Without any, one line is enough: `export * from '../../src/landmarks/plainScenery.js';`. A drawing that stands in the city says itself where it goes, in a `PIECE` beside it: the houses or the spot it takes, the tiles it furnishes, what it adds to the skyline, what stops a wheel. `scenery.js` lists the pieces and `assemble` of `src/landmarks/pieces.js` places them, so a new drawing is its own file and one line in that list. Markets, domed churches, round fountains and monuments that come as 3D models are drawn by kind, from a description: see "Data first" in `AGENTS.md`. `small` draws small structures of single places and `falls` adds falling water. `PROPS` replaces single pieces of street furniture, such as the drinking fountain, street lamps, bus shelters or containers (`src/landmarks/plainScenery.js` names them all), `BUS_BADGES` says what buses wear on their sides, by their paint, `WINDOWS` and `DOORS` are windows and front doors drawn instead of the photographed ones, and `SWINGER` is the body of whoever swings on lines (`WORDS.swinger` in `facts.js` is the name). `LIZARD` is the coat of the giant lizard (`WORDS.lizard` is its name) |
| `drawings/` | The drawings that `scenery.js` lists, one place to a file, made with the tools in `src/landmarks/`. Rome has its own beside `scenery.js` |
| `tex/` | Pictures that take the place of those with the same name in `src/tex/`, such as `shelterAds.webp`, the posters in bus shelters. `roofTiles.webp`, with its heights in `roofTiles_h.webp` and `ROOF_SIZE` in `facts.js`, lies on the roofs in place of the drawn terrace. Optional |
| `site.js`, `credits.html` | The published page: address, name of its Worker (`worker`; without it the city cannot be published), domains of its own (`domains`), title and descriptions, the place for search engines (`place`, `aliases`), visit counter, crash reports (`reports`), thanks for the data |
| `pages.json` | Words of the pages to read beside the game, for people and search engines, in each language. `tools/pages.mjs` builds them, `sitemap.xml` and `robots.txt` from it. A new tour needs its name there in every language but English. Optional |
| `frame.json` | The point all metres count from, and its UTM zone, for `tools/lib/frame.py` and `src/shared/frame.js` |
| `known.json`, `places.json` | For the tools: what is known by hand of the city's streets and water, and what public buildings are called in its language. Both optional |
| `public/` | The survey in `world/` ([not in git](#where-the-maps-are) once it is published), the metro's announcements in `metro/`, `PHOTOS.md`, `social.jpg`, `favicon.ico`, `favicon.svg` and `apple-touch-icon.png`. A file here also replaces a shared one of the same name, such as `signs.webp` |

Barcelona, the first city, is the exception: its `world/`, `metro/`, `PHOTOS.md`, `social.jpg` and favicons stay in `public/`. Other cities never get those, so a new one also has to credit the shared photographs in its own `PHOTOS.md` and bring its own favicons.

    npm run build                    # Barcelona, into dist/
    CITY=<city> npm run dev          # another city
    CITY=<city> npm run build        # into dist-<city>/
    CITY=<city> npx cf deploy        # builds and publishes it

Every city is published by a Worker of its own, at an address of its own, with `CITY` set among its build variables. If its `site.js` lists `domains`, publishing leaves the Worker no address at `workers.dev`, unless it also says `workersDev: true`, as Barcelona does to keep its old links. The domains themselves are attached to the Worker by hand, in its Cloudflare account under Settings > Domains & Routes; publishing neither adds nor removes any. The sites do not know of each other: the build stops if a page contains the game's name, address or email of another city in `cities/`, or another city's name outside the survey (`tools/city.mjs`). The one exception is the note `original` in a city's `site.js`, a row on the About page that credits the game it is made from.

Cloudflare builds Barcelona from this repository. The other cities with a Worker are published by GitHub, `.github/workflows/cities.yml`, and may be in another Cloudflare account. Every push to `main` builds and publishes them. In a public repository, this workflow also publishes a `workers.dev` preview for each pull request from a branch of the repository, never from a fork. It posts the preview address and removes the preview when the pull request closes. A new city goes into the list `city` there and needs a repository secret `CLOUDFLARE_API_TOKEN_<CITY>`: an API token of that account alone, with the role **Editor** for that Worker alone. Someone with access to the account creates the Worker and attaches its domains once beforehand. `account` in `site.js` names the account. Without the secret nothing is published. A preview needs the Worker to exist.

### Crash reports

A city with `reports: '/report'` in its `site.js` says when the game breaks; Barcelona and Rome do. The game (`src/shared/crash.js`) sends errors nobody caught, a lost picture, a shader the graphics card refused, and, on the next visit, a ride that ended without the page being closed, which on a phone mostly means it ran out of memory (now and then it is a false alarm). Chrome and Edge also report a dead tab by themselves. A few lines on the Worker (`worker/report.js`) write each as an error, and Cloudflare's [Workers Issues](https://developers.cloudflare.com/workers/observability/issues/) groups them: in the dashboard, under the Worker's **Issues**. There it can be told to send new ones to a chat or a webhook. A report holds the version, the browser, the name of the graphics card, the picture quality and the place to the nearest 100 m, and no name. The code in a stack is the built one: to read it, check out the commit named in the version and build it with `npx vite build --sourcemap`.

The Worker's code runs for `/report` alone. Any other address that is no file gets a `404.html`, so bots probing for `/xmlrpc.php` and the like are not taken for trouble.

`npx cf deploy` builds the page and the Worker's code together, with [Cloudflare's Vite plugin](https://www.npmjs.com/package/@cloudflare/vite-plugin), for every city alike. Run `npm run check:others` to build and start the other cities in a browser.

`CITY` also picks the frame in `tools/lib/frame.py`. The tools that read Barcelona's own open data, and those that write straight to `public/world`, still work for Barcelona only, but for these three. In another city they take playgrounds, dog areas, bollards, stop and give way signs and missing drinking fountains from OpenStreetMap (through Overture Maps) and write them into its finished squares. Run them again after every rebuild of the squares:

    export CITY=<city>
    python tools/fetch/fetch_overture.py $R/ov W S E N infrastructure land_use segment
    python tools/passes/street_posts.py $R/ov --write
    python tools/passes/playgrounds.py $R/ov --write     # what stands in a play area is an estimate: that of a Barcelona area of like size
    python tools/passes/mapped_signs.py $R/ov --write    # last

The city limit and the far houses are in `edge.json` in `world/`. After every change of the ground in the squares, run `python tools/world/horizon.py edge` (with `CITY` for another city than Barcelona; a test fails until then). Where the far houses come from is in `data/beyond-<city>.json`, made once by `tools/world/horizon.py houses`, and Barcelona's far photograph by `tools/world/horizon.py photo`.

Soccer pitches get their lines, goals and fences from `cities/<name>/pitches.js`, which `CITY=<name> python tools/world/pitches.py WORK` makes from OpenStreetMap. A new city needs that file (an empty list will do) and runs the tool again after a rebuild of its squares.

How busy the streets are is in `traffic.json` in the city's `world/`: by street name, rows of x, z and vehicles a day. Without it cars go by the number of lanes. If a city has no counts but every street has an estimate, `*` holds the figures of the streets not listed, by one, two and three or more lanes; quiet quarters then get fewer cars. `tools/world/build_traffic.py` makes such a file from the classes of OpenStreetMap's roads, for any city; it needs `segment` from the line above and also runs again after a rebuild. A city corrects the estimate with figures of its own in `cities/<city>/traffic.json`, as Rome does, or overrides it with real counts in `cities/<city>/tools/traffic.py`, as Barcelona does.

Which ponds are fountains or swimming pools, and the fountains' jets, are in `water.json`. `CITY=<city> python tools/world/build_water.py $R/ov` writes it from the layers `water` and `infrastructure` and also runs again after a rebuild. How the jets look is an estimate from the shape of each basin (`tools/lib/spouts.py`). The fountains drawn by hand get their water in `cities/roma/water.js`.

Shops come from `tools/world/build_trades.py`, which takes Overture's places in every city unless the city has a source of its own in `cities/<city>/tools/trades.py`, as Barcelona does with its census. What buildings are for comes from `tools/world/build_uses.py` in the same way: the class of Overture's buildings, unless the city knows more in `cities/<city>/tools/uses.py`, as Barcelona does. What public buildings there are comes from `cities/roma/tools/town.py`, which runs it too. `lists` does it in a rebuild; `CITY=roma python cities/roma/tools/town.py places $R/ov cities/roma/public/world` does it again on finished squares, from the layers `place`, `building` and `land_use`. Put Rome's map of special buildings there as `special.json` and the same step also takes churches, schools and more from it (the top of the tool says where it is from). With `nidi.csv`, `infanzia.csv` and the layer `address` there, it also adds the nurseries and preschools the city runs, from its open data; `town.py nurseries` does only that, on what is there.

OpenStreetMap has the point of the street where a sign holds, so where its post stands on the pavement is an estimate too. Other traffic signs are not mapped.

### Repairs to finished squares

Maps have gaps, and squares meet. These steps mend what comes of it, in any city that names them under `data` in its `rebuild.toml`:

| Step | Tool | Does |
| --- | --- | --- |
| `ground` | `tools/passes/restand.py` | Sets each separate building on its own ground, and closes gaps in its walls |
| `twins` | `tools/passes/twins.py --write` | Takes out houses and walls that stand twice in the same place |
| `roads` | `tools/passes/open_roads.py WORK --write` | Opens streets that the pavement had swallowed, and cuts back paving that reaches into a lane |
| `levels` | `tools/passes/open_bridges.py`, `tools/passes/medians.py` | Takes out the walls that close a street under its bridge, and levels the earth left between two carriageways in a cutting |

`CITY=<city> node tools/checks/check_lanes.mjs` lists the lanes that still have paving across them. `road_audit.py` and `bridge_lanes.py` in `tools/passes/` can cut more, but they know less of the street than `open_roads.py`: look at what they propose before you add `--write`.

### Kiosks, walks, clear lanes and pigeons

These three work on the finished squares of any city. A city that lists `strolls`, `clear` and `pigeons` under `data` in its `rebuild.toml` gets them with every rebuild, in this order:

| Tool | Does | A city may give |
| --- | --- | --- |
| `tools/passes/terraces.py WORK --write` | Newspaper and flower kiosks, and people strolling down the middle of the ramblas | `kiosks` in `known.json`: words for the two kinds of kiosk, looked up in Overture's places. Or a list of its own, `kiosks.json`. `tools/terraces.py`: the terraces it has allowed |
| `tools/passes/clear_lanes.py --write` | Moves what stands in a lane to the pavement, and leaves out what finds no room | nothing |
| `tools/passes/squares.py WORK --write` | A flock of pigeons on the open ground of each plaza | `plazas` in `known.json`: how the names of its plazas begin. `tools/squares.py`: plazas that it knows from elsewhere |

`tools/world/audit.py --fix` only deletes what stands wrong, while the squares are being built. `clear_lanes.py` comes later, when buses and trams have their routes too.

### Bridges and tunnels

A city whose own map knows how high its roads run lists `levels` under `data` in its `rebuild.toml`. The step works on the finished squares, after every rebuild, and gives bridges, viaducts, underpasses and tunnels a road surface of their own, with the code of Barcelona's ring roads in `tools/world/rondas/`. Which streets they are comes from Overture. `cities/<city>/tools/levels.py` reads the heights from the city's map and hands them over: `levels(folder, box)` gives spot heights, lines with a level and a height, and the roadway on bridges and in tunnels. It may also have `on_the_ground()`, the bridges that stay part of the ground, and `settled(tiles)`, which takes out scenery that a real road has replaced.

### Other times

A city with a `history.json` gets the mode Time travel: ground plans of a period over the streets of today, with names and dates. [docs/history.md](docs/history.md) says where the plans come from, what is left out and how to add a place or a period. The code is in `src/history/`; `tools/fetch/fetch_history.py` builds the files. It does not depend on the squares, so a rebuild leaves them as they are. In Rome one can also drive a chariot through the city of AD 320, on a page of its own (`past.html`, `src/antiquity/`, built by `tools/world/build_ancient.py`).

### Places below ground

A city with an `underground.json` gets brown signs in the street, marks on the map and the mode Underground. [docs/underground.md](docs/underground.md) says how to add a place, where the plans come from and what they leave open. The code is in `src/underground/`, next to the metro's in `src/subway/`; `tools/fetch/fetch_underground.py` (step `underground`) builds the files and has to run again after every rebuild of the squares.

### Museums

A city with a `museums/index.json` in its public folder gets museums one can enter, with paintings to look at from close up. [docs/museums.md](docs/museums.md) says how to add a painting or a museum, and which pictures may be used.

### Street containers

Maps know few of the containers for household waste. A city that lists `bins` under `data` in its `rebuild.toml`, and says in `known.json` how it collects its waste, gets estimated ones after every rebuild: `tools/passes/street_bins.py --write` sets banks of them along the kerb, closer together where more people live, and takes away the few parked cars in their way. `bins` holds the square metres of building for each bank (`floor`), what stands in one (`mix`) and the quarters where waste is collected at the door (`without`). Containers from the map stay. An estimated one has a fifth value, 1, in its row. Rome's numbers come from the city's open data: 67,778 containers in 2018, about 153 residents for each bank.

### A city's metro trains

All cities share the shape of one train (`src/subway/train.js`); `METRO.cars` says how many cars it has and `METRO.trains(line)` gives the coat of a line's trains. Two lines that look alike should get the same object, so that nothing is made twice.

| In a coat | Says |
| --- | --- |
| `side`, `top`, `low`, `door`, `nose`, `rail` | Colors of the side, of what is above and below it, of the doors, the front and the rail above the doors |
| `edge`, `seam`, `outline` | The leaf's thickness, the gap between two leaves, and a dark line around each door (optional) |
| `stripe` | `{ y0, y1, color }`: a stripe along the side, either below the windows or a band around all of them. Optional |
| `window`, `pane` | The windows of the side and of the doors: bottom, top and corners in metres; `half` the width, `rim` and `sill` of the dark frame, `split` the height of a bar across. `ends: true` adds a small window at the ends of the cars |
| `front` | One of the two in `FRONTS`. `mask` is complete in itself; `screen` also takes `mask` (bottom and top of its dark pane, and a thin `line` around it), `windscreen` (bottom and top), `lamps` (`[from the middle, height, radius]`), `driver` and `sign`, the words above the windscreen |
| `arms` | The city's arms on the front and beside the cab |
| `seat`, `kept`, `header`, `floor` | Colors of the seats, of those kept for who needs them, of the panels around the screens (optional) and of the floor, which can change `across` the train |
| `room`, `ceiling` | A tint for the walls inside and the color of the ceiling. Optional |
| `pole` | `loop` or `fork`: poles that part in two. Optional |
| `number`, `numbers`, `word` | How high the cars' numbers stand and what they are (first, middle, last car), and a word on the stripe |
| `lamp`, `vents` | A lamp above a window, and grilles at the ends of the cars |

### Metro, trams and buses of another city

`tools/world/build_transit.py` makes a city's metro, trams and buses from two sources: tracks, stations and platforms in Overture (OpenStreetMap), and the city's GTFS timetable. `tools/transit/metro_lines.py`, `tools/transit/rails.py` and `tools/transit/freeze_timetable.py` do the work for every city; the city's file only names lines, operators and entrances. Each of the two steps can run again by itself:

    CITY=<city> python tools/world/build_transit.py metro $R/ov
    CITY=<city> python tools/world/build_transit.py lines $R/ov $R/gtfs.zip
    CITY=<city> node tools/transit/snap_stops.mjs --write
    CITY=<city> node tools/transit/bus_names.mjs $R/ov/stops.json --write

Tram lines are kept whole. Of each bus trip only the stretch over the map is kept, from the stop before it to the stop after. The timetable is frozen into a typical weekday, Saturday and Sunday, so it does not expire but grows old. `METRO.voice: false` keeps the recorded voice out of trains, buses and trams where a city has no recordings of its own.

### Publishing

Cloudflare publishes the game with [`cf`](https://developers.cloudflare.com/cf/): once this repository is connected to a Worker named `bike-through-barcelona`, every push to `main` publishes the game, and other branches get a preview. The Worker's settings are in `cloudflare.config.ts`, the commands in the Cloudflare dashboard, under the Worker's **Settings > Build**:

| Setting | Command |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx cf deploy` |
| Preview command | `npx cf previews deploy` |

`cf` builds the page and the Worker's code itself. `npx cf deploy --dry-run` tries it without an account.

## Versions

Every push to `main` that passes the checks on GitHub becomes a [release](../../releases). (Those called `map-…` hold [maps](#where-the-maps-are) and are no versions.) Its number is the time of the commit in Barcelona: `2026.12.24.1953` was made at 19:53 on 24 December 2026. The pause menu shows it with the commit, and feedback issues and the speed test name it too. Previews and local builds say “test build”. There is no number to raise by hand; see `tools/version.mjs` and `tools/release.sh`.

## Launch check

Run the unit tests and browser checks locally before merging:

    npm ci
    npm test
    npm run build
    npm run check:start
    npm run check:others

`tools/checks/start_check.mjs` opens the built game in Chromium, presses Start, rides by every means through night and a storm, opens the menu and map, and checks a sample of city squares. Use `npm run check:start -- --all` for every square. It brings its own Chromium for Linux. Elsewhere, point `CHROMIUM` to Chrome or Chromium.

In a public repository GitHub runs the tests and browser checks for every pull request and every push to `main`. Each pull request from a branch of the repository also gets a quality report: how much of the code the tests run, and how complex it is, compared with `main`, and which imports go the wrong way. It covers the game, the cities and the tools in Node and Python; how much of the tools the tests run is there when a tool changed. A second comment compares the speed of the game before and after (`npm run check:speed`, see [Speed check](docs/engine.md#speed-check)), with its frames per second on a Mac some minutes later (`npm run check:fps`). A function that goes over a complexity of 15 fails the checks: split it into smaller ones. Functions that were over it before may stay, but one that moves to another file or gets a new name counts as new. The rest of the report and the speed never fail them. The checks also fail when an import goes the wrong way between the folders of `src/`, or in a circle, or when a city's drawing uses a part of the game that is not a drawing tool; `npm run check:imports` lists such imports, and the rules are in `.dependency-cruiser.js`. While the repository is private they are off, to save minutes: open **Actions → CI → Run workflow** and select the branch to run them once. GitHub then still publishes the release on `main`, and Cloudflare still runs the Barcelona browser check before publishing production. If no browser runs on Cloudflare, the build prints a warning and publishes anyway.

Run `npm run check:start -- --gamepad` for the controller and desktop mouse regression checks. It feeds the browser a simulated standard-mapped controller.

## Contributing and license

Fork it and make it yours. Pull requests are limited to collaborators, so changes from forks are not merged here.

The code is under the [MIT license](LICENSE). Map data, photographs, several models, fonts and recordings are not: [ASSETS.md](ASSETS.md) says what is under which terms.
