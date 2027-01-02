/* Which monuments of the ancient city come from "Roma · AD 180" (github.com/res-publicae/roma, MIT), a model of Rome that is written as code, and how they look here:
     node tools/assets/models/ancient.mjs cities/roma/tools/ancient_models.mjs <res-publicae/roma> cities/roma/public/ancient/models.json
   `id` is its name there, in src/sites.js. `turn` brings its front to the front of ours, in degrees, and `scale` its plan (width, length) to the one in ancient.json.
   `inside` are places within it that one can drive to, in its own metres after the turn, so that what is seen from there stays. `small` is how many dots a triangle must fill
   in some picture from the streets to stay. `move` sets it to one side, in metres, and `widen` spreads what is within the first number from its middle line to the second, and gives that back up to the third:
   the ways into the Colosseum are too narrow there for a chariot. `lift` starts a stuff near the middle line only that high: a plain wall behind the arches shut those ways. `cut` leaves a stuff out (the shut gates of the circus). `box` keeps only what then lies within these metres: [width from, to, length from, to]. */
const along = (x, from, to, n) => Array.from({ length: n }, (_, i) => [x, from + (to - from) * i / (n - 1)]);
export const MODELS = {
  colosseum: { id: 'colosseum', turn: 90, widen: [1.8, 4.2, 16], lift: { stuff: 'shadePlaster', within: 6, to: 8.7 }, small: 40, inside: [[0, 0], [14, 14], [-14, -14], [0, 34], [0, -34], [0, 62], [0, -62]] },
  circus: { id: 'circus', turn: 0, scale: [1, .977], cut: ['wood'], small: 90, inside: [...along(25, -250, 250, 8), ...along(-25, -250, 250, 8)] },
  pantheon: { id: 'pantheon', turn: 180, small: 24, move: [0, -14], box: [-32, 32, -45, 44], inside: [[0, -34], [6, -36], [-6, -36]] },
  marcellus: { id: 'marcellus', turn: 180, move: [0, 4.5], small: 40 },
  saturn: { id: 'saturn', turn: 180, small: 16 },
  castor: { id: 'castor', turn: 180, scale: [.97, 1], small: 16 },
  curia: { id: 'curia', turn: 180, small: 16, scale: [.87, 1] },
  vesta: { id: 'vesta', turn: 180, small: 16 },
  julia: { id: 'julia', turn: 180, small: 24, scale: [.97, .94], inside: [[0, 0], [30, 0], [-30, 0]] },
  venusroma: { id: 'venusroma', turn: 180, small: 24, scale: [.98, .98], inside: [[40, 0], [-40, 0]] },
};

/** How each stuff of that project looks here: a color, and a look of src/antiquity/mesher.js. What is not named is plain marble. */
export const STUFF = {
  ashlar: ['#e6dbc6', 'ashlar'], imperial: ['#eadbc0', 'ashlar'], stone: ['#ded3bd', 'ashlar'], travertine: ['#d9c7a6', 'ashlar'], peperino: ['#a39a8c', 'ashlar'],
  marbleSeats: ['#e2d8c5', 'plain'], seats: ['#d6c8aa', 'plain'], fine: ['#e9dfcc', 'plain'], tread: ['#ddd2bd', 'plain'], floor: ['#cfc0a6', 'plain'], paving: ['#c9bca4', 'plain'],
  brick: ['#ab7c5e', 'brick'], roof: ['#ad6c4e', 'tiles'], bronze: ['#8d7440', 'plain'], cast: ['#7d6a42', 'plain'], gold: ['#d9ae45', 'plain'], lead: ['#8b8c88', 'plain'],
  stucco: ['#e0d2b6', 'plain'], painted: ['#b5654a', 'plain'], dress: ['#cdb58d', 'plain'], fresco: ['#b06a4c', 'plain'], inner: ['#cfc0a4', 'plain'], coffer: ['#8a6a44', 'plain'],
  giallo: ['#dcb673', 'plain'], pavon: ['#d3bfbd', 'plain'], porfido: ['#7a4045', 'plain'], verde: ['#6f8a70', 'plain'], black: ['#4a4744', 'plain'],
  wood: ['#6b4a2e', 'plain'], plank: ['#a07f54', 'plain'], door: ['#8d7440', 'plain'], shutter: ['#6b4a2e', 'plain'], hatch: ['#7d6040', 'plain'],
  void: ['#2a211b', 'plain'], dark: ['#2a211b', 'plain'], shade: ['#9c8c74', 'ashlar'], shadePlaster: ['#a89880', 'plain'],
  awning: ['#e2d3b3', 'plain'], awningRed: ['#a8503a', 'plain'], sand: ['#d8bd8c', 'plain'], greens: ['#5d7039', 'plain'], pool: ['#5f93a0', 'plain'],
};
/** The colors of the columns there, by their number. */
export const SHAFTS = ['#e9e2d3', '#9d9a94', '#b98a7c', '#ddcba2', '#b4bfae', '#c9b693', '#b5a792', '#b9b394', '#f2d3a0', '#f1e2cf'];
