/* Barcelona in numbers and words: all the game has to know about the city that is no drawing (those are in scenery.js) and no
   survey (public/world). Nothing here touches the page, so tests and the build can read it too. Metres count from Sepúlveda with
   Villarroel, x east, z south. Another city has a file like this one: see "More than one city" in the README.
   Only values stand here, no functions. What a city lacks it leaves out, and the game then does without: no `null`, no empty list. */
/** What the metro's platforms are made of, by line and name. License: public/third-party-license.txt. Those in PLATFORMS below are drawn after photographs instead. */
export { default as SURVEY } from './platforms.json' with { type: 'json' };
import frame from './frame.json' with { type: 'json' };
import { metres } from '../../src/shared/frame.js';
export { STATIONS as RADIO } from './radio.js';
export { RHYTHMS } from './rhythms.js';
export { BRICK_MARKETS, CHURCHES } from './halls.js';

export const CITY = 'Barcelona', GAME = 'SimBarna';
/** What the browser keeps for the player is filed under this. A change would lose everybody's settings and finds. */
export const STORE = 'bcn.';

/** The woods, made by tools/world/forest.py and planted by src/nature/forest.js. A city without this file has none. */
export const FOREST = './world/forest.json';
/** The port's stacks, cranes, ships and tanks (cities/barcelona/tools/port.py), drawn by src/street/port.js, and the houses that are factories (tools/world/industry.py),
    drawn by src/buildings/factories.js. A city without these files has neither. */
export const PORT = './world/port.json', PORT_DETAIL = './world/portdetail.json', INDUSTRY = './world/industry.json';
export const AIRPORT = './world/airport.json';
/** The boats under way off the port (src/street/portShips.js): the points of their fairway, and the boats. */
export const FAIRWAY = {
  way: [[1050, 2450], [960, 3000], [800, 3700], [500, 4300], [300, 5500], [90, 6800], [-150, 7900]],
  boats: [[30, 11, 4, 4.2, .12, 45], [22, 7, 4, 6.5, .66, -40], [150, 24, 2, 5, .42, 15]],
};
/** Degrees north, for the sun and the moon. */
export const PINE_SIZE = 1;
export const LATITUDE = 41.4;
/** The clock of the timetables. Public holidays, month-day, run the Sunday service. */
export const CLOCK = { timeZone: 'Europe/Madrid', holidays: '1-1 1-6 5-1 6-24 8-15 9-11 9-24 10-12 11-1 12-6 12-8 12-25 12-26'.split(' ') };
/** What is written in the streets and said in the game. */
export const WORDS = {
  towards: 'Direcció', next: 'Pròxima estació', nextStop: 'Pròxima parada', last: 'Final de línia', exit: 'Sortida', bikes: 'Bicing', edge: 'Nothing past it is built yet',
  stopCode: 'CODI PARADA', stopFoot: 'Bus Barcelona', buses: 'TMB', police: ['GUÀRDIA URBANA', 'BARCELONA'], ambulance: ['AMBULÀNCIA', 'SEM   112'],
  dust: 'Calima', swinger: 'Aranya', lizard: 'Llangardaixot', tram: 'TRAM',
  press: 'PREMSA', flowers: 'FLORS',
  posters: ['FESTA', 'CIRC', 'ES LLOGA', 'BALL', 'VEÏNS', 'CONCERT', 'MERCAT', 'TEATRE'],
  short: [['Carrer', 'C.'], ['Avinguda', 'Av.'], ['Passeig', 'Pg.'], ['Plaça', 'Pl.']],
};
/** Where a ride begins: the middle of Plaça de Catalunya, looking at El Corte Inglés. */
export const START = { x: 735, z: -551, yaw: 1.57 };
/** Towns too far off to be part of the city's map, each with a world of its own in public/towns/ (src/shared/place.js). */
export const TOWNS = { vic: { name: 'Vic', houses: [2616818], start: { x: 7756, z: -60946, yaw: -1.57 } } };
/** The speed test: a minute straight ahead. */
export const BENCH = { x: -205.1, z: -17.4, yaw: -.785, speed: 9, seconds: 60, street: 'Comte d’Urgell' };
/** The middle of the Sagrada Família. */
export const SAGRADA = [1122.23, -2395.75];
/** Walkers go round this place and up and down the avenue before it. */
export const PROMENADE = SAGRADA;
/** Where the photographed shopfronts of src/buildings/parts.json count from. */
export const SHOPFRONTS = SAGRADA;
export const BELLS = [[-281, -196], SAGRADA];
/** Recordings made here for kinds of street, playgrounds, fountains and pitches, in public/sfx/: see docs/sounds.md. */
export const PLACE_SOUNDS = true;
/** What stands tallest gets hit by lightning: the mast and the church on the ridge, the Sagrada Família, the tower at Glòries.
    x, z, metres over the ground there, or `top`: over the sea. */
