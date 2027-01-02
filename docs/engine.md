# Playing and checking the engine

What every city built on Annamo does, and how to check it. Places and names in the examples are Barcelona's. To build a city, start with the [README](../README.md).

## Controls

Choose **Travel by** in the pause menu or press **1** for the default scooter, **2** to walk, **3** for a bicycle, **4** for a compact Fiat 500, **5** for Aranya, who swings through the streets on lines, **6** for a hang glider, or **7** for the giant lizard. Switching stops you in place. Hold Shift while moving forward to run, sprint on the bicycle or boost the scooter. On touchscreens, slide up instead. The Fiat reaches 120 km/h. Hold S to brake and then reverse. Press V to change cameras.

A standard-mapped gamepad can start the game and control the ride, pause menu, and map. Press **A / Cross** to start. Use the **left stick** to steer, **RT / R2** to accelerate, **LT / L2** to brake, and **Menu / Options** to pause. In menus, use the **D-pad** or **right stick** to move focus, **A / Cross** to select, and **B / Circle** to go back. Left and right change a focused slider or list. Open **Gamepad** in the pause menu for all bindings, remapping, stick settings, and vibration.

On the map, use the **left stick** to pan and the **triggers** to zoom. **X / Square** selects the point under the crosshair and **Y / Triangle** recenters on you. Select the search field to type with the on-screen keyboard. If the browser blocks audio until a keyboard or mouse gesture, click the canvas or press a key once.

In front of a metro entrance, press **G** or tap **Go down**. Step into a train when its doors open, and get off at any station of the 14 lines. Passages in the halls lead to other lines, and the stairs and lifts at any station on the map bring you back to the street.

Press **O** for the radio, and **,** or **.** for another station, or choose one with the radio button at the top of the screen. It plays live streams straight from the broadcasters: in Barcelona eight public stations of 3Cat and RNE, elsewhere the city's own. It is off until you switch it on, and until then no broadcaster is contacted. The stations are listed in `radio.js` in the city's folder.

The red line on the map is the path you have ridden; **Clear my path** wipes it, and brings it back if you tap again before closing the map.

Each city has its own guided tours. Open the map (**M**, or tap the little one), start at the first stop or join at the nearest one, and choose **Autopilot** in the tour's panel or press **P** to have it drive itself. The search finds streets, stations and public buildings, also by kind.

For a direct start, append `?travel=foot`, `?travel=bike`, `?travel=car`, `?travel=aranya`, `?travel=lizard` or `?travel=scooter` to the game URL.

### Aranya

Aranya (Catalan for spider) is the game's own character, in a suit of broken tiles. Hold **Space** to swing and let go to fly; hold on and the next line comes by itself. Lines hold to houses, trees and lampposts. **F** pushes you on in mid-air when there is nothing to hold, **E** pulls you up to a roof, and **Shift** hauls the line in. On foot, **W** walks and **Shift** runs, on walls too: slowly one crawls, fast one runs upright. Walking off the edge of a roof climbs down the other side; running off it jumps. On touchscreens, one thumb runs and steers and the other holds the **Swing** button or taps **Push** or **Zip**.

`src/player/swing.js` holds the physics, without any drawing: true gravity, air drag and ropes that only pull. `src/buildings/blocks.js` turns the houses into solid blocks to hold on to, climb and stand on, with roofs, parapets, balconies and landmarks taken from what is drawn. `src/player/swinger.js` draws the body and the lines, and `src/player/aranya.js` ties them to the game.

### The giant lizard

A peaceful giant, about fourteen metres tall, upright and heavy with jagged plates down its back, that shows the streets from the height of a fifth floor. Each city names it (`WORDS.lizard`) and gives it a coat (`LIZARD` in `scenery.js`): Barcelona's Llangardaixot wears broken tiles. **W** walks, **Shift** runs and **B** roars, and its plates light up; on touchscreens a tap with a second thumb roars. It breaks nothing: it steps over cars and people, houses, buses and trams stop it, and it ducks in tunnels and under bridges. People stop to film it. It does not fit through the doors of buses, trams and the metro, and it carries no parcels.

`src/player/lizardWalk.js` says where feet and tail go, without any drawing, `src/player/lizardBody.js` draws the body, and `src/player/lizard.js` ties them to the game. What it steps over is marked `low` where walls are made (`src/street/walls.js`).

### Hang gliding

