# ADR 1: Folders by feature, cities as data, then TypeScript

- **Status:** accepted on 28 December 2026
- **Decided by:** theletterf and Andrea (@akira28)

## Context

`src/` holds 222 JavaScript files side by side. Only `landmarks/` and `subway/` have folders of their own. Names help, but nothing shows which files belong together, or which ones the rest of the game may rely on.

No file says what its functions take and give back. A renamed method or a wrong argument shows up only when a test or a ride happens to pass by it. That matters most when large files are split, as several were this week.

The two cities differ in where their own parts are:

| | Barcelona | Rome |
| --- | --- | --- |
| Its own drawings | 55 files in `src/`, about 2,900 lines | In `cities/roma/`, about 1,100 lines in ten files |
| Functions in `facts.js` that are not drawings | 7 | 8 |

Barcelona was there first, so its drawings grew up in the shared code. One of its files in `src/`, `landmarks/steps.js`, even reads Barcelona's `facts.js` directly.

Features are switched off in several ways: an empty list (`RADIO`), `null` (`COURIER`, `NOON`, `FALLS`), a missing name (`PORT`, `FOREST`, `INDUSTRY`), or a stand-in. Rome has no sea, so its data put the coast a thousand kilometres away.

## Decision

1. Sort the files of `src/` into folders, one for each part of the game. Nothing else changes in that step.
2. Make cities data only, with a city's own drawings counted as its data. How the game works is in `src/`, and what a city has no data for is off.
3. From then on, keep rules apart from drawing, and let dependencies go one way.
4. Bring in TypeScript one file at a time, starting with a small trial. We decide after the trial whether to go on.

Players notice none of this. Each step is useful without the next, so we can stop after any of them.

### 1. Folders by feature

| Folder in `src/` | Holds | Examples |
| --- | --- | --- |
| `player` | Scooter, walking, gliding, swinging, courier, tours | `travel.js`, `glide.js`, `courier.js` |
| `traffic` | Cars, bikes and how they drive | `life.js`, `fleet.js`, `courtesy.js` |
| `transit` | Buses and trams, stops, timetable, rides | `buses.js`, `tram.js`, `ride.js` |
| `subway` | The metro, as today | `train.js` |
| `museum` | Rooms of a museum and the paintings in them | `plan.js`, `pictures.js` |
| `people` | Walkers, dogs, pigeons | `crowd.js`, `streetLife.js`, `dogs.js` |
| `buildings` | Houses, shops, rooms | `city.js`, `house.js`, `shops.js` |
| `landmarks` | The drawing tools all cities share | `kit.js`, `shapes.js`, `models.js` |
| `street` | Tiles, ground, kerbs, signs, street furniture | `tiles.js`, `ground.js`, `signs.js` |
| `nature` | Trees, grass, water, beaches | `forest.js`, `greenery.js`, `water.js` |
| `sky` | Weather, sky, seasons | `weather.js`, `sky.js` |
| `ui` | Menu, maps, radio panel | `menu.js`, `bigMap.js` |
| `sound` | Everything one hears | `sound.js`, `samples.js` |
| `render` | Graphics card, post-processing, what is hidden | `post.js`, `gpu.js`, `warm.js` |
| `shared` | Small helpers used everywhere | `numbers.js`, `ring.js`, `land.js` |

`main.js` and `tex/` stay where they are. Drawings of single places, such as `sagrada.js` and most of `landmarks/`, go to their city instead (see part 2). JSON files go with the code that reads them. Which folder a file goes to is easy to change before the move and tedious afterwards.

#### How to do it

- Merge pull request 12 first, and any other branch that is nearly ready.
- Agree on a quiet moment. Run the script on the `main` of that day.
- One pull request with moves and paths only, so that Git still follows each file's history.
- Any branch still open runs the same script before merging `main`. The script comes with the pull request and is deleted once no branch needs it.

### 2. Cities are data

**A city folder holds what the city is: facts, words, pictures, sounds and the drawings of its own places. How the game works is in `src/`. If a city has the data for a feature, the feature is on. If not, it is off.**

The radio already works this way. `cities/<city>/radio.js` lists stations, `src/radio.js` plays them, and a city with an empty list has no radio in its menu. Nothing in `src/` asks which city it is running, and that stays so.

#### Drawings are data too

A drawing of the Colosseum is written as code, but it says what Rome looks like, not how the game works. So it belongs to Rome, like a photograph or a 3D model would. Two questions tell a drawing from a feature:

1. **Would another city want it, with other data?** Then it is a feature, or a tool for drawing, and goes to `src/`.
2. **Does it only say how something of this city looks, and where it stands?** Then it is the city's.

A drawing gives shapes and colors, and may say where one can stand or bump into it. It may move by itself, as the cable car does. It does not read the controls, change the page, play sounds, save anything or decide what happens in the game.

| Thing | In `src/` | In the city's folder |
| --- | --- | --- |
| Radio | Playing, tuning, the menu | Stations |
| Metro trains | The train, its doors and rides | The coat of each line |
| Landmarks | The drawing tools, and when a landmark is shown | The drawings and their places |
| Monuments from open 3D models | The loader | The models and their places |
| Drinking fountains, lamps, shutters, front doors | The usual ones, and where the street needs one | Its own shapes, where they differ |
| Who swings on lines | Swinging | The body and its name |

Sometimes a drawing holds something others could use: a dome, an arch, an obelisk. The second city that needs it moves that shape to the drawing tools in `src/landmarks/`. Nothing has to be made general in advance.

#### What changes

**Barcelona's drawings move to `cities/barcelona/drawings/`.** These are `sagrada.js`, `santantoni.js`, `monumental.js`, `icons.js` and 51 of the 58 files in `src/landmarks/`. Seven stay as shared tools: `kit.js`, `shapes.js`, `once.js`, `models.js`, `common.js`, `hallWalls.js` and `index.js`.

The city's `scenery.js` already lists its drawings, so the build needs nothing new, and each city still downloads only its own.

A few shared files also know single places in Barcelona. `market.js` and `pavilion.js` hold the numbers of certain houses there, and `city.js` calls them for every city. They need a small hook in `scenery.js` before they can move, so they come later.

**One way to switch a feature on.** A feature reads its own part of the city's data. If that part is missing, the feature adds nothing: no menu entry, no button, no download. Stand-ins such as Rome's faraway coast go. Only a few things are required, such as the name, the start and the words on signs. The test that now asks every city for every name then checks two lists, required and optional.

**The other functions in `facts.js` become values.** They decide things, so they are not drawings:

| Today | As data |
| --- | --- |
| `METRO.trains(line)` picks a train's coat | A table from line to coat. The coats are data already |
| `BUSES.long(operator, line)`, `BUSES.color(operator)` | Lists of lines and colors by operator |
| `quarter(name)` picks the look of a quarter | A list of names and looks, first match wins |
| `at(lon, lat)` turns coordinates into metres | Longitude and latitude in the data, turned by one shared function that reads `frame.json` |

#### What a city folder looks like then

    cities/<city>/
      facts.js                     name, words, start, colors
      radio.js, metro.js, ...      one file for each feature the city has
      scenery.js                   which drawings stand where
      drawings/                    the drawings themselves
      site.js, credits.html, frame.json
      tex/, public/

Two checks keep it so. One, a test, walks through what `facts.js` and the feature files export and fails if it finds a function; Rome's windows and front doors, which are drawings, move from there to `scenery.js`. The other checks that drawings import only the drawing tools and helpers meant for them. The files stay `.js` rather than JSON, so that they can keep their comments. With TypeScript, one type describes what a city can have, and the editor shows it to whoever starts a new one.

The tools in `cities/roma/tools/` never reach the player and can wait. In time the same split fits them: the program in `tools/`, and the names of lines, operators and files in the city's data. `survey.py` reads the format of one regional map, so it would be named after that format.

### 3. Two habits

These need no big change. They apply to new code, and to old code when someone works on it anyway.

**Rules apart from drawing.** The rules decide what happens: where a bus is, when it stops, where a tree may grow. The drawing shows it. Rules need no graphics, so they can be tested directly. `forestRules.js` with `forest.js`, `rideLogic.js` with `ride.js`, and `swing.js` with `swinger.js` already work this way.

**Dependencies go one way.**

    main.js  ->  features  ->  render  ->  shared

A layer may use any layer to its right and never one to its left. The features are all the folders except `render` and `shared`. One feature may use another, preferably through one or two files meant for it rather than by reaching for whatever is inside.

### 4. TypeScript, one file at a time

TypeScript and JavaScript files work side by side. Vite and Node 26 both run TypeScript by removing the types. Neither checks them, so a check in CI has to come with the first file. Without it the types protect nothing.

#### The trial