export const SPIRES = [{ x: -3898, z: -3916, h: 288 }, { x: -3514.5, z: -4457, h: 70 }, { x: SAGRADA[0], z: SAGRADA[1], h: 172 }, { x: 2385.5, z: -2386, h: 144 }];
/** Landmarks that are no houses, for the opening flight to go round: x, z, radius, height. */
export const PEAKS = [[...SAGRADA, 62, 176], [2385.5, -2386, 22, 146], [1402, 696, 9, 60]];
/** The sea. `line`: the coast from Montjuïc and the port to the Fòrum; `shore`: metres that world/shore.png covers; `east`: from where on east an
    empty square on the map is sea. A city without this has no sea, beach or surf. */
export const COAST = {
  line: [
    [-1000, 3200], [900, 2200], [1450, 950], [2250, 1150],
    [2700, 320], [3220, -560], [3920, -1620], [4520, -2520],
    [5220, -3260], [5800, -3900],
  ],
  shore: [0, -5600, 7168, 4640], east: 2600,
};

// Major Barcelona parks & green hillside zones: [x, z, radius].
export const PARKS = [
  [2091, -695, 340],   // Parc de la Ciutadella
  [50, 1850, 780],     // Montjuïc
  [-690, -3608, 420],  // Park Güell
  [62, -4130, 520],    // Bunkers del Carmel / Guinardó
  [2173, -5274, 240],  // Parc de la Pegaso
  [4550, -2850, 260],  // Diagonal Mar park
  [-3900, -1600, 650], // Pedralbes / Collserola foothills
];

const at = metres(frame);
/** What visitors take pictures of: x, z, how far it reaches, how far off people stand. */
export const SIGHTS = [
  ['Sagrada Família', 1122, -2396, 62, 34], ['Casa Batlló', ...at(2.1649, 41.3917), 16, 14], ['La Pedrera', ...at(2.16185, 41.39535), 26, 16], ['Cathedral', 1262, -245, 38, 26],
  ['Arc de Triomf', ...at(2.18063, 41.39105), 14, 24], ['Columbus Monument', ...at(2.17774, 41.37580), 9, 22], ['Palau de la Música', ...at(2.1752, 41.3876), 30, 9], ['Casa de les Punxes', ...at(2.16350, 41.39800), 30, 15],
  ['Santa Maria del Mar', ...at(2.1820, 41.3839), 32, 12], ['MACBA', ...at(2.1668, 41.3832), 36, 18], ['Casa Vicens', ...at(2.1507, 41.4035), 14, 8], ['Palau Nacional', ...at(2.1532, 41.3685), 85, 45],
  ['Magic Fountain', ...at(2.1517, 41.3712), 26, 10], ['Torre Glòries', ...at(2.1894, 41.4034), 24, 36], ['Camp Nou', ...at(2.1228, 41.3809), 125, 30], ['Las Arenas', ...at(2.1493, 41.3762), 58, 18], ['Hospital de Sant Pau', ...at(2.1744, 41.4116), 60, 40],
];
/** Living statues of the lower Rambla, on a box, each in a pose of its own that never moves: x, z, the way they look, the pose (`talk`, `umbrella` or `photo`) and the
    moment of it at which they froze. Spots by eye. */
export const STATUES = [[1257, 479, 2.7, 'talk', .17], [1268, 498, -.4, 'umbrella', .3], [1279, 519, 2.4, 'photo', .1], [1290, 541, -.6, 'talk', .31]];

/** What a quarter was mostly built as, by height: up to 3 floors, up to 8, above. The first row with a word of the quarter's name counts, the last one for all the rest. */
/* Badalona: ten ways of building, told apart by year and height. Which houses a town like this has at what time follows the styles of Volta
   (github.com/jcllobet/volta, MIT, (c) 2026 jcllobet); widths of bays, shares and colors are ours, by eye. Rows as in src/buildings/quarters.js. */
