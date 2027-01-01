/* A city with nothing drawn by hand yet: every name the game asks of a city's scenery.js, and nothing behind it. A new city starts with
     export * from '../../src/landmarks/plainScenery.js';
   in its scenery.js and writes its own over it, one after the other. cities/barcelona/scenery.js shows what each can be. Drawings that stand somewhere say where in a PIECE, and
   assemble (pieces.js) makes most of these names from them. */
/** Houses by their number on the map, and those in LANDMARKS' place that have a drawing among the SPOTS. */
export const LANDMARKS = {}, SPARE = new Set(), covered = () => false;
/** Monuments at a spot, and the one that is seen from everywhere. */
export const SPOTS = [], TEMPLE = null;
/** What moves by itself, by the second. */
export const moving = () => {};
/** Steps outdoors: how high at a place, what must not stand there, and what stops a wheel. */
export const steps = () => -Infinity, taken = () => false, WALLS = [];
/** Promenades on two levels by the sea. */
export const plan = { slabs: {}, tables: [] }, setSeafront = () => {}, seafront = () => -Infinity, onWall = () => false, reef = () => false;
export const seaside = () => false, buildSeafront = () => {};
/** The walls of a river that has a bed of its own (tools/passes/river.py). */
export const buildRiver = () => {}, buildHarbor = () => {};
/** What the pavements are laid with, and what the squares call `pavers`: each a function that paints a canvas. Without them the pavements are plain
    stone slabs, as `slabPaving` in src/buildings/textures.js. */
export const PAVING = null, PAVERS = null;
/** Far houses that are drawn otherwise, and what stands out over the roofs. */
export const gone = () => false, skyline = () => {};
/** A park with lamps of its own. */
export const inPark = () => false, spots = () => null;
export function* park() {}
/** Small structures of single places. `small(t, u)` draws part `u` of the houses on tile `t`, or gives false if it is none of them. */
export const small = () => false;
/** Falling water of single places: `falls(t, tools)` adds its drops to `tools.rows`. See playFountains in src/nature/water.js. */
export const falls = () => {};
/** Street furniture in the city's own shape, each a function that gives a geometry: `fountain`, `lamp` and `lampGlow` (what shines on it), `lampFar` (a simple `lamp` for farther off),
    `bench` (the metal one), `shelter`, `signal` and `walk` (the lenses stay where they are), `basket`, `bin(color, kind)`, `topBin(color, kind)` (containers of another make, where
    TOP_BINS in the city's facts.js puts them), `binFar(shape)` and the colors `waste` that it is dyed in (src/street/bins.js), `bollards` (a list, in the order of src/street/streetPosts.js). And `men`, the
    colors and heights of the red and the green man. What is left out looks as in src/nature/nature.js. */
export const PROPS = {};
/** What buses wear on their sides, by their paint in BUSES (facts.js): `width` in metres, `draw(ctx)` on 512 by 128 dots, and `coat`, shader code that paints the side
    first. A paint left out stays bare. busBadge.js has the common oval. */
export const BUS_BADGES = {};
/** Windows and front doors drawn instead of the photographed ones: windows by the letters of OPEN in src/buildings/facadeSheets.js, a function of the drawing kit
    and which of three; doors by their names there, a function of the sheet. */
export const WINDOWS = {}, DOORS = {};
/** Who swings on lines, if not Aranya: `body`, a name in models/people.json, `geometry(person)` and `material(map)`. */
export const SWINGER = null;
/** The coat of the giant lizard: `back`, `belly`, `crest` and `eye` are colors. Its scales can have dark `spots`; `tiles` makes them
    broken tiles in these colors, set in `grout`. `cells` is how many go into 4 metres and `rough` how dull it is. */
export const LIZARD = { back: '#414745', belly: '#77786e', crest: '#918d7f', eye: '#eda21e', spots: '#555a55' };
/** Street furniture of single tiles. */
export function* street() {}
