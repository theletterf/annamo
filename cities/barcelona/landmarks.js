import { university, clinic, santpau, franca } from './drawings/stone.js';
import { cathedral, santamaria } from './drawings/gothic.js';
import { casaBatllo, casaAmatller, laPedrera } from './drawings/gaudi.js';
import { hospital, diputacio } from './drawings/modern.js';
import { casaPunxes } from './drawings/punxes.js';
import { NUMBERS as PUNXES } from './drawings/punxesPlan.js';
import * as sep from './drawings/sepulveda.js';
import { miesPavilion } from './drawings/pavilion.js';
import { lasArenas } from './drawings/arenas.js';
import { dissenyHub, forum } from './drawings/poblenou.js';
import { cascada } from './drawings/cascada.js';
import { casaVicens } from './drawings/vicens.js';
import { parkGuell } from './drawings/parkguell.js';
import { montjuicCastle } from './drawings/castle.js';
import { olympicStadium } from './drawings/stadium.js';
import { caixaForum, caixaTrees, tresDragons } from './drawings/brick.js';
import { drassanes } from './drawings/drassanes.js';
import { palauGuell, lleoMorera } from './drawings/eixample.js';
import { fundacioMiro } from './drawings/miro.js';
import { cityHall, generalitat, bishopsBridge, royalPalace, agatha, lieutenantPalace } from './drawings/oldtown.js';
import { santaMariaDelPi } from './drawings/pi.js';
import { seaFoot } from './drawings/teleferic.js';
import { santPau, pedralbes } from './drawings/monastery.js';
import { campNou } from './drawings/campnou.js';
import { court, concourse, vallHebron, tradeCenter } from './drawings/blocks.js';
import { mareNostrum, diagonalOne, princess, antares } from './drawings/glasstowers.js';
import { parlament } from './drawings/parlament.js';
import { auditori } from './drawings/auditori.js';
import { sants, overhang, deck, porch, SIDE } from './drawings/sants.js';
import { nationalTheatre, encants } from './drawings/theatre.js';
import { justicePalace } from './drawings/justice.js';
import { corteIngles, corteCanopy } from './drawings/corte.js';
import * as plaza from './drawings/plaza.js';
import * as squares from './drawings/plazas.js';
import { STORE, PROW, CANOPY } from './drawings/cortePlan.js';
import { GONE, gone } from './drawings/skylinePlan.js';
import { turbineHall } from './drawings/xemeneies.js';
import * as paralel from './drawings/paralel.js';
import { mercat } from './drawings/mercat.js';
import { offices, greenHall, station as petrol } from './drawings/maristany.js';
import { parish, firstTownHall, townHall, brickCorner } from './drawings/santadria.js';
import { firaHall, firaWalk, bellvitge, hermitage } from './drawings/hospitalet.js';
import { terminal, bridgeHead, HEADS } from './drawings/airport.js';
import * as front from './drawings/passeig.js';
import * as gorg from './drawings/gorg.js';
import * as south from './drawings/gorgSouth.js';
import * as catalana from './drawings/catalana.js';
import { ring, lift } from './drawings/carmelRing.js';
import { rocks } from './drawings/seafront.js';
import { museum, santaMaria, station, vila } from './drawings/badalonaTown.js';
import { palauEsports } from './drawings/palauEsports.js';
import { temple15 } from './drawings/temple15.js';
import { renoir } from './drawings/renoir.js';
import { TAKEN, takes } from './drawings/placedPlan.js';
import { ironHall, santaCaterina, boqueria, macba, liceu, palauMusica } from './drawings/halls.js';
import { barcelonetaPlaza } from './drawings/barceloneta.js';
import { BUILDINGS } from './drawings/buildings/index.js';
import { MARKETS } from './drawings/markets/index.js';
import { cathedral as vicCathedral } from './drawings/vic.js';
/* The buildings everyone knows, drawn one by one. A house is found by its number on the map; `takes` says which of its parts belong. */
const hall = (o, name, style, opt) => ({ whole: true, build: w => ironHall(w, o, name, style, opt) });
export const SPARE = new Set([3730455, 4004004]); // Sant Antoni has a drawing of its own in santantoni.js
const near = (x, z, r) => u => Math.hypot(u.x - x, u.z - z) < r;
/** Breakwaters by their numbers on the map, which calls them houses of one floor. */
export const REEFS = [1665054, 2692322, 3229662, 4460540, 7860556, 8434324, 4837995, 3379875, 687040, 2231652, 8110800, 1127620, 2707471, 2121101, 2638449, 2015052, 6492782, 7290169];
export const LANDMARKS = {
  ...Object.fromEntries(HEADS.map(b => [b, { build: bridgeHead }])),
  4569829: { build: terminal }, 2990632: { build: terminal }, 7008181: { build: terminal }, // the terminals of the airport
  2616818: { build: vicCathedral }, // Sant Pere of Vic, see drawings/vic.js
  ...MARKETS,
  ...BUILDINGS,
  4541708: { build() {}, open: true }, // the Abaceria's temporary market hall on Passeig de Sant Joan, taken down now that the market is home again
  // Houses whose place a finished shape takes, see drawings/placed.js
  ...Object.fromEntries(Object.entries(TAKEN).map(([b, ring]) => [b, { takes: takes(ring), build() {} }])),
  ...Object.fromEntries(REEFS.map(b => [b, { takes: u => u.h < 5, build: rocks }])),
  ...Object.fromEntries(GONE.map(g => [g[4], { takes: u => gone(u.x, u.z, u.h), build() {}, open: [7105820, 7182473, 2294729].includes(g[4]) }])), 5583304: { takes: u => gone(u.x, u.z, u.h), build: turbineHall, open: true }, 5583850: { takes: u => gone(u.x, u.z, u.h), build() {}, open: true }, 3252461: { build: miesPavilion }, // the first stand in skyline.js
  1137995: { takes: near(235, -525, 88), build: university }, 539049: { takes: () => true, build: clinic }, 6972466: [{ takes: u => u.z > -3500 && Math.abs(u.x - 1120) < 85, build: santpau }, { takes: u => u.z < -3592 && u.h > 4 && u.area > 60, build: hospital }], 3634070: { build: diputacio }, 8338919: { takes: u => u.x < 2240, build: franca },
  5069834: { build: cathedral }, 5289418: { build: santamaria }, 5669028: { build: casaBatllo }, 3532154: { build: casaAmatller }, 3073984: { build: laPedrera },
  [STORE]: { build: corteIngles }, [PROW]: { with: STORE }, [CANOPY]: { build: corteCanopy, open: true },
  // Les Tres Xemeneies of the Paral·lel, see drawings/paralel.js; the map takes the plinths of two things in the park for houses
  3370014: { build: paralel.tall }, 2067814: { build: paralel.low }, 3333551: { build: paralel.dark }, 6365440: [{ takes: near(959, 845, 8), build() {} }, { takes: near(921, 845, 12), build() {}, open: true }],
  // round Plaça de la Universitat, Plaça d'Urquinaona and Plaça de Francesc Macià, see drawings/plazas.js
  6436328: { build: squares.carbonell }, 3855797: { build: squares.casademunt }, 4134296: { build: squares.aribau }, 7912220: { build: squares.uniCream }, 6552045: { build: squares.uniGrey }, 5047338: { build: squares.uniOchre }, 8643913: { build: squares.uniRose }, 8172240: { build: squares.uniPoint }, 6910904: { build: squares.uniIvory }, 1436259: { build: squares.uniGrey }, 52783: { build: squares.uniIvory }, 5482069: { build: squares.uniOchre },
  1732365: { build: squares.h10 }, 6524691: { build: squares.rodo }, 4640499: { build: squares.masana }, 8962069: { build: squares.borras }, 6744878: { build: squares.esteve }, 7398008: { build: squares.torreUrquinaona }, 1649154: { build: squares.fabregas }, 1189874: { build: squares.urquiGrey }, 8623971: { build: squares.urquiCream }, 8178363: { build: squares.urquiOchre }, 6067409: { build: squares.urquiSand }, 917574: { build: squares.urquiCream },
  6315: { build: squares.ferrerB }, 6581005: { build: squares.ferrerC }, 244462: { build: squares.ferrerA }, 1381883: { build: squares.ferrerC }, 2612839: { build: squares.ferrerC }, 8607279: { build: squares.ferrerB }, 4582416: { build: squares.maciaCream }, 6295407: { build: squares.torreMacia }, 4454699: { build: squares.winterthur },
  // round the rest of Plaça de Catalunya, see drawings/plaza.js
  2354466: { build: plaza.triangle }, 177395: { build() {}, open: true }, 5376526: { build: plaza.bbva }, 3946845: { build: plaza.six }, 8000966: { build: plaza.jane }, 8176426: { build: plaza.bosch }, 7639068: { build: plaza.pichIPon }, 779085: { build: plaza.banesto }, 3524100: { build: plaza.rocamora }, 4963424: { build: plaza.telefonica }, 6622428: { with: 4963424 }, 8327927: { build: plaza.bancoEspana }, 8464299: { build: plaza.olivia }, 402134: { build: plaza.brick }, 8204641: { build: plaza.hardRock }, 312391: { build: plaza.arnus },
  [PUNXES[0]]: { build: casaPunxes }, [PUNXES[1]]: { with: PUNXES[0] }, [PUNXES[2]]: { with: PUNXES[0] }, // three numbers on the map, one house
  6148361: { build: boqueria }, 5161264: { build: santaCaterina }, 6454685: { build: macba }, 743855: { build: liceu }, 4698295: { build: palauMusica }, 554639: { with: 4698295 }, 1222386: { build() {} }, 4400589: { build: santaMariaDelPi },
  8724002: { build: lasArenas }, 4144910: { takes: u => u.h > 30, build: dissenyHub }, 4347845: { build: forum, open: true },
  7695766: { takes: u => u.h > 5, build: casaVicens }, 20000092: { build: cascada, open: true }, 262807: { with: 20000092 },
  6137372: { takes: u => near(-647.9, -3504.8, 9)(u) || near(-665.5, -3488, 8)(u), build: parkGuell },
  1834103: [{ takes: u => u.area > 7000, build: montjuicCastle, open: true }, { takes: u => u.x > 283 && u.z > 1950 && u.z < 2200, build() {}, open: true }], 5609279: [{ takes: u => u.area > 40000, build: olympicStadium }, { build() {} }],
  // the front of Badalona, from the marina to the pier
  2916344: { build: front.marinaHotel }, 5644077: { build: front.marinaBlocks }, 8910854: { with: 5644077 }, 4622106: { build: front.westTower }, 5646774: { build: front.eastTower }, 6391123: { build: front.mill },
  2863331: { build: front.greyRow }, 6779947: { build: front.mauveRow }, 7501405: { build: front.duskRow }, 1952979: { build: front.redHouse }, 6148768: { build: front.banded }, 3420706: { build: front.banded },
  8409046: { build: front.screens }, 2557499: { build: front.screens }, 4041931: { build: front.screens }, 7510450: { build: front.anisette },
  // both banks of its canal
  5453382: { build: gorg.gorgA }, 1437570: { build: gorg.gorgB }, 4394665: { build: gorg.gorgC }, 8530016: { build: gorg.gorgD }, 8245923: { build: gorg.gorgE },
  7282841: { build: gorg.westA }, 6767392: { build: gorg.westB }, 1401745: { build: gorg.westC }, 565570: { build: gorg.westD }, 2126145: { build: gorg.westE }, 8348894: { build: gorg.westF }, 7185255: { build: gorg.westG },
  // Badalona from the Tres Xemeneies to the marina: the wholesalers' halls, the flats across the railway, the quay
  5422836: { build: south.railHalls }, 8039542: { build: south.railHalls }, 5627391: { build: south.railHalls }, 3783853: { build: south.railHalls }, 1739507: { build: south.railHalls }, 1046692: { build: south.midHall },
  2279431: { build: south.halls }, 8246441: { build: south.halls }, 6404904: { build: south.halls }, 7919013: { build: south.halls }, 449071: { build: south.halls }, 6451048: { build: south.halls }, 5002217: { build: south.halls }, 7434604: { build: south.halls },
  8100177: { build: south.silverBox }, 6506107: { build: south.redHall }, 2124291: { build: south.rustHall }, 7632191: { build: south.rustHall }, 5060839: { build: south.rustHall }, 2087534: { build: south.rustHall },
  4958297: { build: south.whiteFlats }, 2824686: { build: south.whiteFlats }, 7277025: { build: south.whiteFlats }, 4160071: { build: south.darkTower }, 488502: { build: south.cubes }, 932979: { build: south.boatShed }, 1540700: { build: south.quayRow },
  925328: { build: vila }, 810450: { build: station }, 426624: { build: museum }, 1609892: { build: santaMaria }, 5252002: { build: palauEsports }, 6141571: { build: temple15 }, 6986026: { build: renoir },
  7012167: { build() {}, open: true }, // the breakwater of Badalona's marina, no house
  4965023: { build: caixaForum }, 125073: { build: caixaTrees, open: true }, 6224741: { build: tresDragons }, 3663924: { build: drassanes },
  790986: { build: palauGuell }, 2634141: { build: lleoMorera }, 6104686: { build: fundacioMiro },
  7898246: { build: cityHall }, 6824102: { build: generalitat }, 4580161: { build: bishopsBridge, open: true }, 7560200: { build: royalPalace }, 4428565: { build: agatha }, 1206458: { build: lieutenantPalace },
  3638361: { takes: near(2242.8, 986.6, 15), build: seaFoot }, 4676363: { build: santPau }, 1927463: { build: pedralbes },
  1265691: { build: parish }, 8383675: { build: firstTownHall }, 3747540: { build: townHall }, 8286418: { build: mercat }, 788967: { build: brickCorner }, // Sant Adrià de Besòs
  4446510: { build: offices }, 2022934: { build: greenHall }, 6662042: { build: greenHall }, 8326552: { build: petrol }, // Avinguda d'Eduard Maristany
  6936088: { build: catalana.south }, 3903067: { build: catalana.north }, 8095824: { build: catalana.framed }, 6716204: { build: catalana.golden }, 8676442: { build: catalana.golden }, 3443918: { build: catalana.posted }, 3472987: { build: catalana.posted }, 2364457: { build: catalana.posted }, // la Catalana
  919026: ring, 1122428: lift, // over Plaça de la Clota, el Carmel
  85911: { build: catalana.banded }, 6116866: { build: catalana.banded }, 6327041: { build: catalana.banded }, 1475232: { build: catalana.banded }, 1434336: { build: catalana.banded }, 236567: { build: catalana.golden },
  106882: { build: firaWalk }, 3654879: { build: firaHall }, 3479967: { build: firaHall }, 8012806: { build: firaHall }, 1468504: { build: bellvitge }, 3072573: { build: hermitage }, // L'Hospitalet
  738295: { build: campNou }, 47446: { build: vallHebron }, 6912504: { build: tradeCenter }, 2775392: { takes: near(1717, 1186, 100), build: tradeCenter }, 4546443: { takes: near(1717, 1186, 150), build: tradeCenter }, 171030: { takes: near(1717, 1186, 150), build: tradeCenter }, 2976430: { takes: near(1717, 1186, 105), build: tradeCenter }, 3372536: { build: mareNostrum }, 5856093: { build: diagonalOne }, 6023933: [{ takes: u => near(4899, -3350, 26)(u) && !(u.area < 80 && u.h > 50), build: princess }, { build: antares }],
  2473818: { build() {}, open: true }, // canopy, rings and huts of the park at Glòries: gloriesPark.js
  8970384: { build: parlament }, 2165056: { build: auditori }, 20000247: { build() {} }, 20000248: { build() {} }, 20000249: { build() {} }, 20000250: { build() {} }, 2234470: [{ takes: SIDE, build: overhang, open: true }, { build: sants }], 20000182: { build: deck, open: true }, 406465: { build: porch, open: true }, 5295891: { build: nationalTheatre }, 6447641: { build: encants }, 2662504: { build: justicePalace },
  ...Object.fromEntries([['190', '#9aa199'], ['191', '#a9a7a2'], ['192', '#8c6e65'], ['193', '#c2ad88'], ['194', '#cdbda0'], ['195', '#b08c7e'], ['1131', '#9099a0'], ['1132', '#c9b79c']].map(([k, c]) => [20000000 + +k, { build: court(c) }])), 20000397: { build: concourse }, // the Ciutat de la Justícia
  // Carrer de Sepúlveda from Villarroel to Urgell
  3971114: { build: sep.corner }, 3432861: { build: sep.notary }, 5953909: { build: sep.blue }, 4846174: { build: sep.white }, 354147: { build: sep.garage }, 8516520: { build: sep.bakery }, 1388337: { build: sep.urgellHigh }, 2132732: { build: sep.urgellCorner },
  2366224: { build: sep.offices }, 7751711: { build: sep.hostel }, 6651649: { build: sep.brickwork }, 7795843: { build: sep.sermont }, 7848580: { build: sep.slats },
  2691577: hall([1908.5, -421.5, .7071, -.7071, 138, 58], 'El Born', 'grey', { dome: 9, high: 1.1 }),
  4982850: hall([-623.8, -1981.6, .663, .7486, 55.8, 42.7], 'Mercat de la Llibertat', 'brick'), 6315096: hall([639.1, -1536, -.7071, -.7071, 105.4, 38.3], 'Mercat de la Concepció', 'red', { high: 1.1 }), 8628087: hall([-1430.9, 788.6, -.9997, -.0259, 66.3, 46.4], "Mercat d'Hostafrancs", 'brick'), 2445376: hall([-2303.9, 819.6, -.98, .1988, 63.5, 60.5], 'Mercat de Sants', 'brick'), 492778: hall([2320, -2828.6, -.2506, .9681, 58.9, 25.4], 'Mercat del Clot', 'red'), 4582379: hall([3698.5, -2090.9, -.6515, .7586, 44.1, 37.3], 'Mercat del Poblenou', 'green'), 7802667: hall([2289.3, -5860.5, -.9988, -.0497, 46.3, 28.3], 'Mercat de Sant Andreu', 'green'), 7079198: hall([2354, 175.3, -.2902, -.957, 60.4, 45], 'Mercat de la Barceloneta', 'grey', { roof: '#a7adb1' }), 7786597: { build: barcelonetaPlaza, open: true }, 1944436: hall([-3367.5, -1987.7, -.9043, .427, 44.8, 29.3], 'Mercat de Sarrià', 'brick'), 5141877: hall([-2603.8, -222.5, .3914, .9202, 44.4, 42.3], 'Mercat de Les Corts', 'brick'),
};