const LIME = ['#e2d6bc', '#d9c49a', '#cfa684', '#d8b79a', '#c9b48c', '#dcd3c2', '#c48f74', '#b9b7a2'], PLASTER = ['#d9cfb6', '#cfc5ae', '#c9c5b9', '#d2bd94', '#c4a78c', '#ddd4c4'], CLAY = ['#9c5a3e', '#a3664a', '#8d5139', '#b07a58', '#98604a'],
  MOSAIC = ['#b9b2a0', '#a9b0a4', '#c2b08e', '#a5abaa'], CLEAN = ['#e6e4dd', '#d8d3c6', '#c9c6bd', '#8d9192', '#b7a892'];
export const LOOKS = {
  fisher: [[5, 'dpi', 2.35, 'ffb', 0, LIME], [3, 'wpi', 2.3, 'f', 0, LIME], [2, 'wpn', 2.2, 'f', 0, LIME], [1, 'dpc', 2.5, 'b', 0, LIME]], // two floors in a row: a door, a barred window, one balcony
  worker: [[5, 'dpi', 2.5, 'fb', 0, LIME], [2, 'dpc', 2.55, 'fb', 0, LIME], [2, 'dpm', 2.6, 'f', 0, LIME], [1, 'dsi', 2.7, 'b', 0, LIME]], // houses of rented flats by the mills
  ornate: [[4, 'dpi', 2.8, 'bgb', .16, LIME], [3, 'dsi', 2.9, 'bg', .2, PLASTER], [2, 'api', 2.9, 'gb', .08, LIME], [1, 'dpc', 2.8, 'b', .1, PLASTER]],
  thrift: [[4, 'wpn', 2.6, 'f', 0, PLASTER], [3, 'wpi', 2.7, 'f', 0, PLASTER], [2, 'wbn', 2.7, 'f', 0, CLAY], [2, 'wps', 2.9, 'f', 0, PLASTER]], // the forties and fifties: small windows, nothing on the wall
  selfmade: [[3, 'wpn', 2.7, 'f', 0, PLASTER], [3, 'wbn', 2.7, 'f', 0, CLAY], [2, 'wpr', 2.9, 'f', 0, PLASTER], [2, 'wbs', 2.9, 'f', 0, CLAY]], // low houses of the sixties and after
  brick60: [[5, 'WbS', 3.3, 'f', 0, CLAY], [3, 'wbs', 3, 'f', 0, CLAY], [3, 'Wbr', 3.3, 'f', 0, CLAY], [2, 'wbr', 2.9, 'f', 0, CLAY]], // face brick, a terrace to every flat
  render60: [[4, 'WpS', 3.3, 'f', 0, PLASTER], [3, 'wpr', 3, 'f', 0, PLASTER], [3, 'WtS', 3.3, 'f', 0, MOSAIC], [2, 'wps', 3, 'f', 0, PLASTER]], // plaster, or small mosaic
  estate: [[4, 'Wbs', 3.2, 'f', 0, CLAY], [3, 'WpS', 3.2, 'f', 0, PLASTER], [2, 'wtn', 2.9, 'f', 0, MOSAIC], [2, 'Wtr', 3.2, 'f', 0, MOSAIC]], // tall and alike from floor to floor
  garden80: [[4, 'WbS', 3.7, 'f', 0, CLAY], [2, 'WpS', 3.7, 'f', 0, CLEAN], [2, 'Wbr', 3.6, 'f', 0, CLAY]],
  crisp: [[4, 'Wpr', 3.4, 'f', 0, CLEAN], [3, 'Wtr', 3.4, 'f', 0, CLEAN], [2, 'wtn', 3, 'f', 0, CLEAN], [2, 'WpS', 3.6, 'f', 0, CLEAN]],
};
/** For houses of up to three floors, up to eight and more, by the seven periods of src/buildings/quarters.js. */
const BADALONA = [['fisher', 'worker', 'worker'], ['fisher', 'ornate', 'ornate'], ['fisher', 'ornate', 'ornate'], ['fisher', 'thrift', 'thrift'], ['selfmade', 'brick60', 'estate'], ['selfmade', 'garden80', 'garden80'], ['crisp', 'crisp', 'crisp']];
/* The mill quarters south of the centre got plaster where the centre got brick. */
const GORG = BADALONA.with(4, ['selfmade', 'render60', 'estate']);
/* names, looks by height, looks by period and height, and how far east for a name that Barcelona has too. */
export const QUARTERS = [
  [['Centre', 'Casagemes', 'Dalt de la Vila', 'Coll i Pujol', 'Raval', 'Canyadó', 'Manresà'], ['village', 'mid', 'mid'], BADALONA, 6000],
  [['Progrés', 'Gorg', 'la Mora', 'Can Claris', 'el Remei'], ['low', 'mid', 'mid'], GORG, 5600],
  [['Llefià', 'Lloreda', 'Sant Roc', 'Can Cabanyes', 'la Salut', 'Sistrells', 'Puigfred', 'Artigues', 'la Pau', 'Congrés', 'Bufalà', 'Morera', 'Pomar', 'Montigalà', 'Bonavista', 'Guixeres', 'Canyet', 'Mas Ram'], ['low', 'mid', 'mid'], BADALONA, 4400],
  [['Barceloneta'], ['beach', 'beach', 'mid']],
  [['Gràcia'], ['village', 'old', 'mid']],
  [['Diagonal Mar', 'Vila Olímpica', 'Parc i la Llacuna', 'Provençals', 'Prat Vermell'], ['shed', 'now', 'now']],
  [['Poblenou'], ['mills', 'mixed', 'now']],
  [['Eixample', 'Sagrada', 'Sant Antoni', 'Fort Pienc'], ['low', 'grid', 'up']],
  [['Gòtic', 'Raval', 'Ribera', 'Poble-sec', 'Hostafrancs', 'Camp d'], ['old', 'old', 'mid']],
  [['Pedralbes', 'Tres Torres', 'Bonanova', 'Galvany', 'Putxet', 'les Corts', 'Maternitat', 'Sarrià'], ['low', 'up', 'up']],
  [['Sants', 'Clot', 'Sant Andreu', 'Horta', 'Bordeta', 'Navas', 'Baix Guinardó'], ['low', 'mixed', 'mid']],
  [[''], ['low', 'mid', 'mid']],
];

