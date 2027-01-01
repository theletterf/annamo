/* What is drawn by hand for Barcelona, by the names the game asks for. A city without any of it starts from src/landmarks/plainScenery.js. */
import { assemble } from '../../src/landmarks/pieces.js';
import { PIECE as santAntoni } from './drawings/santantoni.js';
import { PIECE as monumental } from './drawings/monumental.js';
import { PIECE as icons } from './drawings/icons.js';
import { PIECE as tibidabo } from './drawings/tibidabo.js';
import { PIECE as torreBaro } from './drawings/torrebaro.js';
import { PIECE as stairs } from './drawings/steps.js';
import { PIECE as ridge } from './drawings/ridgePlan.js';
import { PIECE as towers } from './drawings/skyline.js';
import { PIECE as petroli } from './drawings/petroli.js';
import { PIECE as teleferic } from './drawings/teleferic.js';
import { PIECE as gorgStreet } from './drawings/gorgSouthStreet.js';
import { PIECE as coastRail } from './drawings/coastRail.js';
import { PIECE as sand } from './drawings/sand.js';
import { PIECE as mercadillo } from './drawings/mercadillo.js';
import { PIECE as sepulveda } from './drawings/sepulvedaStreet.js';
import { PIECE as collserola } from './drawings/collserola.js';
import { PIECE as models } from './drawings/placed.js';
import { PIECE as vic } from './drawings/vic.js';
import { PIECE as sangenis } from './drawings/sangenis.js';
import { PIECE as catalana } from './drawings/catalanaPlan.js';
import { PIECE as paralel } from './drawings/paralel.js';
import { PIECE as maristany } from './drawings/maristany.js';
import { buildBasilica } from './drawings/sagrada.js';
import { cascade } from './drawings/cascadaWater.js';
import { marketCover } from './drawings/marketCover.js';
import { streetPavilion } from './drawings/streetPavilion.js';
import { SAGRADA } from './facts.js';

/** What is drawn, in the order it is drawn. Each drawing says where it goes: a new one is one more line here. */
const drawn = assemble([santAntoni, monumental, icons, tibidabo, torreBaro, stairs, ridge, towers, petroli, teleferic, gorgStreet, coastRail, sand, mercadillo, sepulveda, collserola, models, vic, catalana, sangenis, paralel, maristany]);
/** Houses drawn by hand: the map's own outline stays solid, the drawing takes its place. */
export const SPOTS = drawn.SPOTS;
/** Street furniture of single tiles, what can be made out from all over town, the cabins over the harbor and the trains by the sea, and the steps. */
export const { street, skyline, moving, steps, taken, WALLS } = drawn;

export { LANDMARKS, SPARE } from './landmarks.js';
export { covered } from './drawings/ridgePlan.js';
export { plan, setSeafront, seafront, onWall, reef } from './drawings/seafrontPlan.js';
export { buildSeafront, seaside } from './drawings/seafront.js';
export { buildHarbor, buildRiver } from './drawings/river.js';
export { gone } from './drawings/skylinePlan.js';
export { glories as park, inPark, spots } from './drawings/gloriesPark.js';

export const TEMPLE = { build: buildBasilica, at: SAGRADA };
/** The canopies of Sant Antoni market, and the pavilion where Sepúlveda meets Comte d'Urgell. */
export const small = (t, u) => marketCover(t, u) || streetPavilion(t, u);
/** The water of the Cascada. */
export const falls = cascade;
/** Street furniture in shapes other than the shared ones. */
export const PROPS = {};
export { BUS_BADGES } from './drawings/busBadges.js';
/** The pavements of the streets, and the small pavers of the park at Glòries. */
export { panot as PAVING, pavers as PAVERS } from './drawings/paving.js';
/** Windows and front doors are the photographed ones. */
export const WINDOWS = {}, DOORS = {};
/** Aranya as in src/player/swinger.js. */
export const SWINGER = null;
/** The Llangardaixot wears broken tiles, after the lizard on the steps of Park Güell. */
export const LIZARD = { back: '#ffffff', belly: '#f1e6c8', crest: '#e2852b', eye: '#f2c230', tiles: ['#1c7fae', '#2ba39c', '#2ba39c', '#3f9a55', '#1f5f9a', '#e58d2c', '#f0c743', '#f1ead6'], grout: '#d9d2c0', cells: 26, rough: .32 };