Open the map with **M** and select **Launch sites**. Pick a roof lift at Torre Mapfre, Hotel Arts, Torre Glòries, Hotel W, Diagonal ZeroZero, Edifici Colón or Torre Urquinaona, or start on a slope: Montjuïc and its castle, Tibidabo, the Observatori Fabra, the Carretera de les Aigües, Sant Pere Màrtir, the Turó del Putxet, the Park Güell hill, the Creueta del Coll, the Búnkers del Carmel, the Turó de la Peira or the hills of Roquetes. **Go to lift** and **Go to launch** equip the glider. You can also walk to a lift and take it up or down with **G**. On a roof, switch between walking and the glider with **2** and **6**.

Turn to aim, then press **Space** to run and jump. With the glider equipped, you can also select an unmarked steep slope on the map. **Go to launch** puts you there facing downhill if the spot is clear. On ordinary streets the wing stays packed. Away from the roofs, takeoff needs a clear run and a sustained drop ahead, at least 27 metres over 140 metres. In still air a level wing glides about ten metres for each metre of height lost. **A** and **D** bank, **W** dives for speed, and **S** pulls up. Release the controls to recover from a stall. Listen for rising beeps in warm air on sunny days. The haze thins as you climb, and distant houses then stand up to 6 km away instead of 3.3 km, in Mobile and Lighter 4.5 km instead of 1.9 km. Near the edge of the map the haze stays, to hide it. Touch down on land to stow the glider and continue on foot. Hitting the sea sends you back to launch. While flying, **R** or **Pause → Return to launch** takes you back for another try.

On a gamepad, press **R3** for the lift and **A / Cross** to launch, then bank and pitch with the left stick. On a touchscreen, tap **Roof lift** or **Launch** and drag to fly. Push up to dive and pull down to flare.

## How it draws

The photograph and the paper map of the whole city come in pieces of at most 2048 pixels, which every phone can hold (`tools/world/pieces.py`); `city.json` says where each lies.

A square left behind goes from view at once, but what it held on the graphics card is freed a little each frame (`src/shared/bin.js`): freeing one whole square could stop the game for half a second. The scene itself does not update its matrix (`scene.matrixAutoUpdate` is off), so that three.js does not work out the place of every still thing for every picture: a new mesh with `matrixAutoUpdate` off needs `updateMatrixWorld()` or `matrixWorldNeedsUpdate = true` once it is in place.

The ride does not wait for every picture (`src/shared/later.js`). The pieces of the photograph, the rooms behind the windows, the traffic signs and the relief of walls and road come while the city is being built, or after the start on a slow connection. Until then a small sheet of the whole photograph (`ortho-small.webp`), plain rooms, bare signposts and smooth walls stand in. WebGPU still waits for them.

The photograph and the photographed rooms come as KTX2 (`src/shared/ktx2.js`), which the graphics card keeps packed: about 42 MB instead of 333 MB for the wider of the two maps on a phone. The `.webp` of each stays next to it, for the tools and for browsers where unpacking fails. Both renderers use the packed pictures on supported devices. After a change to one of these pictures run `tools/assets/ktx2.py`; a test fails until then.

The city is cut into 400 m tiles that are fetched and built round the rider (`src/street/tiles.js`); beyond them stands a plain skyline under the city's aerial photograph (`src/buildings/far.js`). `public/world/` holds the data: one file for every 800 m square, and those that `build_far.py` makes for the city as a whole.