/** How high a floor is. */
export const STOREY = 3.2;
/** The share of houses with a painted band round the windows, sgraffito in the plaster, and blinds over the balconies: src/buildings/fronts.js. */
export const DRESS = { surround: .38, sgraffito: .2, persiana: .4 };
/** Languages heard in the street, with how many recordings there are of each in public/audio. */
export const VOICES = [['ca', 40], ['es', 16], ['en', 4], ['bcn', 18, 'warn']];
/** What passers-by say about the weather and about what is around: how many recordings each occasion has (src/sound/remarks.js). */
export const REMARKS = { drizzle: 4, downpour: 5, shelter: 5, thunder: 3, gust: 3, after: 4, heat: 4, calima: 6, snow: 6, sagrada: 3, batllo: 3, window: 3, lizard: 3 };
/** Which of those are about one of the SIGHTS. */
export const SIGHT_REMARKS = { 'Sagrada Família': 'sagrada', 'Casa Batlló': 'batllo' };
/** WATER would be the color of a river's water (src/nature/water.js). */
/** The colors of the metro's lines. */
export const LINES = {L1:'#cf1026',L2:'#93258d',L3:'#187c36',L4:'#e8ab00',L5:'#0268b2',
  L6:'#797fb1',L7:'#ad5889',L8:'#d94689',L9N:'#e37d00',L9S:'#e37d00',
  L10N:'#2095c3',L10S:'#2095c3',L11:'#88b438',L12:'#9399cb'};
/** The metro: whether its square sign stands on a corner, that sign's red, whether public/metro has a voice, what tells two exits
    of one hall apart (`sides`: names, each with a way x, z; the nearest to where an exit lies counts, the first of two as near), the coats of its
    trains by line (`*`: all others), and what is written on trains, platforms and halls. */