1. Add `typescript`, `@types/three` and `@types/node` as development dependencies, a `tsconfig.json`, and a CI step that runs `tsc`. Only `.ts` files are checked, in strict mode. JavaScript files stay as they are and raise no errors.
2. Convert two or three small files of rules from `shared`, such as `numbers.js` and `ring.js`.
3. Work with them for a while, then decide together.

If we go on, new files are written in TypeScript, and old ones are converted when someone works on them anyway: `shared` first, then the rules of each feature, then the drawing. Big files such as `main.js` and `life.js` come last. There is no deadline and no need to reach every file.

If we stop, the few converted files go back to JavaScript by removing their types.

## Consequences

**For players** nothing changes.

**For open branches.** A branch opened before the move gets conflicts in its import lines. In a trial, pull request [12](https://github.com/theletterf/annamo/pull/12) merged cleanly without the move and conflicted with it.

**For the tools.** Eleven scripts in `tools/` have paths into `src/` written out, such as `src/panes.json`, and four have paths to Barcelona's drawings: `glories.py`, `playgrounds.py`, `small_structures.py` and `twins.py`. **CI does not notice when these break**, so they have to be corrected and checked by hand. Comments and documents that name files need the same care.

**For imports.** With the new folders, 14 of about 930 imports go the wrong way, such as `render/post.js` using `sky/weather.js`. They are few enough to clear up. Another 150 or so go from one feature to another, which is mostly natural in a game where cars mind people and trams. A check in CI started by only reporting imports that go the wrong way. Those 14 are gone now, and Dependency Cruiser fails the checks on new ones.

**For TypeScript.**

- `numbers.js` was converted on a copy with the new folders. It builds, the tests pass, and strict checking takes about a second or less.
- Renaming a file changes every import that names it: 29 files for `numbers.js`, one of the most used.
- Only types that can simply be removed will work, because Node does no more than that. So no `enum` and no parameter properties. The option `erasableSyntaxOnly` enforces it.
- A `.ts` file that uses untyped JavaScript is only partly checked. The benefit grows as the files underneath are converted.
- `tests/city.test.mjs` looks only at `.js` files when it reads the sources. It has to include `.ts`, or converted files escape its checks. Whether the quality report on pull requests counts `.ts` files still has to be checked.

Checking everything at once is not worth it. In strict mode, TypeScript finds about 17,900 problems in today's JavaScript, and about 1,560 in its loosest mode. About 15 of the most suspicious of the latter were looked at, and none was a real bug.

Types also say nothing about shaders or about how the game looks. Those still need the launch check and a pair of eyes.

### What was tried

Both moves were tried on copies, with scripts that move the files and correct the imports:

- **Folders in `src/`.** 224 files moved, and imports changed in about 300. Both cities build, and all unit tests pass once the paths written out in five test files are corrected. The `ride` part of the launch check passes in Barcelona. It was not run for Rome.
- **Barcelona's drawings.** 55 files moved. Both cities build, and all 551 unit tests pass without further changes. The browser checks were not run.

## Alternatives considered

- **Domain-driven design in full**, with layers, entities and repositories. It suits business software with stored data and many rules. Here it would mostly add steps to follow. Two of its ideas are kept: folders named after the things of the game, and rules on their own.
- **Entity component system**, where everything is plain data worked on by separate systems. It suits thousands of similar moving things, but would mean rewriting most of the game. It could be worth a look for traffic and people alone, if measurements ever show that they slow the game down.
- **Keeping all drawings in `src/`**, with cities only naming the ones they have. It would leave no code at all in the city folders. But `src/` would fill up with buildings that a single city uses, and the build would need a new step to keep one city from downloading another's.
- **Converting everything to TypeScript at once.** It would touch nearly every file, conflict with all open work, and bring most of its benefit late.
- **Leaving things as they are.** It costs nothing today, but `src/` keeps growing and the move only gets bigger.

## Order

Steps 1 to 4 are done.

| Step | Pull request | Waits for |
| --- | --- | --- |
| 1 | Move the files: Barcelona's drawings to its folder, the rest of `src/` into folders | Pull request 12, and a quiet moment |
| 2 | One way to switch features on, and `facts.js` without functions | Step 1 |
| 3 | The last places of Barcelona in shared files, then the test for drawings | Step 1 |
| 4 | Report imports that go the wrong way | Step 1 |
| 5 | TypeScript trial: the check and two or three files | Step 1 |
| 6 | Decide whether to go on with TypeScript | Some weeks with step 5 |

## Still open

- **Whether to go on with TypeScript.** This is decided after the trial, and with it whether new files are written in TypeScript.