Light: two photographed skies turned to where the sun stands (`src/sky/sky.js`; Rome has a day's sky, plaster and roof tiles of its own, made by `cities/roma/tools/surfaces.py`), the street itself photographed now and then to light the shade, and the finish of the picture, from shaded corners to film tones (`src/render/post.js`). The road is worn in `src/street/ground.js`.

Windows use [interior mapping](https://www.gamedeveloper.com/programming/interior-mapping-rendering-real-rooms-without-geometry). Homes and offices draw from 20 panoramic views and 16 generated apartment layouts, each with a depth map (`src/buildings/homeRooms.js`), and one house keeps to one tone of curtains. If those pictures do not load, the rooms stay plain. Procedural windows have explicit glass masks. All room layouts are illustrative.

The 48 shop interiors include 16 alternate layouts. Each occupied storefront picks a layout for its trade from its stable seed. The shader traces the view across 0.75 to 1.10 m of clear floor first. Rays that meet the sides, floor or ceiling stop there. In every city, WebGL 2 draws furnished shops, homes and offices at full detail up to 80 metres from the glass. Between 80 and 88 metres it blends into the two-layer depth photographs. Add `?roomInteriors=photo` to compare the photographic version. The entrance is a visual effect and shops cannot be entered.

## Street detail and seasons

The browser chooses a season from the calendar month. Append `?season=autumn` to preview leaf clusters and autumn colours, or use `winter`, `spring` or `summer`. The game varies crown tint by tree group. Winter retains foliage. Leaves are static, with denser groups on the road side of nearby kerbs in autumn and winter.

Treat inferred details and neighbourhood palettes as visual approximations. The market arch trim follows the existing fanlight artwork. Café furniture reuses the credited CC0 derivatives below.

## Fronts read from photographs

Some house fronts were read by eye from street photographs into `public/world/fronts.json` and are built in 3D like any other house (`src/buildings/readFronts.js`). No photograph of a front is drawn.

## Checking the first-person view

Run `npm run build` and `npm run preview`. Capture the start at Plaça de Catalunya with:

    node tools/checks/check_view.mjs afternoon.png --quality high --hour 16.8
    node tools/checks/check_view.mjs evening.png --quality low --hour 21
    node tools/checks/check_view.mjs sep.png --foot --quality low --benchmark --at 26 -26.4 -2.05
    node tools/checks/check_view.mjs market.png --foot --quality low --benchmark --at 90 282 2.92

Compare matching views on the same hardware. The capture time includes a blocking PNG readback. Use draw calls and triangles for a repeatable workload comparison and the in-game benchmark for riding performance.

The check seeds traffic and walkers, sets the camera and time, and captures the WebGL canvas without the HTML controls. It reports shader and WebGL errors. Use `--chromium /path/to/chromium` for a system installation or `--software` to exercise shaders without a GPU. Software rendering can take several minutes and does not measure gameplay speed.

High quality uses a 54 m shadow inset aligned to the sun, over a 260 m area. Both maps stay in world space so the six faces of a street reflection can share them. With WebGL the wide map is drawn every other picture: it is only looked at beyond the close one. Reflections leave out squares whose things would fill only a dot or two of them. A computer or phone that the browser holds to 30 pictures a second, as in low power mode, starts lighter unless a detail was picked. Low quality uses a single map. Road and paint materials share one single-channel lane mask per tile (1 MiB high, 256 KiB low). Contact shadows under traffic, parked vehicles and walkers use three instanced batches.

## Mobile picture

Devices with a coarse primary pointer start in **Mobile**. Desktop starts in **Full**. A saved choice in **Settings → Picture → Detail** overrides detection. To compare the same street without changing the saved choice, use `?q=mobile`, `?q=low` or `?q=high`.

Mobile draws the city at 70% of the output width and height, then enlarges it with a single sharpening pass. The output is capped at 1.3 million pixels and 1.5× device scale. The heads-up display stays at browser resolution. Reflections of the street are renewed every 27 m instead of 9. They leave out lamps, benches and other small things, and small things throw shadows only nearby. On iPhones and iPads, houses are not drawn into the depth buffer first, because their graphics chips skip hidden surfaces by themselves. With WebGL, houses, trees, vehicles and people that stand fully behind nearer houses are not sent to the graphics card (`src/render/behind.js`); each side of a reflection leaves out what is hidden from where it is taken, and shadows still have them all. Hills hide nothing, only houses, so it saves little from above or in open squares. Smaller screens (short side up to 360 CSS pixels), devices reporting up to four CPU threads or up to 4 GB of memory use 66%. The two profiles budget 30 or 16 moving road vehicles and 70 or 35 roaming pedestrians, respectively. Scheduled transit and additional street activity are separate.

A phone can take most of a second to make one large shader, so all of them should be made before the ride. `rehearse()` in `src/render/warm.js` draws one car of each make and one walker, too small to be seen, and a new square asks for its own shaders while it is still hidden. A new vehicle or creature with its own material belongs in that rehearsal.

**Adapt picture to speed** is on unless you switch it off. A device that rides at an even 60 for a while also gets a finer picture (`src/render/finer.js`): up to every dot of a Retina screen in Full, more dots and smooth edges in Mobile. It is the first thing to go when pictures fall behind. In Full it never draws less than one dot for each dot of the page (two thirds of the sharpest on a Retina screen). In Mobile it can reduce the internal scale a further 25%. Use `?fix` to hold sharpness steady. Mobile targets 60 frames per second, switches to 30 after four seconds averaging below 38, and tries 60 again after 15 seconds. The speed test disables frame pacing and adaptive changes for a repeatable comparison.

Run `npm run check:start -- --mobile` after building to exercise the touch defaults in Chromium. Add `--webgpu` to check the native renderer. These checks simulate touch input and use software rendering. Compare sustained frame rates and heat on real devices before judging battery life.

## Graphics renderer

Automatic uses WebGPU on desktop and WebGL 2 on devices with a coarse primary pointer. Choose a renderer under **Settings → Picture → Graphics renderer**, then select **Reload to apply** to remember it in that city. Settings is available from the start screen and while riding. For a test link, use `?webgpu=1` to request WebGPU or `?webgpu=0` for WebGL 2. Unsupported browsers and the 1990s look use WebGL 2. If the device is lost, the GPU reports an uncaught error, or a frame throws an exception, the game reloads in WebGL 2. It saves your position and hour when session storage is available.

WebGPU limits the drawing buffer to 3,686,400 pixels (2560 × 1440 at 16∶9) and the device’s texture dimension limit. The city still uses four samples for edges. The final screen pass uses one. If the browser kills a tab without firing `pagehide`, restoring that tab with its session storage intact starts WebGL. A new WebGPU request can try again.

Both renderers use the same city, simulation and shaders. Effects are written once, as GLSL in `onBeforeCompile` or a `ShaderMaterial`. `src/render/wgsl/` translates them to WGSL while the game runs, and `src/render/gpuPatched.js` puts them into the node materials of three.js. Don't write separate WebGPU versions. A few things differ underneath:

- A projected depth runs from 0 to 1 and not from -1. Our own shaders can ask for `DEPTH_FROM_ZERO`.
- Points are one dot wide, so flakes and lamps are small instanced squares.
- A picture takes one or four looks at each dot. Railings need four, since their bars come from `alphaToCoverage`.
- A texture that is `NearestFilter` both ways has no sampler. Read it with `texelFetch`.

Compare `?bench&q=high&webgpu=0` and `?bench&q=high&webgpu=1` on the same machine, browser, viewport and power setting. Repeat with `&rain`. For long-session regressions also compare the same extended route with and without zombies. A one-minute speed test can miss memory growth.

On desktop WebGPU, the drawing resolution stays steady during a ride. The renderer prepares aerial textures ahead of the rider and spreads street reflection updates across frames. Temporal reprojection uses the projection that actually drew the depth buffer. Wet streets use the full reflection ray budget nearby and fewer steps in the distance. Add `&gpuBaseline` to compare with the previous desktop WebGPU rendering path at the same place and hour.

Both renderers show the map-jump progress bar when the city prepares new light or compiles weather effects for the first time. Later changes between prepared weather effects keep their gradual transitions during play.

### Before making WebGPU the desktop default

Use the same drawing buffer dimensions for speed comparisons. The WebGPU cap can otherwise make a Retina comparison misleading. Record time to first ride, 95th percentile frame time and stutters while streets load. Steady-state frame statistics skip the first 30 frames and intervals of two seconds or more. The report counts foreground freezes of at least two seconds separately. Add `&why` for repeated laps with smaller pictures, street reflection updates paused, or traffic and people held still.

Repeat the same route through dense streets until old tiles have been removed and reloaded several times. Compare three.js resource estimates and texture and program counts at matching points. The benchmark samples from the start of the ride and reports the peak estimate. Driver allocations and browser memory need separate inspection. Growth on the first visit may be a cache filling up. Continued growth on every lap warrants tracing tile disposal and material lifetimes.

Compare fixed views in both renderers at the same hour. Check shaded walls, shiny gloves, windows, railings, wet streets, snow, the coast, underground scenes and photo mode. Repeat on Chrome on a Mac and other desktop GPU families before changing the default. Keep WebGL available for recovery and on phones.

Run `node tools/checks/check_gpu.mjs` for the WebGPU shader checks and the WebGL/WebGPU pixel checks for moving rain, snow, puddle ripples and car occupants. The ride job runs this check on pull requests. After `npm run build`, run `npm run check:start -- --webgpu` and repeat with `--full`. Add `--slow` to check startup on a slow connection. Add `--recovery` to a WebGPU run to force a render exception and verify the return to WebGL at the same position. Use `--fallback` in place of `--webgpu` to simulate a browser without WebGPU. Set `CHROMIUM` to a local Chromium executable if needed. These software GPU checks exercise correctness. Measure speed on hardware.

## Shaders that a phone refuses

Browsers usually allow 16 textures in a shader, but Brave on an Android phone allowed 13. The houses read 15 with the Mobile picture. Where there is less room they get a simpler paint: first without graffiti and the people in the rooms, then without the pictures behind the windows, then with the color of the wall alone (`src/render/shaderTrouble.js`). The same happens if the graphics card refuses their shader for another reason. Otherwise they would stay black, because only their bare shape would be drawn. The launch check also rides with a limit of 13, so every other shader of the Mobile picture has to fit into that. Open the game with `?gpu` to see on the screen what the card allows and which shaders it refused, with its own error text.

## Speed test

Open the game with [`?bench`](https://simbarna.com/?bench), or start the **Speed test** with the debug button at the top of the screen. It rides one minute along Comte d'Urgell with fixed traffic, light and picture size, then shows average and slowest frame rates, how long the start took, stutters, graphics card and version, ready to copy. Add `&q=low` or `&q=high` to choose the picture. Add `&rain` for a wet ride. The minute begins once every picture is there (see [How it draws](#how-it-draws)); the result gives both that moment and the earlier one from which one could ride.

Use `?bench=start&q=high` to measure a minute standing still at the starting point in Full detail, with traffic and pedestrians moving. In Barcelona this faces El Corte Inglés in Plaça de Catalunya. Compare the same browser, window size and power setting, using the reported pixel dimensions to check that the resolution matches. Add `&why` for the diagnostic laps.

The result also says how long the game's own work took in slow and in other frames, and whether slow frames follow a renewal of shadows or reflections. Add `&why` to find out what slows a device down: after the minute, short laps on the slowest stretch leave out one thing at a time, such as the graphics card's work, most of the dots, or traffic and people. Everything is on again in the lap before and after each, whose rates stand beside it: a cut only helped if it is faster than both. That takes about 90 seconds more and needs WebGL. Use `?bench&q=mobile&why=hidden` to ride short laps by turns with and without the things that houses hide, about 50 seconds more. `&why=reflections` does the same for the reflections alone and tells how long the frames took that renew one.

## Speed check

`npm run check:speed` rides half a minute of the same street in Chromium with Mobile settings, four times, and reports the time the game's own work takes, how long the start and building the streets take, draw calls, triangles, shaders and the size of the download. `CITY` picks the city. With `--base=/path/to/another/dist` it rides both builds by turns and shows what changed; GitHub does that for every pull request that touches the game and writes the result in a comment.

Nothing is drawn, as most of GitHub's machines have no graphics card. Frames per second come from the check below and, for a phone, from the speed test above. Counts (draw calls, triangles, shaders, download) hardly vary between runs, and a change of more than 2% shows. Times vary, so a change shows only from 15 to 25% on, and only if every run of one build lies outside those of the other. Shaders built while riding are felt as hitches.

`npm run check:fps` needs a graphics card and Google Chrome. It draws 300 frames of the same ride, each to its end before the next, twice, and tells frames per second and how long the graphics card works on a frame. `--base` compares two builds: both are open at once and take turns every 5 frames, and each frame is compared with the same one of the other build. GitHub does that on Macs with an Apple M1, which takes about five minutes, and adds the result to the same comment. Those machines are shared, and the same build gets anything from 20 to 45 frames per second there, so compare only the two columns of one report. Identical builds came out within 4% of each other, and drawing what houses hide, about a sixth more work for the graphics card, showed as 10 to 17% fewer frames. A change shows from 6% on.

The streaming check starts near Verdaguer, toggles traffic twice, crosses a tile boundary and samples rendered frames during resolution changes. A worker prepares pavement meshes, collision masks, light pools and lane wear, and then plans the flat roofs of the tile and works out where its woods may grow (`src/street/ahead.js`). The main thread can build those resources independently if workers or canvas APIs are unavailable, and does so for whatever has not arrived in time.

On a line of 10 Mbit/s or more that is not mobile data, the game also fetches the tiles within 2.4 km (1.2 km on a phone), one file at a time, while no nearer file is on its way (`src/street/preload.js`). The files are only read to the end and left to the browser's cache.

## Riding buses and trams

Trams and the red TMB lines can be ridden. The yellow and blue lines drive by but cannot be boarded, as they leave the city; a red line that reaches past the map ends its ride at the last stop inside. Within a few meters of a stop, its name and the next arrivals show; tap one to skip the wait. When the doors open, press **G** or tap **Get on**. Aboard you walk the aisle, **Space** sits you down, **L** lists the stops ahead and skips to one, and you walk out of an open door (or press **G**) to get off. **V** looks at the vehicle from outside. Rides end at the last stop inside the map.

`src/transit/ride.js` is the ride, `src/transit/rideCabin.js` the inside, built only for the vehicle ridden, and `src/transit/rideLogic.js` what needs no drawing. Buses drive at street speed (up to about 40 km/h). One that is ahead of its timetable waits at its next stop, unless somebody rides it. Buses still follow traffic; a tram with a rider, or one waited for, stops at every stop with its doors open. Skipping moves the clock of buses and trams on (`src/transit/transitClock.js`), and pausing a ride holds it.

The stop board shows how long until a vehicle can be boarded (`boardWait` in `src/transit/rideLogic.js`), not its timetable: a bus pulls in soon after it is due out of the stop before and waits there for its time, and a late one stays on the board until it has left.

Buses halt beside the shelter or post the game draws: the timetable's positions are often some meters off, so after `tools/world/build_transit.py` or `tools/passes/bus_stops.py` run `node tools/transit/snap_stops.mjs --write`.

Bus stop names are OpenStreetMap's (ODbL), else the street and the one crossing it, in `public/world/bus_names.json`:

    python tools/fetch/osm_stops.py $R/bcn/infrastructure.json $R/osm_stops.json
    node tools/transit/bus_names.mjs $R/osm_stops.json --write

A ride announces the next stop (a voice from ElevenLabs): "Pròxima parada…" once, and each name in `public/stops`. New names are recorded with `[CITY=<city>] node tools/assets/metro_voice.mjs --stops --tier 2 [--voice <id>]`, stations without `--stops`; a test tells which are missing. Language, voice and model are `speech` in the city's `site.js`, short forms and names the voice gets wrong are `SHORT` and `SPOKEN` in its `facts.js`. Another city's recordings are in the `metro` and `stops` of its `public/`.

## Modes

The pause menu has a page **Modes** (also **J**): **Free ride**, **Courier**, **Marathon** (where the city has one), **The last van** and **Zombies**, one at a time.

### Courier

Choose a random short, medium or long delivery from pickups near you. Select **Other parcels** to see a fresh set. New offers also appear after each delivery or when you move to another area. Pick up the parcel at the door with the yellow ring, then stop at the other door before the time runs out. `?courier` opens the game in this mode. The time comes from the way along the streets, one-way streets respected, at the pace of a real courier: 20 km/h by bicycle, 27 by scooter or car, 10 on foot, and half a minute for the door. On foot the metro counts as walking, and the clock runs on below. With the parcel the map shows the way but takes nobody anywhere, and the vehicle cannot be changed, except for going on foot. Before the pickup, jumping is allowed. A quick delivery earns a tip, a late one a third of the fee. The best time for each route and vehicle stays in the browser; a reload gives up the parcel.

`src/player/courier.js` has the rules, `src/ui/modes.js` the page, `src/player/parcel.js` what stands in the street. The doors are public buildings named in `COURIER` in the city's `facts.js` (`null` for a city without the mode). `node tools/world/courier.mjs --write` (with `CITY=<name>` for another city) finds the ways between them and refuses a door within 80 m of a highway; routes never use one. Run it again after streets or public buildings change.

### Marathon

The city's own marathon on foot, 42.195 km in stages of nearly one length, on streets without traffic and without parked cars. `?marathon` opens the game in this mode. Choose a stage in the menu and the game takes you to its start. The course is on both maps, and more than 25 m off it no distance counts. An even pace is 3.8 m/s; a sprint is 5 m/s and uses up strength in about a minute and a quarter, which comes back at an even pace and at the water tables. The best time of each stage is kept, and all of them together are the time of the marathon. The **Autopilot** button, or **P**, lets the game run to the finish at an even pace; steering or braking takes over again. The time of a stage it helped with is not kept.

A stage starts with the view from above, and the view from before comes back with another mode. The player wears a violet vest with a number, shorts and running shoes, on foot, as long as the mode lasts. Some 60 others run too, 28 on a phone: all wait for the start, some are faster and some slower, and whoever falls far behind or gets far ahead comes in again at the other end.

Steel barriers close every street that meets the course, with a police car behind many of the wider ones, its blue lights flashing, and barriers line both sides where a stage starts or ends. They are made when the mode starts, stop whoever walks into them, and go with the mode. While a stage is run, the curtain of light that marks the edge of the map also hangs 21 m to both sides of the course and holds the runner in, where a street was left open too (`keep` in `src/buildings/limit.js`). `build_marathon.py` works out where they stand and writes them to `world/marathon.json`: `fences` as [x, z, heading, how many barriers] `cars` as [x, z, heading], in metres and degrees, and `shield` as the lines of the curtain. `src/traffic/closed.js` reads them and `closures.js` draws them.

An arch marks where each stage begins and ends. It stands in the middle of the roadway, where the street is straight and clear of houses, so stages differ by a few metres (`ends`); it says START where the stage that is run begins and FINISH otherwise, with the kilometres so far, and the mats that take the time lie under it. Before the start everybody waits behind it in rows between its legs (`gather` in `src/people/field.js`), the player in the middle of the third. A sign stands at every full kilometre, and every 2.5 km, where strength comes back, a table with water, where three volunteers hold out cups. `world/marathon.json` has them as `arches` [x, z, heading, metres to the left leg, to the right leg], and `signs` and `tables` [x, z, heading, metres to the right of the line], each at a point of the line. `src/street/racePlaces.js` moves each one off houses, lamps and parapets once those are there, to the other side or up to 26 m along if it has to, and `raceStands.js` draws the nearest two arches, two signs and one table. What the tables say is `water` of `MARATHON` in the city's `facts.js`.

Nobody walks about, has a dog or sits at a café table while the mode is on. People stand along the course and cheer instead: behind the barriers, and on the pavements in between, packed where a stage starts or ends. `src/people/fans.js` says who stands where, 24 m of the course at a time, `cheer.js` has the poses (clapping, both arms up, a fist, hands at the mouth), and `spectators.js` draws them, at most 120 on a phone and 260 on a computer. They face the runners who come, turn to the player. One hears each clap from the hands that make it, and pieces of a real crowd from where others stand (`src/sound/cheering.js`).

`src/player/marathon.js` has the rules, `src/ui/marathon.js` the race, `src/ui/racePanel.js` its page and what stands on the screen. `src/people/field.js` says where the others run, `runners.js` draws them, and `kit.js` paints the running clothes onto two bodies of the crowd: the colors are in `KITS`. The places the course passes are in `cities/<city>/marathon.json`, and the city says `MARATHON` in its `facts.js`. `CITY=<city> python tools/world/build_marathon.py OVERTURE_DIR` joins them along the streets into `world/marathon.json`. Run it, and then `node tools/checks/marathon_check.mjs`, again after streets change. The check lets the autopilot run the whole course and lists where it gets stuck. Where the map has something in the way, `shut` in the city's file names a street no way passes, and `open` a place where a bridge ends in a wall across the street, which the tool then opens in the map's squares. Rome's and Barcelona's courses are put together from the street lists published for the races of 2026, not from a surveyed line.

### The last van

The city is eerily empty: no people, no dogs, no traffic, nothing parked, no buses, trams or metro. Only the pigeons stay, and one orange van, honking at random. Find it by ear and run into it, by any means of travel; a bus seat does not count. It starts 500 to 1200 m away, drives at 23 km/h, speeds up to 32 when the rider is within 45 m and slows for bends; a bicycle makes up to 45. A button at the top says how far off and in which direction it last honked, and the maps point there, not to the van itself. Within 60 m the pointer goes, as the van can be seen. While it is out the map takes nobody anywhere. The time of the hunt is kept, and the best one stays in the browser. `?van` opens the game in this mode.

The van goes along the courier's routes (`world/courier.json`), so it is on streets all over town, also where no square is loaded, and a city without the courier mode has no van. `src/player/lastVan.js` has how it drives, `src/ui/vanHunt.js` the hunt.

### Zombies

Choose **Zombies** under **Modes**, or load `?zombies`. Moving cars, scooters, buses and trams leave the scene while parked vehicles, shelters and rails remain. Walkers pursue the rider and bounce away on contact. Choose another mode to restore traffic and regular pedestrian paths.