/** The series 8000 of line 1: white, red under the roof and on the doors. How to read it: "A city's metro trains" in the README. */
const TRAIN = {
  side: '#dcdcd8', top: '#c9151d', low: '#3a4047', door: '#c9151d', nose: '#c9151d', edge: '#8c1016', seam: '#2a0c0e', rail: '#a51218', front: 'mask', number: 1.77, numbers: ['8021', '8028', '8035'], seat: '#1f55ad', kept: '#c22a20', floor: { tone: '#7d8b96', dark: '#68757f50', light: '#97a4ae60' },
  window: { half: .74, y0: .93, y1: 1.8, r: .1, rim: .035, sill: .035, split: 1.53 }, pane: { y0: .62, y1: 1.72, r: .08 },
};
export const METRO = {
  cars: 5, trains: { '*': TRAIN },
  turned: true, red: '#ed192b', voice: true, sides: [['muntanya', [-1, -1]], ['mar', [1, 1]]],
  words: {
    direction: 'Direcció', next: 'Pròxima estació', end: 'Final de línia', side: 'Sortida per la dreta', changes: 'Correspondències', change: 'Correspondència',
    now: 'Entra', track: 'VIA', lift: 'ascensor', net: 'Xarxa de metro', near: ' i rodalia', info: 'Informació', alarm: 'Alarma', care: 'Atenció!', thanks: 'Gràcies',
    tickets: 'Bitllets', buy: 'Compra de bitllets', machines: 'Tiquets', control: 'Centre de control', snacks: 'Begudes i snacks',
  },
};
/** Trams: the name on their side, the colors of roof edge and body (linear), and their mark and writing on the map, their seats.
    `below`: where they pass under the Ronda Litoral and the other viaducts; elsewhere they run on top, as over the Besòs. */
export const TRAM = { name: 'Tram', band: [.004, .262, .187], body: [.70, .72, .71], mark: '#007b79', ink: '#005854', seat: '#1f6f55',
  below: [[5376, -3989, 30], [5175, -5409, 170]] };
/** Buses by operator (as in world/buses.json; `*` would be all others): their color, that of single `lines`, the color behind the line's number (`mark`), which
    lines have long ones with a joint, and `closed` where nobody can board. And the color of the seats. */
export const BUSES = {
  seat: '#b3262c',
  operators: {
    tmb: { color: '#df292c', mark: '#c81f27', long: ['D20', 'D40', 'H6', 'H8', 'H12', 'H16', 'V15', 'V21', 'V27', '7', '33', '34'] },
    // Yellow lines and blue airport buses. They leave the city: nobody boards them.
    amb: { color: '#ecb82c', lines: { A1: '#3399c3', A2: '#3399c3' }, mark: '#c81f27', long: ['M12', 'M19'], closed: true },
  },
};
/** One place, two names. */
export const HUBS = { 'Plaça Catalunya': 'Catalunya', 'Plaça Espanya': 'Espanya', Provença: 'Diagonal' };
/** Stations whose name the voice in the train says otherwise than it is written: numbers and short forms in full. */
export const SPOKEN = { 'Aeroport T1': 'Aeroport, terminal u', 'Aeroport T2': 'Aeroport, terminal dos', 'Alfons X': 'Alfons desè', 'Jaume I': 'Jaume primer', 'Pl. Molina': 'Plaça Molina', 'Av. Tibidabo': 'Avinguda Tibidabo', 'ZAL | Riu Vell': 'Zal, Riu Vell', 'Estació St.Adrià': 'Estació Sant Adrià' };
/** Short forms in the names of stops, and what the voice says for them. */
export const SHORT = [['Av\\.?', 'Avinguda'], ['Pg\\.?', 'Passeig'], ['Pl\\.?', 'Plaça'], ['Ctra\\.', 'Carretera'], ['Rda\\.', 'Ronda'], ['Rbla\\.', 'Rambla'], ['Trav\\.', 'Travessera'], ['Sta\\.', 'Santa'], ['Sant\\.', 'Sant'], ['Gral\\.', 'General'], ['Dr\\.', 'Doctor'], ['Km\\.?', 'quilòmetre'], ['C\\/', 'Carrer '], [/Z\.(?=Univ)/, 'Zona ']];
/** Metro stations read from photographs of the real ones. PHOTOS.md says which. What no photograph shows is marked as a guess. */
export const PLATFORMS = {
  // Two photographs of the platforms (October 2011, March 2014). 88 m platforms 9.5 m below the street, halls at both ends of the
  // platforms (trenscat.com). The floor is of 1989, by Escofet (Barcelona's catalog of mosaics). Halls, benches, bins and displays after
  // photographs of 2024 to 2026 on trenscat.com, looked at and not copied; how the halls are laid out is a guess.
  Urgell: {
    name: 'Urgell', line: 'L1', depth: 9.5, bay: 4.9, lift: .76, boards: [-22, 8, 36],
    band: '#c9202b', wall: '#cfccba', joints: [.42, .95, 1.48, 1.98], pillar: '#c3c0ae',
    vault: { spring: 2.95, crown: 5.7, tones: ['#5d5c57', '#7f7e78', '#a5a49c', '#85847d', '#55544f', '#484742', '#5d5c57'], pitch: .24 },
    duct: { r: .42, color: '#5f4b30' }, floor: ['#ddd5bd', '#a04a41', '#a3a499'], cube: .3, bench: '#4b86b8',
    room: { wall: 'mosaic', floor: 'rubber', roof: 'black', trim: '#17181a', column: '#77797a' },
    halls: { '1': 'C. de Villarroel', '-1': 'C. del Comte d’Urgell' }, mat: { way: 1, from: -20, to: -3 }
  },
  // Photographs of 2005 to 2026 on trenscat.com, looked at and not copied. Platforms, tracks and entrances are those of the map. Tiles of
  // 30 cm, bays of 3.7 m, the pipes and the vault are judged by eye; how the halls are laid out is a guess.
  Rocafort: {
    name: 'Rocafort', line: 'L1', bay: 3.7, lift: .9, maps: .3, boards: [-26, 2, 30],
    band: '#dc4024', wall: '#eceeec', seams: 4, joints: [], names: [.22], beam: '#5d1f36', shaft: '#e2d9c3',
    vault: { spring: 2.95, crown: 5.7, concrete: '#8f8e89', pitch: 6 }, ducts: { r: .42, y: 4.12, off: 2.75 },
    floor: { tone: '#2f3132', grout: '#77766f', pale: '#e3d8bf', size: .3 },
    room: { wall: 'mosaic', floor: 'rubber', roof: 'black', trim: '#17181a', column: '#3f4244', pier: true, lid: '#2b2c2e' },
    halls: { '1': 'C. de Calàbria', '-1': 'C. de Rocafort' }
  }
};

/** What can be found: name, longitude, latitude, how near counts. */
export const FINDS = [
  ['Sepúlveda with Villarroel', 2.16096, 41.38204, 25], ['Mercat de Sant Antoni', 2.16205, 41.37862, 80], ['Plaça de la Universitat', 2.1637, 41.3857, 70], ['Plaça de Catalunya', 2.1701, 41.3870, 110], ['La Rambla', 2.1734, 41.3813, 60], ['MACBA', 2.1668, 41.3832, 60],
  ['Cathedral of Barcelona', 2.1761, 41.3843, 70], ['Santa Maria del Mar', 2.1820, 41.3839, 55], ['Palau de la Música', 2.1752, 41.3876, 45], ['Columbus Monument', 2.1777, 41.3758, 70], ['Arc de Triomf', 2.1806, 41.3911, 60], ['Parc de la Ciutadella', 2.1860, 41.3883, 160], ['Barceloneta beach', 2.1925, 41.3790, 160], ['Port Olímpic', 2.1985, 41.3870, 170],
  ['Casa Batlló', 2.1649, 41.3917, 45], ['La Pedrera', 2.1620, 41.3953, 45], ['Casa de les Punxes', 2.1640, 41.3980, 55], ['Sagrada Família', 2.1744, 41.4036, 110], ['Sant Pau hospital', 2.1744, 41.4116, 110], ['Plaça Monumental', 2.1811, 41.4001, 80], ['Torre Glòries', 2.1894, 41.4034, 100], ['Park Güell', 2.1527, 41.4145, 220], ['Plaça de Lesseps', 2.1500, 41.4065, 80], ['Casa Vicens', 2.1507, 41.4035, 40],
  ['Plaça d’Espanya', 2.1489, 41.3751, 90], ['Magic Fountain', 2.1517, 41.3712, 80], ['Olympic Stadium', 2.1557, 41.3648, 170], ['Montjuïc Castle', 2.1661, 41.3634, 190], ['Palau Nacional', 2.1532, 41.3690, 90], ['Camp Nou', 2.1228, 41.3809, 200], ['Sants station', 2.1400, 41.3790, 110], ['Plaça de Francesc Macià', 2.1440, 41.3925, 70], ['Pedralbes Monastery', 2.1122, 41.3956, 110], ['Sarrià', 2.1213, 41.3990, 90],
  ['Bunkers del Carmel', 2.1617, 41.4192, 150], ['Diagonal Mar', 2.2170, 41.4090, 170], ['Fòrum', 2.2215, 41.4110, 190], ['Rambla del Poblenou', 2.2030, 41.4010, 70], ['Parc de la Pegaso', 2.1870, 41.4295, 130], ['Sant Andreu', 2.1897, 41.4354, 90], ['Plaça Virrei Amat', 2.1746, 41.4298, 70], ['Horta', 2.1604, 41.4300, 90],
  // Past the Rondas, up in the hills and at the edges of the city.
  ['Tibidabo', 2.1188, 41.4220, 90], ['Torre de Collserola', 2.1143, 41.4173, 90], ['Observatori Fabra', 2.1239, 41.4185, 70], ['Vil·la Joana', 2.0975, 41.4213, 60], ['Pantà de Vallvidrera', 2.0976, 41.4145, 90], ['Laberint d’Horta', 2.1457, 41.4402, 100], ['Can Masdeu', 2.1575, 41.4458, 60], ['Castell de Torre Baró', 2.1763, 41.4514, 60], ['Casa de l’Aigua', 2.1893, 41.4545, 60], ['Parc de la Trinitat', 2.1951, 41.4492, 110], ['Can Dragó', 2.1826, 41.4365, 110], ['Mercabarna', 2.1136, 41.3348, 200],
];
/** Signs over shops without a name of their own, in the order of KINDS in src/buildings/trades.js, and over places to eat: restaurant, bar, café, pizzeria. */
export const TRADES = [
  'CAFÈ', 'FORN  DE  PA', 'LLIBRERIA', 'MODA', 'FRUITA  I  VERDURA', 'FARMÀCIA', '', 'CALÇATS', 'PERRUQUERIA',
  'SUPERMERCAT', '', 'IMMOBILIÀRIA', 'CENTRE  MÈDIC', '', '', 'BASAR', 'BUGADERIA', 'CARNISSERIA',
  'FLORISTERIA', 'TALLER', 'ESTANC', '', 'MOBLES', 'MENJAR  PER  EMPORTAR', 'INFORMÀTICA', '', '',
  'CORREUS',
], DINING = ['RESTAURANT', 'BAR', 'CAFÈ', 'PIZZERIA'];
/** Colors of a taxi, as light: body, then doors and boot. `shield` would be the colors of the two halves of a badge on the front doors. */
export const TAXI = { body: [.008, .008, .008], doors: [.87, .47, .004] };
/** Where the water of a drinking fountain comes out, in metres, how fast, and whether it always runs. */
export const TAP = { reach: .26, high: .68, speed: .28, runs: false };
/** Squares known for their pigeons: x, z, how many, how far they spread. */
export const PIGEONS = [[763, -551, 130, 11], [1231, -207, 60, 7], [1206, 227, 50, 6], [1640, -1009, 45, 6]];
/** Number plates: `0` a figure, `A` one of the letters; on how many ends they are blue. */
export const PLATE = { pattern: '0000 AAA', letters: 'BCDFGHJKLMNPRSTVWXYZ', bands: 1 };
/** Doors of the courier mode, by their name in world/places.json, and what is sent from there. None by a highway: tools/world/courier.mjs checks, and has to run again after a change here. */
export const COURIER = [
  ['Teatre Goya', 'a box of costumes'], ['Mercat del Ninot', 'a bag of almonds'], ['Museu de la Xocolata', 'a chocolate dragon'], ['Biblioteca Barceloneta', 'an old sea chart'],
  ['CaixaForum Barcelona', 'a rolled-up poster'], ['Sants Teatre del Centre', 'a papier-mâché mask'], ['Biblioteca Montserrat Abelló', 'a crate of comics'], ['Mercat de Sarrià', 'a cake with candles'],
  ['Mercat de Galvany', 'a wheel of cheese'], ['Mercat de l\'Estrella', 'a tray of eggs'], ['Mercat de la Sagrada Família', 'a bunch of roses'], ['L\'Auditori', 'a violin'],
  ['Casino l\'Aliança del Poblenou', 'a stack of vinyl'], ['Mercat de Sant Martí', 'a sack of coffee'], ['Sant Andreu Teatre', 'a pair of dancing shoes'], ['Cosmocaixa', 'a fossil'],
  ['Mercat de la Guineueta', 'a box of tangerines'],
];
/** The flag on some balconies: its stripes from top to bottom, or `upright` from the pole. */
export const FLAG = { stripes: ['#f1bc32', '#b32321', '#f1bc32', '#b32321', '#f1bc32', '#b32321', '#f1bc32', '#b32321', '#f1bc32'] };
/** The flags in front of public buildings, in the order they are put up: some buildings have only the first. */
export const POLES = [
  { stripes: ['#e8b91a', '#c61a26', '#e8b91a', '#c61a26', '#e8b91a', '#c61a26', '#e8b91a', '#c61a26', '#e8b91a'] },
  { stripes: ['#c61a26', '#f0c020', '#f0c020', '#c61a26'] }, { stripes: ['#1c3f94'] },
];
/** What is written on the glass of shops. */
export const GLASS = {
  menu: ['MENÚ', 'del dia', 'Amanida', 'Arròs', 'Postres'], bread: 'pa de pagès · coques', season: 'nova temporada', hours: 'HORARI', bank: 'hipoteques · compte jove',
  wash: 'self-service · 8–22 h', meat: 'vedella · xai · pollastre', phones: 'reparació mòbils', toLet: 'ES LLOGA',
};

// Street approach (x,z), initial heading in radians and, for lifts, the
// centre, rise above the landmark's base, and radius of the viewing deck.
export const LAUNCHES = [
  { name: 'Torre Mapfre', x: 3010, z: -641, yaw: 3.40, roof: [3039.1, -637.9, 154.4, 16] },
  { name: 'Hotel Arts', x: 2914, z: -539, yaw: 3.43, roof: [2944.7, -539.1, 154.7, 18.5] },
  { name: 'Torre Glòries', x: 2358, z: -2386, yaw: 1.1, roof: [2385.5, -2386, 144.8, 8] },
  { name: 'Hotel W', x: 2358, z: 1482, yaw: -.12, roof: [2398, 1502, 100, 8], base: [2430, 1500] },
  { name: 'Diagonal ZeroZero', x: 4810, z: -3191, yaw: 1.08, roof: [4805.8, -3201.6, 88.2, 12] },
  { name: 'Edifici Colón', x: 1171, z: 590, yaw: .98, roof: [1186.3, 593.4, 94.1, 16] },
  { name: 'Torre Urquinaona', x: 1005, z: -871, yaw: 1.47, roof: [1002.5, -859.5, 72, 12] },
  { name: 'Montjuïc', x: 548, z: 2074, yaw: 1.95 },
  { name: 'Castell de Montjuïc', x: 430, z: 2160, yaw: 2.95 },
  { name: 'Carretera de les Aigües', x: -4272, z: -3488, yaw: 2.95 },
  { name: 'Sant Pere Màrtir', x: -4925, z: -1529, yaw: 1.96 },
  { name: 'Observatori Fabra', x: -3062, z: -4033, yaw: .98 },
  { name: 'Tibidabo', x: -3538, z: -4487, yaw: 5.3 },
  { name: 'Turó del Putxet', x: -1595, z: -2848, yaw: 1.96 },
  { name: 'Park Güell hill', x: -867, z: -3555, yaw: 2.16 },
  { name: 'Creueta del Coll', x: -1271, z: -3976, yaw: 2.36 },
  { name: 'Búnkers del Carmel', x: 79, z: -4141, yaw: 2.16 },
  { name: 'Turó de la Peira', x: 353, z: -5671, yaw: 5.89 },
  { name: 'Roquetes hills', x: 755, z: -7552, yaw: 3.73 }
];

/* How worn each part of town is, for src/buildings/grime.js: a level for everywhere, and circles of x, z, radius and level.
   The Eixample first, so that the old quarters at its edges win. */
export const GRIT = { base: .42, places: [
  [250, -1055, 1100, .2], // the Eixample, Passeig de Gracia in it
  [620, 260, 550, 1], // el Raval
  [1340, -50, 450, 1], // el Gotic
  [1715, -330, 450, .95], // Sant Pere and la Ribera
  [2380, 280, 450, .85], // la Barceloneta
  [250, 1000, 550, .75], // el Poble-sec
  [3500, -2100, 1100, .7], // el Poblenou
  [-370, -2390, 650, .65], // Gracia
  [-2170, 730, 650, .65], // Sants
  [90, 390, 330, .7], // Sant Antoni
] };

/** Who waits at a door in the evening: x, z, the way they look, what they do, which body. By the Renoir Floridablanca, under its porch. */
export const WAITING = [
  [127.9, 45.2, 0.79, 'wait', 0.13],
  [128.5, 45.5, 0.79, 'phone', 0.52],
  [133.3, 39.9, -0.78, 'talk', 0.31],
  [133.9, 39.3, 2.36, 'talk', 0.77],
  [137.2, 35.8, 3.63, 'phone', 0.64]
];

/** The marathon can be run: its course is in marathon.json. `water`: what the tables along it say. */
export const MARATHON = { water: 'AIGUA' };
