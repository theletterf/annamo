/* Rome in numbers and words: Prati and Borgo, and the old city across the river as far as the University and San Giovanni, then Ostiense, Garbatella and the Appia to the end of Via Appia Pignatelli, in the north Monte Mario, the Foro Italico, Flaminio, Parioli, Villa Ada and Trieste, in the east Tiburtina, Casal Bertone, Pigneto, Torpignattara, the Tuscolano, Villa Gordiani and Centocelle, in the south the EUR, the Magliana, Montagnola, Tre Fontane and Grotta Perfetta, and around them the outskirts from Trionfale over Tor di Quinto, Val Melaina, Monte Sacro, Pietralata, Collatino and Torrenova to Casal Morena, with Tor di Valle, and since then Corviale, Bravetta, the Aurelia, Ottavia, Talenti, Ponte Mammolo, Tor Sapienza, the Torrino, the Laurentina and the Appia as far as Torricola, and last Spinaceto, Mezzocammino, Vallerano, the Cecchignola, La Pisana, the Cassia and the Flaminia as far as the ring road, Porta di Roma, San Basilio, La Rustica, Tor Vergata and the airport of Ciampino, and down the Via del Mare Acilia, Casal Palocco, Ostia Antica and the sea at Ostia. Now it is the whole municipality: in the north to Cesano and Lake Martignano, in the east to Lunghezza and San Vittorino, in the south to Castel di Leva and the beaches of Castel Porziano, in the west to Castel di Guido and Maccarese. Metres count from Piazza Cola di Rienzo, x east, z south.
   What each name is for is written in the other city's facts.js; "More than one city" in the README says how the files work together. */
import frame from './frame.json' with { type: 'json' };
import { metres } from '../../src/shared/frame.js';
import { TRAINS } from './trains.js';
export { PLATFORMS } from './stations.js';
export { STATIONS as RADIO } from './radio.js';
export { RHYTHMS } from './rhythms.js';
export const CITY = 'Roma', GAME = 'SimRoma';
export const STORE = 'roma.';
export const LATITUDE = 41.9;
/** Stone pines here are old ones, far taller than a young street tree. */
export const PINE_SIZE = 1.35;
/** Metres of roof in tex/roofTiles.webp. */
export const ROOF_SIZE = 2.5;
export const CLOCK = { timeZone: 'Europe/Rome', holidays: '1-1 1-6 4-25 5-1 6-2 6-29 8-15 11-1 12-8 12-25 12-26'.split(' ') };
export const WORDS = {
  counting: { // how the voice says the numbers in the names of stops, below ten thousand
    ones: 'zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove'.split(' '),
    tens: '- - venti trenta quaranta cinquanta sessanta settanta ottanta novanta'.split(' '), hundred: 'cento', thousand: 'mille', thousands: 'mila', shortened: [1, 8], stressed: { 3: 'tré' },
  },
  towards: 'Direzione', next: 'Prossima fermata', nextStop: 'Prossima fermata', last: 'Capolinea', exit: 'Uscita', bikes: 'Bike sharing', edge: 'The prototype ends here',
  stopCode: 'FERMATA', stopFoot: 'Roma', buses: 'ATAC', police: ['POLIZIA LOCALE', 'ROMA CAPITALE'], ambulance: ['AMBULANZA', 'ARES  118'],
  dust: 'Scirocco', swinger: 'Ragno', lizard: 'Lucertolone', tram: 'Tram',
  press: 'GIORNALI', flowers: 'FIORI',
  posters: ['FESTA', 'CIRCO', 'AFFITTASI', 'SAGRA', 'QUARTIERE', 'CONCERTO', 'MERCATO', 'TEATRO'],
  short: [['Viale', 'V.le'], ['Piazzale', 'P.le'], ['Piazza', 'P.za'], ['Lungotevere', 'L.tevere'], ['Via', 'V.']],
};
const at = metres(frame);
/** Via Cola di Rienzo, looking at the Vatican. */
export const START = { x: 62, z: 5, yaw: -1.88 };
export const BENCH = { x: 62, z: 5, yaw: -1.88, speed: 9, seconds: 60, street: 'Via Cola di Rienzo' };
/** The dome of St Peter's, the castle, and the square before the dome. */
const DOME = [-1040, 687], CASTLE = [38, 594];
export const SQUARE = [-716, 684.5];
export const PROMENADE = SQUARE;
/** Across the river: middles of what centro.js, east.js, appia.js, north.js, pigneto.js and eur.js draw. */
export const COLOSSEUM = [2191, 2022.5];
const PANTHEON = [906, 1089], VITTORIANO = [1423, 1529], LATERANO = [3340, 2495], SAN_PAOLO = [905, 5524];
export const BELLS = [DOME, at(12.4708, 41.9054), at(12.4731, 41.8987), at(12.4833, 41.9058), at(12.4984, 41.8976), at(12.4695, 41.8895), at(12.4798, 41.8846), at(12.4740, 41.8793), at(12.4759, 41.8876), LATERANO, [4123, 2243], [4561, 662], [3048, 630], [4050, 1252], [4514, 3022], [979, 5542], [1430, 6114], [1967, 5166], [4118, 5862], [1260, -2124], [-22, -3344], [153, -2284], [3459, -1547], [4395, -1602], [5331, 3772], [5255, 1953], [5016, 2341], [5737, 1209], [5943, 2227], [6132, 2846], [6860, 3347], [8313, 3533], [6992, 4974], [-547, 8301], [1459, 8221], [1421, 8244], [-568, 7061], [1362, 6956], [1038, 8953], [-985, 6868]];
export const SPIRES = [{ x: DOME[0], z: DOME[1], h: 134 }, { x: CASTLE[0], z: CASTLE[1], h: 55 }, { x: VITTORIANO[0], z: VITTORIANO[1], h: 70 }, { x: LATERANO[0], z: LATERANO[1], h: 48 }, { x: 2733.4, z: 1213.6, h: 75 }, { x: 979, z: 5542, h: 65 }, { x: 1430, z: 6114, h: 73 }, { x: -1223, z: -1708, h: 84 }, { x: -582, z: -2612, h: 37 }, { x: 5334, z: 3767, h: 50 }, { x: -547, z: 8301, h: 73 }, { x: 409.5, z: 8319.5, h: 45 }, { x: -245, z: 9333, h: 56 }];
export const PEAKS = [[...DOME, 60, 136], [...CASTLE, 40, 56], [...VITTORIANO, 60, 71], [...COLOSSEUM, 90, 50], [...LATERANO, 60, 51], [2733.4, 1213.6, 12, 76], [...SAN_PAOLO, 70, 66], [1430, 6114, 25, 74], [729, 4320, 32, 90], [1260, -2124, 34, 42], [-22, -3344, 24, 42], [-921, -2839, 150, 34], [-547, 8301, 36, 74], [-55, 7967, 36, 62], [492, 8607, 90, 39], [56, 9236, 62, 35], [-245, 9333, 16, 57], [-673, 9891, 34, 105], [-755, 10112, 34, 112], [476, 9031, 48, 80]];
export const PARKS = [[...at(12.4664, 41.9043), 170], [...at(12.4697, 41.9054), 60], [...at(12.4722, 41.9105), 50], [...at(12.4530, 41.9035), 260], [...at(12.4800, 41.9125), 330], [...at(12.4875, 41.8885), 260], [...at(12.4955, 41.8915), 170], [1649, 2502, 200], [2342, 2674, 150], [2160, 3250, 190], [2746, 3230, 160], [-148, 2722, 130], [1190, 2590, 60], [1280, 3296, 90], [775, 3611, 90], [1050, 3600, 110], [-1050, 2550, 260], [3090, 1500, 90], [3790, -650, 200], [4700, 500, 260], [3960, 2200, 90], [3460, 2440, 80], [4650, 2620, 60], [915, 5371, 120], [641, 5181, 90], [2262, 5605, 110], [3039, 4789, 130], [4383, 4700, 420], [4700, 5250, 420], [3550, 5400, 260], [4700, 5965, 230], [5900, 6400, 380], [6519, 5700, 160], [2968, -2900, 420], [2850, -2200, 330], [1185, -2486, 230], [-2800, -1150, 330], [-1000, -1550, 300], [-1050, -2500, 170], [1800, -900, 200], [4660, -1990, 90], [5256, 1800, 50], [5910, 1604, 120], [6120, 1500, 130], [7290, 1540, 260], [6727, 1277, 90], [6420, 3560, 70], [6184, 3966, 90], [5760, 5170, 150], [6450, 5450, 170], [5436, 3610, 60], [6200, 230, 90], [6100, -440, 110], [8480, 1750, 150], [46, 8866, 260], [236, 7766, 170], [-55, 7709, 130], [1036, 8127, 160], [1470, 8230, 190], [860, 7990, 130], [3174, 7736, 180], [2473, 7276, 170], [1952, 7475, 140], [-407, 7245, 130], [-979, 6499, 100], [1458, 6683, 110], [1804, 6358, 90], [-800, 8900, 200], [137, 9040, 90], [1339, 8643, 100], [2273, 8533, 80], [380, 7480, 160], [-1300, 8300, 250]];
export const SIGHTS = [['St Peter’s Basilica', -880, 687, 30, 60], ['St Peter’s Square', ...SQUARE, 12, 20], ['Castel Sant’Angelo', ...CASTLE, 50, 26], ['Ponte Sant’Angelo', ...at(12.4664, 41.9018), 12, 10], ['Palazzo di Giustizia', ...at(12.4706, 41.9040), 70, 16], ['Piazza Navona', ...at(12.4731, 41.8990), 14, 14], ['Pantheon', ...PANTHEON, 40, 24], ['Trevi Fountain', ...at(12.4833, 41.9009), 18, 14], ['Spanish Steps', ...at(12.4828, 41.9059), 20, 16], ['Piazza del Popolo', ...at(12.4763, 41.9107), 20, 16], ['Vittoriano', ...VITTORIANO, 70, 40], ['Colosseum', ...COLOSSEUM, 100, 26], ['Santa Maria Maggiore', 2698, 1201, 50, 26], ['Isola Tiberina', ...at(12.4775, 41.8905), 40, 14], ['San Giovanni in Laterano', 3400, 2482, 80, 30], ['Porta Maggiore', 4083, 1885, 30, 18], ['Termini Station', 2880, 780, 60, 16], ['Santa Croce in Gerusalemme', 4095, 2220, 40, 18], ['San Lorenzo outside the Walls', 4495, 660, 40, 14], ['Porta Pia', 3018, -86, 40, 14], ['Stadio Olimpico', -921, -2660, 130, 26], ['Stadio dei Marmi', -590, -2790, 90, 14], ['Monte Mario', -1084, -1672, 60, 14], ['Ponte Milvio', 88, -3010, 50, 12], ['Auditorium', 750, -2300, 80, 24], ['Mosque of Rome', 2400, -2925, 80, 26], ['Coppedè', 3000, -1147, 40, 18], ['San Paolo outside the Walls', 800, 5507, 80, 24], ['Gazometro', 729, 4320, 60, 50], ['Regina degli Apostoli', 1425, 6060, 50, 40], ['San Sebastiano', 4150, 5880, 40, 14], ['Tomb of Cecilia Metella', 4558, 6247, 36, 14], ['Circus of Maxentius', 4697, 5965, 120, 14], ['Circus Maximus', 1640, 2495, 90, 12], ['Baths of Caracalla', 2280, 3203, 110, 26], ['Pyramid of Cestius', 1239, 3551, 26, 30], ['Porta San Sebastiano', 2953, 3879, 22, 22], ['Acqua Paola Fountain', -132, 2172, 20, 16], ['Aventine Hill', 1160, 2600, 40, 14], ['Tiburtina Station', 5515, -408, 70, 18], ['Torrione Prenestino', 5230, 1829, 30, 10], ['Tor de’ Schiavi', 7223, 1488, 26, 14], ['Mausoleum of the Gordians', 7391, 1471, 28, 14], ['Mausoleum of Helena', 6872, 3276, 30, 16], ['Aqua Alexandrina', 6420, 3617, 50, 9], ['Porta Furba', 6325, 4664, 24, 10], ['Monte del Grano', 6969, 4787, 30, 12], ['Santa Maria Ausiliatrice', 5331, 3772, 40, 40], ['Square Colosseum', 5, 7990, 50, 60], ['Saints Peter and Paul', -500, 8319, 60, 50], ['Obelisk of Marconi', 409.5, 8319.5, 40, 30], ['Palace of Congresses', 664, 8243, 60, 26], ['The Cloud of the EUR', 492, 8607, 110, 30], ['Palazzo dello Sport', 56, 9236, 90, 24], ['Mushroom of the EUR', -245, 9333, 40, 34], ['LunEur', 840, 8052, 60, 24], ['Abbey of Tre Fontane', 1440, 8215, 60, 14], ['Eurosky Tower', -673, 9891, 60, 80], ['Museum of Roman Civilization', 925, 8552, 60, 16], ['Basilica of Don Bosco', 8275, 5515, 60, 50], ['Cinecittà Studios', 9030, 6420, 60, 10], ['Aqua Claudia', 8000, 7060, 50, 22], ['Church of the Jubilee', 9909, 2885, 40, 22], ['Torre di Centocelle', 8687, 4059, 20, 14], ['Ostia Antica', -14640, 17010, 45, 20], ['Theatre of Ostia', -14485, 16935, 40, 14], ['Pier of Ostia', -15797, 19980, 30, 12]];
export const QUARTERS = [
  [['Prati', 'Esquilino', 'Testaccio', 'Castro Pretorio', 'Tiburtino', 'Ludovisi', 'Sallustiano'], ['low', 'umbertino', 'umbertino']],
  [['Della Vittoria', 'Flaminio', 'Pinciano', 'Salario', 'Nomentano', 'Tuscolano', 'Trieste'], ['low', 'barocchetto', 'barocchetto']],
  [['Trionfale', 'Aurelio', 'Gianicolense', 'Portuense', 'Ostiense', 'Ardeatino', 'Appio-Latino', 'Appio-Pignatelli', 'Appio Claudio', 'Torricola', 'Prenestino-Labicano', 'Parioli', 'Tor di Quinto', 'Primavalle', 'Monte Sacro', 'Val Melaina', 'Pietralata', 'Collatino', 'Prenestino-Centocelle', 'Don Bosco', 'Alessandrino', 'EUR', 'Giuliano-Dalmata', 'Fonte Ostiense', 'Torrino', 'Torre Spaccata', 'Torre Maura', 'Capannelle', 'Torrenova', 'Casal Morena', 'Tor di Valle', 'Ottavia', 'Monte Sacro Alto', 'Ponte Mammolo', 'Tor Cervara', 'Tor Sapienza', 'Cecchignola', 'Mezzocammino', 'Tor de\' Cenci', 'Vallerano', 'Magliana Vecchia', 'La Pisana', 'Tomba di Nerone', 'Grottarossa', 'Castel Giubileo', 'Casal Boccone', 'San Basilio', 'Acqua Vergine', 'Torre Gaia', 'Aeroporto di Ciampino', 'Acilia Nord', 'Acilia Sud', 'Casal Palocco', 'Ostia Antica', 'Lido di Ostia Ponente', 'Lido di Ostia Levante', 'Lido di Castel Fusano', 'La Giustiniana', 'Labaro', 'Prima Porta', 'Isola Farnese', 'Marcigliana', 'Tor San Giovanni', 'Torre Angela', 'Settecamini', 'Lunghezza', 'Borghesiana', 'San Vittorino', 'Castel di Leva', 'Castel di Decima', 'Castel Porziano', 'Castel Fusano', 'Ponte Galeria', 'Casalotti', 'Castel di Guido', 'Maccarese Nord', 'La Storta', 'Santa Maria di Galeria', 'Cesano', 'Polline Martignano'], ['low', 'barocchetto', 'palazzina']],
  [['Vaticano'], ['papal', 'papal', 'papal']],
  [[''], ['rione', 'rione', 'papal']],
];
/* Plaster in the colors of Roman streets, travertine and brick. By eye, not from photographs: rows as in src/buildings/quarters.js. */
const OCHRE = ['#dcae74', '#d9a266', '#e4c08e', '#cf9660', '#e2b98a', '#d8a988', '#e8d0a4', '#c98a5e', '#dfc7a0', '#d49a7c'], CREAM = ['#e9dcc0', '#e0d0b0', '#dccbb0', '#e6d6b8', '#d6c6a8'], BRICK = ['#b4694c', '#a9604a', '#bb7857'], DUST = ['#c9986e', '#d3a378', '#b98463', '#d9b58c', '#c78f74', '#dcc6a0'];
export const LOOKS = {
  umbertino: [[6, 'opn', 3.7, 'ffb', 0, OCHRE], [4, 'dpn', 3.6, 'ffb', 0, OCHRE], [3, 'osn', 3.8, 'bb', 0, CREAM], [3, 'opm', 3.7, 'fb', 0, CREAM], [2, 'dpm', 3.6, 'f', 0, OCHRE], [1, 'obn', 3.7, 'f', 0, BRICK]],
  barocchetto: [[4, 'opn', 3.6, 'f', 0, OCHRE], [3, 'dpm', 3.6, 'f', 0, OCHRE], [3, 'wpn', 3.5, 'f', 0, OCHRE], [2, 'wbn', 3.5, 'f', 0, BRICK], [2, 'wps', 3.6, 'f', 0, CREAM]],
  palazzina: [[3, 'wps', 3.6, 'f', 0, CREAM], [3, 'Wps', 3.8, 'f', 0, OCHRE], [2, 'Wbs', 3.7, 'f', 0, BRICK], [2, 'wpn', 3.4, 'f', 0, OCHRE]],
  rione: [[6, 'wpn', 3.1, 'f', 0, DUST], [3, 'opn', 3.3, 'f', 0, DUST], [1, 'dpm', 3.1, 'f', 0, CREAM]],
  papal: [[4, 'opn', 4, 'f', 0, CREAM], [3, 'wpn', 3.8, 'f', 0, DUST], [1, 'osn', 4.2, 'b', 0, CREAM]],
};
/** Heard in the street besides what everybody says: voices.json has the words, public/audio/ the recordings. */
/* A third word names the only occasion for a set: the Roman shouts are for a rider who comes too close. */
export const VOICES = [['it', 24], ['en', 4], ['rom', 12, 'warn']];
export const SPOKEN = { 'Flaminia / Staz.Saxa Rubra': 'Flaminia, Stazione Saxa Rubra', 'Vallerano / Civico 89': 'Vallerano, civico ottantanove', 'Pisana / Civico 1036': 'Pisana, civico milletrentasei', 'Bonifacio F. P.': 'Bonifacio', 'Pescaccio / Civ 89': 'Pescaccio, civico ottantanove', 'Magliana / Civico 874': 'Magliana, civico ottocentosettantaquattro', 'Magliana / Civico 872': 'Magliana, civico ottocentosettantadue', 'Fosso Magliana / Civ. 24': 'Fosso Magliana, civico ventiquattro', 'Passolombardo / Botte Luciano 2': 'Passolombardo, Botte Luciano due', 'Passolombardo / Botte Luciano 1': 'Passolombardo, Botte Luciano uno', 'I.T.A.S. Emilio Sereni': 'Istituto agrario Emilio Sereni', 'Ardeatina / Civico 802': 'Ardeatina, civico ottocentodue', 'G.R.A.': 'Grande Raccordo Anulare', Jonio: 'Ionio', 'Tiburtina FS': 'Tiburtina', 'EUR Fermi': 'Eur Fermi', 'EUR Palasport': 'Eur Palasport', 'EUR Magliana': 'Eur Magliana', 'Largo Sette Chiese / Circ.Ne XI': 'Largo Sette Chiese', 'Serenissima / Fl2': 'Serenissima, effe elle due', 'Capannelle / Civ. 217': 'Capannelle, civico duecentodiciassette', 'Capannelle / Civ. 200': 'Capannelle, civico duecento', 'Tovaglieri / Civico 237': 'Tovaglieri, civico duecentotrentasette', 'Val Cannuta / Conforti 1': 'Val Cannuta, Conforti uno', 'Prenestina / G. R. A.': 'Prenestina, Grande Raccordo Anulare', 'Tor di Quinto / Civico 151': 'Tor di Quinto, civico centocinquantuno', 'Commendone / Azzolino 1': 'Commendone, Azzolino uno', 'Petrocelli / Civ. 154': 'Petrocelli, civico centocinquantaquattro', 'Caldopiano / Civico 22': 'Caldopiano, civico ventidue', 'Caldopiano / Civico 62': 'Caldopiano, civico sessantadue', 'Caldopiano / Civico 96': 'Caldopiano, civico novantasei', 'Marx / Leibniz 1': 'Marx, Leibniz uno', 'Pisana / Scuola E.Loi': 'Pisana, Scuola Emanuela Loi', 'Cecchignola / Tor Pagnotta 2': 'Cecchignola, Tor Pagnotta due', 'Campo Farnia / Civ. 166': 'Campo Farnia, civico centosessantasei', 'Campo Farnia / Civ. 100': 'Campo Farnia, civico cento', 'Cornelia / Suor M.Agostina': 'Cornelia, Suor Maria Agostina', 'Val Cannuta / Conforti 2': 'Val Cannuta, Conforti due', "Ragazzi del '99 / Divisione Torino": 'Ragazzi del Novantanove, Divisione Torino', "Ragazzi del '99 / Krekich": 'Ragazzi del Novantanove, Krekich', "Divisione Torino / Ragazzi del '99": 'Divisione Torino, Ragazzi del Novantanove', 'Millevoi / Civico 425': 'Millevoi, civico quattrocentoventicinque', 'Acquafredda / Garessio 1': 'Acquafredda, Garessio uno', 'Acquafredda / Garessio 2': 'Acquafredda, Garessio due', 'Acquafredda / Garessio 3': 'Acquafredda, Garessio tre', 'Acquafredda / Garessio 4': 'Acquafredda, Garessio quattro', 'Brava / Civ. 42': 'Brava, civico quarantadue', 'Suor M.Agostina': 'Suor Maria Agostina', 'Bondi / Suor M.Agostina': 'Bondi, Suor Maria Agostina', 'Bondi / Civ. 150b': 'Bondi, civico centocinquanta bi', 'Fiume Giallo / Civico 13': 'Fiume Giallo, civico tredici', 'Fiume Giallo / Civico 82': 'Fiume Giallo, civico ottantadue', 'Fiume Giallo / Civico 321': 'Fiume Giallo, civico trecentoventuno', 'Fiume Giallo / Civico 257': 'Fiume Giallo, civico duecentocinquantasette', 'Fiume Giallo / Civico 196': 'Fiume Giallo, civico centonovantasei', 'Jachino / Barilatti 1': 'Jachino, Barilatti uno', 'Jachino / Barilatti 2': 'Jachino, Barilatti due', 'Astri / Civico 89': 'Astri, civico ottantanove', 'Maglianella / Civico 71': 'Maglianella, civico settantuno', 'Aldobrandeschi / Civico 190': 'Aldobrandeschi, civico centonovanta', 'Aldobrandeschi / Vignaccia 2': 'Aldobrandeschi, Vignaccia due', 'Mar della Cina / Civico 222': 'Mar della Cina, civico duecentoventidue', 'Mar della Cina / Civico 101': 'Mar della Cina, civico centouno', 'Mar della Cina / Civico 17': 'Mar della Cina, civico diciassette', 'Grande Muraglia / Civico 540': 'Grande Muraglia, civico cinquecentoquaranta', 'Aldobrandeschi / Vignaccia 1': 'Aldobrandeschi, Vignaccia uno', 'Cecchignola / Tor Pagnotta 1': 'Cecchignola, Tor Pagnotta uno', 'Ottaviani 1': 'Ottaviani uno', 'Ottaviani / Civico 198': 'Ottaviani, civico centonovantotto', 'Ottaviani / Civico 151': 'Ottaviani, civico centocinquantuno', 'Ottaviani / Civico 107': 'Ottaviani, civico centosette', 'Ottaviani / Civico 85': 'Ottaviani, civico ottantacinque', 'Petra / Civico 224': 'Petra, civico duecentoventiquattro', 'Petra / Civico 258': 'Petra, civico duecentocinquantotto', 'Petra / Civico 300': 'Petra, civico trecento', 'Idroscalo / Atlantici 1': 'Idroscalo, Atlantici uno', 'Idroscalo / Atlantici 2': 'Idroscalo, Atlantici due', 'Litoranea 1': 'Litoranea uno', 'Litoranea 2': 'Litoranea due', 'Litoranea 3': 'Litoranea tre', 'Litoranea 4': 'Litoranea quattro', 'Litoranea 5': 'Litoranea cinque', 'Litoranea 6 / Camping': 'Litoranea sei, Camping', 'Litoranea 7': 'Litoranea sette', 'Litoranea 8': 'Litoranea otto' };
/** Short forms in the names of stops, and what the voice says for them. The timetable's "S." became San everywhere, also for Santa and Santo. */
export const SHORT = [
  [/Conf\.\s*Ss\.\s*/g, 'Confraternita del Santissimo '], [/Arc\.Ta /g, 'Arciconfraternita della '], [/N\. Signora Lourdes/g, 'Nostra Signora di Lourdes'], [/Riq\.\s*/g, 'riquadro '], [/\bCiv(?:ico|\.)?\s*(?=\d)/g, 'civico '], [/G\.R\.A\.$/, 'Grande Raccordo Anulare'], [/3\/e Ardeatina/, 'tre Ardeatina'],
  [/ ?-(?=\p{Ll})/gu, ', '], ['Partigiani, staz\\.Ne', 'Partigiani, Stazione'], ['Staz\\.', 'Stazione'], ['Pta', 'Porta'], ['Pze', 'Piazza'], ['Ss\\.', 'Santi'], [/S\.(?=\p{Lu}\p{Ll})/gu, 'San '], ['Cto', 'Ci Ti O'], ['Metro [aA]', 'Metro A'], ["D Italia", "d'Italia"],
  ['San M\\. Battaglia', 'San Martino della Battaglia'], ['San V\\. De Paoli', "San Vincenzo de' Paoli"], ['San A\\. della', "Sant'Andrea della"], [/San (?=Spirito|Stefano)/g, 'Santo '], [/San (?=Passera|Galla(?!\p{L})|Sofia)/gu, 'Santa '], ['San Urbano', "Sant'Urbano"],
  ['P\\. ?Istruzione', 'Pubblica Istruzione'], ['Ministero G\\. Giustizia', 'Ministero di Grazia e Giustizia'], ['Bernard\\. Da', 'Bernardino da'], ['F\\.Lli', 'Fratelli'], ['L\\. B\\. Alberti', 'Leon Battista Alberti'],
  ['G\\.Da Procida', 'Giovanni da Procida'], ['Salvi N\\.', 'Nicola Salvi'], ['Doria A\\.', 'Andrea Doria'], ['Garibaldi G\\.', 'Giuseppe Garibaldi'], ['Morosini E\\.', 'Emilio Morosini'], ['Ponzio F\\.', 'Flaminio Ponzio'], ['Betti U\\.', 'Ugo Betti'], [/(?<=\p{L}) \p{Lu}\.(?=$| \/)/gu, ''],
  ['M\\.Llo', 'Maresciallo'], ['XVII', 'Diciassettesima'],
  ['XXI', 'Ventuno'], ['XX', 'Venti'], ['XIII', 'tredicesimo'], ['XII', 'dodicesimo'], ['XI', 'undicesimo'], ['VIII', 'ottavo'], ['VII', 'settimo'], ['VI', 'sesto'], ['IV', 'quarto'], ['III', 'terzo'], ['II', 'secondo'], ['X', 'decimo'],
  ['W\\. Rossi', 'Walter Rossi'], ['P\\. Milvio', 'Ponte Milvio'], ['P\\. Maggiore', 'Porta Maggiore'], ['P\\. Mirandola', 'Pico della Mirandola'], ['P\\. Za', 'Piazza'], ['A\\. di San Giuliano', 'Antonino di San Giuliano'], ['San G\\. Bosco', 'San Giovanni Bosco'], [/San M\. (?=Ausiliatrice|del Cenacolo)/g, 'Santa Maria '], ['Uff\\.', 'Ufficio'],
  ['Nasalli Rocca G\\.B\\.', 'Nasalli Rocca'], ['M\\.Vaticane', 'Mura Vaticane'], ['V\\.Lo', 'Vicolo'],
];
export const STOREY = 3.8;
/** The share of houses with a painted band round the windows, sgraffito in the plaster, and shutters by the balconies: src/buildings/fronts.js. By eye, not from photographs. */
export const DRESS = { surround: .3, sgraffito: .06, persiana: .4 };
/** Recordings for kinds of street, playgrounds, fountains and pitches, in public/sfx/: see docs/sounds.md. */
export const PLACE_SOUNDS = true;
/** The sea. `line`: the shore from the mouth of the Tiber past Ostia and Castel Fusano to the last beach of Castel Porziano, with the sea to the right of who follows it. `shore`: metres
    that world/shore.png covers. `away`: past which lines there is open sea, a x + b z > c; past both of the first two, as the coast bends. */
export const COAST = {
  line: [[-19440, 18600], [-18900, 18830], [-17660, 19040], [-16800, 19420], [-15800, 19900], [-15400, 20060], [-14400, 20600], [-13560, 21140], [-12900, 21320], [-12100, 21820], [-10900, 22700], [-9900, 23480], [-8900, 24100], [-7860, 24710], [-5950, 26340], [-3960, 28300], [-2780, 29320]],
  shore: [-19808, 17728, -4048, 28208], away: [[[-.42, .907, 25050], [-.677, .736, 23500]], [-1, 0, 19700]],
};
/** What the water is dyed with: the Tiber is green and brown. */
export const WATER = [.62, .60, .36];
export const LINES = { A: '#e27a1f', B: '#0a6cb0', B1: '#0a6cb0', C: '#0b8a4a' };
/** A white M on an upright red square. */
export const METRO = {
  cars: 6, trains: TRAINS,
  turned: false, red: '#c8102e', voice: true, sides: [['lato nord', [0, -1]], ['lato sud', [0, 1]], ['lato ovest', [-1, 0]], ['lato est', [1, 0]]],
  words: {
    direction: 'Direzione', next: 'Prossima fermata', end: 'Capolinea', side: 'Uscita lato destro', changes: 'Corrispondenze', change: 'Corrispondenza',
    now: 'In arrivo', track: 'BIN.', lift: 'ascensore', net: 'Rete metropolitana', near: ' e dintorni', info: 'Informazioni', alarm: 'Allarme', care: 'Attenzione!', thanks: 'Grazie',
    tickets: 'Biglietti', buy: 'Acquisto biglietti', machines: 'Biglietteria', control: 'Sala operativa', snacks: 'Bevande e snack',
  },
};
/** Dark red over light gray, by eye: the shape is that of another city's tram. `below`: every line passes under the viaducts, none runs over one. */
export const TRAM = { name: 'Atac', band: [.24, .012, .022], body: [.62, .62, .60], mark: '#8c1c2b', ink: '#741421', seat: '#7d2430', below: true };
/** Dark red for the city's buses, blue-gray for the lines of private operators. Which lines run long buses is a guess. */
export const BUSES = {
  seat: '#7d2430',
  operators: { atac: { color: '#8e2331', long: ['64', '40', '90', 'H', '60', '714', '170', '44'] }, '*': { color: '#5d7488' } },
};
/** What can be found: name, longitude, latitude, how near counts. */
export const FINDS = [
  ['Piazza Cola di Rienzo', 12.4659, 41.9084, 50], ['Piazza del Risorgimento', 12.4581, 41.9067, 60], ['St Peter’s Square', 12.45728, 41.90222, 110], ['Castel Sant’Angelo', 12.4663, 41.9031, 110], ['Ponte Sant’Angelo', 12.4664, 41.9018, 50],
  ['Palazzo di Giustizia', 12.4706, 41.9040, 90], ['Piazza Cavour', 12.4697, 41.9056, 70], ['Piazza della Libertà', 12.4722, 41.9105, 60], ['Piazza Mazzini', 12.4625, 41.9155, 70], ['Piazza dei Quiriti', 12.4622, 41.9099, 45], ['Mercato Trionfale', 12.4542, 41.9088, 70],
  ['Piazza Navona', 12.4731, 41.8990, 90], ['Via della Conciliazione', 12.4621, 41.9023, 70], ['Ponte Cavour', 12.4744, 41.9056, 60],
  ['Piazza del Popolo', 12.4763, 41.9107, 90], ['Pincio', 12.4783, 41.9112, 80], ['Spanish Steps', 12.4823, 41.9057, 60], ['Mausoleum of Augustus', 12.4764, 41.9060, 90], ['Trevi Fountain', 12.4833, 41.9009, 40], ['Piazza Barberini', 12.4886, 41.9038, 50], ['Piazza Colonna', 12.4800, 41.9009, 50], ['Pantheon', 12.4768, 41.8992, 60],
  ['Largo di Torre Argentina', 12.4768, 41.8955, 60], ['Campo de’ Fiori', 12.4722, 41.8956, 50], ['Piazza Farnese', 12.4712, 41.8950, 50], ['Isola Tiberina', 12.4778, 41.8905, 80], ['Santa Maria in Trastevere', 12.4700, 41.8894, 50], ['Piazza Trilussa', 12.4694, 41.8920, 45],
  ['Piazza Venezia', 12.4825, 41.8962, 70], ['Campidoglio', 12.4828, 41.8933, 60], ['Trajan’s Column', 12.4843, 41.8958, 45], ['Roman Forum', 12.4853, 41.8925, 150], ['Colosseum', 12.4922, 41.8902, 160], ['Piazza del Quirinale', 12.4866, 41.8992, 60], ['Santa Maria Maggiore', 12.4984, 41.8973, 80], ['Piazza della Repubblica', 12.4963, 41.9027, 80], ['Termini', 12.5012, 41.9012, 90],
  ['Circus Maximus', 12.4854, 41.8860, 150], ['Orange Garden', 12.4804, 41.8850, 60], ['Aventine Keyhole', 12.4784, 41.8829, 30], ['Santa Cecilia in Trastevere', 12.4766, 41.8872, 45], ['Porta Portese', 12.4740, 41.8839, 50], ['Acqua Paola Fountain', 12.4644, 41.8889, 50], ['Villa Sciarra', 12.4641, 41.8839, 110],
  ['Piazza Testaccio', 12.4771, 41.8796, 50], ['Monte Testaccio', 12.4753, 41.8759, 100], ['Ex Mattatoio', 12.4731, 41.8761, 90], ['Pyramid of Cestius', 12.4809, 41.8764, 60], ['Porta San Paolo', 12.4815, 41.8767, 40], ['San Saba', 12.4859, 41.8785, 50], ['Baths of Caracalla', 12.4926, 41.8796, 140], ['Villa Celimontana', 12.4942, 41.8843, 110], ['Porta San Sebastiano', 12.5015, 41.8735, 60],
  ['Porta Pia', 12.5020, 41.9093, 50], ['Villa Torlonia', 12.5113, 41.9148, 130], ['Castro Pretorio', 12.5060, 41.9063, 70], ['Sapienza', 12.5144, 41.9030, 90], ['San Lorenzo outside the Walls', 12.5203, 41.9025, 60], ['Porta Tiburtina', 12.5103, 41.8975, 40], ['Piazza dell’Immacolata', 12.5153, 41.8967, 45], ['Piazza Vittorio', 12.5035, 41.8950, 110],
  ['Minerva Medica', 12.5119, 41.8939, 50], ['Porta Maggiore', 12.5152, 41.8914, 60], ['Santa Croce in Gerusalemme', 12.5153, 41.8884, 60], ['San Giovanni in Laterano', 12.5068, 41.8861, 70], ['Lateran Obelisk', 12.5048, 41.8868, 45], ['Scala Santa', 12.5067, 41.8872, 40], ['Porta Asinaria', 12.5087, 41.8857, 45], ['Piazza Re di Roma', 12.5141, 41.8819, 60],
  ['Ostiense Station', 12.484, 41.8725, 70], ['Gazometro', 12.4747, 41.8695, 70], ['Ponte dell’Industria', 12.4736, 41.8723, 50], ['Centrale Montemartini', 12.4786, 41.8666, 60], ['Ponte Settimia Spizzichino', 12.4829, 41.8673, 80], ['San Paolo outside the Walls', 12.4759, 41.8588, 90], ['Piazza Benedetto Brin', 12.4822, 41.8622, 45], ['Teatro Palladium', 12.4853, 41.8628, 45],
  ['Albergo Rosso', 12.4911, 41.8666, 60], ['Piazza Sant’Eurosia', 12.4914, 41.8608, 40], ['Regina degli Apostoli', 12.4831, 41.8539, 60], ['Piazza dei Navigatori', 12.4992, 41.8603, 80], ['Domine Quo Vadis', 12.5036, 41.8666, 50], ['Catacombs of San Callisto', 12.5089, 41.8604, 130], ['Fosse Ardeatine', 12.5097, 41.8576, 60], ['Caffarella', 12.5196, 41.8634, 250],
  ['Sant’Urbano', 12.5241, 41.8579, 60], ['San Sebastiano', 12.516, 41.8555, 70], ['Circus of Maxentius', 12.5226, 41.8547, 150], ['Tomb of Cecilia Metella', 12.5208, 41.8523, 55], ['Via Appia Pignatelli', 12.5287, 41.8513, 90], ['Torre del Fiscale', 12.5456, 41.8557, 80], ['Quarto Miglio', 12.5486, 41.8387, 90],
  ['Zodiaco belvedere', 12.4528, 41.9234, 50], ['Monte Mario solar tower', 12.4525, 41.923, 50], ['Villa Madama', 12.4531, 41.9281, 60], ['Madonnina di Monte Mario', 12.449, 41.9344, 50], ['Policlinico Gemelli', 12.4309, 41.9304, 140], ['San Francesco a Monte Mario', 12.4372, 41.9363, 45], ['Monte Mario station', 12.422, 41.9389, 60], ['Pineto', 12.4333, 41.9187, 150],
  ['Stadio Olimpico', 12.4548, 41.9324, 90], ['Stadio dei Marmi', 12.4587, 41.9335, 60], ['Foro Italico', 12.4576, 41.9324, 70], ['Ponte della Musica', 12.4599, 41.9265, 60], ['Piazza Mazzini', 12.4635, 41.9159, 45], ['Farnesina', 12.4587, 41.9357, 50], ['Ponte Milvio', 12.4669, 41.9357, 50], ['Gran Madre di Dio', 12.4659, 41.9382, 50],
  ['MAXXI', 12.4665, 41.9279, 60], ['Palazzetto dello Sport', 12.4707, 41.9292, 50], ['Stadio Flaminio', 12.4723, 41.9259, 60], ['Auditorium Parco della Musica', 12.475, 41.9291, 80], ['Sant’Andrea del Vignola', 12.4722, 41.9211, 40], ['Villa Glori', 12.4802, 41.9308, 120], ['Piazza Euclide', 12.4813, 41.9268, 50], ['Fontana dell’Acqua Acetosa', 12.4856, 41.9315, 50],
  ['Mosque of Rome', 12.4949, 41.9345, 90], ['Coppedè', 12.5022, 41.9187, 45], ['Piazza Ungheria', 12.4937, 41.9238, 55], ['Villa Ada', 12.5017, 41.9309, 220], ['Sant’Agnese fuori le Mura', 12.519, 41.9227, 50], ['Mausoleum of Santa Costanza', 12.5173, 41.9224, 40], ['African quarter', 12.5184, 41.9318, 80],
  ['Tiburtina Station', 12.5316, 41.9114, 120], ['Piazza Santa Maria Consolatrice', 12.5358, 41.8980, 60], ['Pigneto', 12.5269, 41.8903, 60], ['Lago Bullicante', 12.5395, 41.8944, 120], ['Torrione Prenestino', 12.5290, 41.8919, 50], ['Villa Gordiani', 12.5539, 41.8941, 150], ['Tor de’ Schiavi', 12.5531, 41.8950, 45], ['Mausoleum of Helena', 12.5488, 41.8789, 55],
  ['Aqua Alexandrina', 12.5434, 41.8759, 80], ['Porta Furba', 12.5422, 41.8666, 45], ['Monte del Grano', 12.5500, 41.8653, 60], ['Santa Maria Ausiliatrice', 12.5302, 41.8742, 60], ['Quadraro', 12.5482, 41.8638, 60], ['Piazza dei Mirti', 12.5666, 41.8811, 60], ['Tombs of the Via Latina', 12.5354, 41.8619, 110], ['Villa Lais', 12.5317, 41.8759, 70],
  ['Square Colosseum', 12.4657, 41.8366, 70], ['Salone delle Fontane', 12.4691, 41.8373, 50], ['Saints Peter and Paul', 12.4598, 41.8336, 60], ['Obelisk of Marconi', 12.4708, 41.8335, 50], ['Palace of Congresses', 12.4738, 41.8343, 60], ['Cloud of the EUR', 12.4718, 41.8307, 100], ['Museum of Roman Civilization', 12.4769, 41.8314, 80], ['Central Archives of the State', 12.4761, 41.8288, 60],
  ['Lake of the EUR', 12.4666, 41.8292, 110], ['Garden of the Waterfalls', 12.4676, 41.8272, 60], ['Palazzo dello Sport', 12.4666, 41.8259, 80], ['Mushroom of the EUR', 12.4629, 41.8244, 50], ['Eurosky Tower', 12.4578, 41.8194, 80], ['LunEur', 12.4761, 41.8365, 110], ['Abbey of Tre Fontane', 12.4832, 41.8346, 70],
  ['Piazza dei Caduti della Montagnola', 12.4834, 41.8450, 60], ['Ponte della Magliana', 12.4580, 41.8392, 60], ['Piazza Fabrizio De André', 12.4595, 41.8459, 60], ['I Granai', 12.5025, 41.8370, 110], ['Forte Ostiense', 12.4741, 41.8442, 80],
  ['Cinecittà Studios', 12.5748, 41.8506, 70], ['Basilica of Don Bosco', 12.5649, 41.8592, 70], ['Aqua Claudia', 12.5622, 41.8448, 90], ['Turtle Lake', 12.5618, 41.8476, 50], ['Casale di Roma Vecchia', 12.5611, 41.8475, 45], ['Villa delle Vignacce', 12.5541, 41.8534, 60],
  ['Piazza dei Consoli', 12.5571, 41.8619, 60], ['Parco di Centocelle', 12.5664, 41.8687, 150], ['Torre di Centocelle', 12.5707, 41.8718, 50], ['Church of the Jubilee', 12.5852, 41.8822, 60], ['Aqua Alexandrina at the Alessandrino', 12.5739, 41.8785, 70], ['Torre Spaccata', 12.5867, 41.8555, 50],
  ['Villa of the Sette Bassi', 12.5760, 41.8375, 90], ['Capannelle', 12.5687, 41.8307, 60], ['Parco Palatucci', 12.5850, 41.8844, 100],
  ['Villa Doria Pamphilj', 12.4424, 41.8852, 250], ['Casino del Bel Respiro', 12.4505, 41.8878, 80], ['Villa Carpegna', 12.4277, 41.8957, 100], ['Piazza Irnerio', 12.4300, 41.8982, 60],
  ['Forte Boccea', 12.4175, 41.9021, 90], ['Battistini', 12.4152, 41.9061, 60], ['Valle Aurelia station', 12.4425, 41.9027, 60], ['San Gregorio VII', 12.4501, 41.8981, 50], ['Piazza San Giovanni di Dio', 12.4471, 41.8748, 60], ['Valle dei Casali', 12.4338, 41.8594, 200],
  ['Ponte Nomentano', 12.5325, 41.9336, 50], ['Piazza Sempione', 12.5356, 41.9356, 50], ['Piazza Conca d’Oro', 12.5279, 41.9393, 60], ['Piazzale Jonio', 12.5263, 41.9456, 60], ['Salesian University', 12.5210, 41.9609, 120], ['Piazza dei Giuochi Delfici', 12.4625, 41.9484, 60],
  ['Santa Maria della Pietà', 12.4165, 41.9392, 150], ['Piazza Alfonso Capecelatro', 12.4162, 41.9213, 50], ['Parco Aqua Virgo', 12.5312, 41.9249, 80], ['Pertini Hospital', 12.5416, 41.9214, 110], ['Ponte Mammolo station', 12.5650, 41.9208, 70], ['Parco della Serenissima', 12.5536, 41.9017, 200],
  ['Piazza del Quarticciolo', 12.5763, 41.8922, 50], ['Tenuta della Mistica', 12.5993, 41.8882, 120], ['Torrenova station', 12.6171, 41.8633, 60], ['Tor Vergata University', 12.6210, 41.8522, 130], ['Torre dei Santi Quattro', 12.6166, 41.8344, 50], ['Sant’Andrea Apostolo at Morena', 12.6304, 41.8125, 60], ['Tor di Valle racecourse', 12.4321, 41.8241, 150],
  ['Corviale', 12.4117, 41.8506, 200], ['San Raffaele al Trullo', 12.4379, 41.8440, 50], ['Forte Bravetta', 12.4250, 41.8669, 110], ['Villa York', 12.4305, 41.8680, 50], ['Parco Catacombe di Generosa', 12.4333, 41.8372, 90], ['Santa Sofia, the Ukrainian basilica', 12.3975, 41.9117, 60],
  ['Roma Aurelia station', 12.3941, 41.8832, 60], ['Ottavia station', 12.4101, 41.9603, 60], ['Valle dell’Insugherata', 12.4215, 41.9531, 200], ['San Pietro Hospital', 12.4507, 41.9636, 120], ['Parco del Castellaccio', 12.4562, 41.8124, 150], ['Piazza Gabriella Ferri', 12.4856, 41.8065, 60], ['Casal Rotondo', 12.5557, 41.8211, 60],
  ['Piazza Talenti', 12.5475, 41.9439, 60], ['Torre di Rebibbia', 12.5573, 41.9319, 50], ['Museum of Casal de’ Pazzi', 12.5638, 41.9283, 50], ['Parco di Aguzzano', 12.5655, 41.9366, 180], ['Casale della Cervelletta', 12.5852, 41.9131, 80], ['Tor Sapienza station', 12.5879, 41.9059, 60],
  ['Parco dei Fumetti, the comics park', 12.4268, 41.7998, 200], ['Vitinia station', 12.4039, 41.7953, 60], ['Parco Campagna in Spinaceto', 12.4462, 41.7848, 150], ['Campus Bio-Medico hospital', 12.4697, 41.7702, 130], ['Tenuta dei Massimi', 12.3982, 41.8485, 300], ['Parco Volusia', 12.4375, 41.9772, 180],
  ['Sant’Andrea Hospital', 12.4704, 41.9826, 120], ['Saxa Rubra station', 12.493, 41.9743, 60], ['Due Ponti station', 12.4867, 41.9582, 60], ['Parco delle Sabine', 12.5273, 41.973, 250], ['Porta di Roma', 12.5403, 41.9716, 160], ['Parco Talenti', 12.5555, 41.9541, 200],
  ['San Basilio, the painted houses', 12.5843, 41.941, 90], ['La Rustica UIR station', 12.6218, 41.9125, 60], ['Torre Gaia station', 12.6356, 41.8642, 60], ['Policlinico Tor Vergata', 12.6313, 41.8579, 130], ['Parco Salvador Allende', 12.6271, 41.8396, 130], ['Ciampino airport', 12.5926, 41.7989, 450],
  ['Ostia Antica, the theatre', 12.2911, 41.7560, 60], ['The Capitolium of Ostia Antica', 12.2876, 41.7546, 50], ['Ostia Antica, the square of the guilds', 12.2906, 41.7566, 60], ['The Synagogue of Ostia Antica', 12.2881, 41.7490, 45], ['The baths of Porta Marina', 12.2831, 41.7514, 60], ['The castle of Julius II', 12.3008, 41.7595, 60], ['Ostia Antica station', 12.3017, 41.7565, 60], ['The pier of Ostia', 12.2752, 41.7286, 70], ['Regina Pacis, the church by the sea', 12.2809, 41.7318, 60], ['Lido Centro station', 12.2832, 41.7331, 60], ['Piazza Anco Marzio', 12.2775, 41.7300, 60], ['Tor San Michele', 12.2517, 41.7428, 50], ['The harbour of Ostia', 12.2571, 41.7410, 250], ['The Canale dei Pescatori', 12.3003, 41.7214, 80], ['The Cristoforo Colombo station by the sea', 12.3214, 41.7144, 70],
  ['Isola Farnese', 12.3937, 42.0195, 70], ['The mill and waterfall of Veio', 12.3890, 42.0228, 70], ['The sanctuary of Portonaccio at Veio', 12.3906, 42.0214, 60], ['La Storta station', 12.3807, 42.0029, 60], ['The castle of the Olgiata', 12.3614, 42.0354, 80], ['Galeria Antica, the ghost town', 12.3003, 42.0246, 150], ['San Giovanni Battista at Cesano', 12.3506, 42.0815, 60], ['Cesano station', 12.3266, 42.0620, 60],
  ['Lake Martignano', 12.3030, 42.1250, 400], ['Prima Porta station', 12.4940, 41.9998, 60], ['Cimitero Flaminio', 12.4963, 42.0156, 250], ['The Arch of Malborghetto', 12.4870, 42.0523, 60], ['Settebagni station', 12.5201, 42.0063, 60], ['The castle of Lunghezza', 12.6668, 41.9251, 70], ['The Roma Est shopping centre', 12.6610, 41.9144, 150], ['Torre di Castiglione at Gabii', 12.7186, 41.8969, 90],
  ['San Vittorino', 12.7863, 41.9158, 70], ['Our Lady of Fatima at San Vittorino', 12.7917, 41.9154, 70], ['Finocchio station', 12.6876, 41.8655, 60], ['Grotte Celoni station', 12.6461, 41.8628, 60], ['The sanctuary of the Divino Amore', 12.5438, 41.7788, 120], ['Cimitero Laurentino', 12.4920, 41.7605, 250], ['The castle of Decima', 12.4390, 41.7557, 70], ['Castel Romano outlet', 12.4435, 41.7170, 150],
  ['Cinecittà World', 12.4497, 41.7129, 200], ['San Timoteo at Casal Palocco', 12.3561, 41.7521, 60], ['Torre di Tumuleti', 12.3301, 41.7213, 60], ['The villa of Pliny at Castel Fusano', 12.3477, 41.7111, 80], ['The beach of Castel Porziano', 12.3852, 41.6777, 200], ['The dunes of Capocotta', 12.4041, 41.6642, 200], ['The Fiera di Roma', 12.3267, 41.8069, 250], ['Ponte Galeria station', 12.3448, 41.8183, 60],
  ['Castel di Guido', 12.2846, 41.9033, 80], ['The LIPU reserve of Castel di Guido', 12.2919, 41.8800, 250],
];
/** Signs over shops without a name of their own, in the order of KINDS in src/buildings/trades.js, and over places to eat. */
export const TRADES = [
  'CAFFÈ', 'FORNO', 'LIBRERIA', 'ABBIGLIAMENTO', 'FRUTTA  E  VERDURA', 'FARMACIA', '', 'CALZATURE', 'PARRUCCHIERE',
  'SUPERMERCATO', '', 'IMMOBILIARE', 'STUDIO  MEDICO', '', '', 'CASALINGHI', 'LAVANDERIA', 'MACELLERIA',
  'FIORI  E  PIANTE', 'OFFICINA', 'TABACCHI', '', 'ARREDAMENTO', 'PIZZA  AL  TAGLIO', 'INFORMATICA', '', '',
  'UFFICIO  POSTALE',
], DINING = ['TRATTORIA', 'BAR', 'CAFFÈ', 'PIZZERIA'];
/** Taxis are white, with the city's emblem on the front doors; here only its two colors. */
export const TAXI = { body: [.86, .86, .84], doors: [.86, .86, .84], shield: [[.24, .012, .03], [.8, .42, .02]] };
/** Where AMA has put its containers that are emptied from above, circles of [x, z, radius]: Prati, the Africano quarter, San Lorenzo, Via Appia Nuova as far as Arco di Travertino, and Magliana
    (comune.roma.it, January and May 2025). The city names the quarters, not the streets, so the circles are estimates. Elsewhere stand those emptied from the side. */
export const TOP_BINS = [[0, -30, 600], [4150, -2350, 700], [4000, 1050, 450], [3700, 2640, 300], [4000, 2980, 300], [4350, 3400, 300], [4720, 3780, 300], [5060, 4130, 300], [5300, 4400, 300], [5600, 4700, 300], [-520, 6720, 600]];
/** The water of a nasone never stops. */
export const TAP = { reach: .33, high: .69, speed: .1, runs: true };
export const PIGEONS = [[SQUARE[0] + 30, SQUARE[1] + 18, 110, 14], [...at(12.4697, 41.9056), 50, 7], [...at(12.4581, 41.9067), 45, 6], [...at(12.4731, 41.8990), 70, 8], [...PANTHEON.map((v, i) => v - (i ? 70 : 0)), 40, 7], [...at(12.4763, 41.9107), 80, 8], [...at(12.4825, 41.8962), 60, 7], [...at(12.4823, 41.9057), 40, 6], [...at(12.4700, 41.8894), 35, 6], [925, 3206, 45, 7], [767, 3132, 40, 5], [1341, 3591, 50, 6], [3224, 2396, 45, 7], [3114, 1475, 60, 8], [2870, 800, 70, 9], [4095, 2222, 35, 5], [800, 5507, 50, 8], [1350, 5130, 30, 5], [3010, -1140, 25, 5], [40, -3080, 30, 5], [2290, -1720, 30, 5], [5050, 2010, 45, 6], [5364, 3890, 40, 6], [8178, 3170, 35, 5], [5789, 1152, 35, 5], [409, 8290, 60, 7], [60, 8800, 50, 6], [1450, 7041, 40, 6]];
/** Marble plates on the corners (src/buildings/plaques.js): which district is cut into them, and what the last word of a name becomes when it is a number. The Vatican has none of these. */
export const PLAQUES = {
  hoods: { Prati: 'R. XXII', Borgo: 'R. XIV', Trastevere: 'R. XIII', Parione: 'R. VI', Ponte: 'R. V', 'Campo Marzio': 'R. IV', Monti: 'R. I', Trevi: 'R. II', Colonna: 'R. III', Regola: 'R. VII', 'Sant\'Eustachio': 'R. VIII', Pigna: 'R. IX', Campitelli: 'R. X', 'Sant\'Angelo': 'R. XI', Ripa: 'R. XII', Esquilino: 'R. XV', Ludovisi: 'R. XVI', Sallustiano: 'R. XVII', 'Castro Pretorio': 'R. XVIII', Celio: 'R. XIX', 'San Saba': 'R. XXI', Testaccio: 'R. XX', Ostiense: 'Q. X', Portuense: 'Q. XI', Ardeatino: 'Q. XX', 'Appio-Latino': 'Q. IX', 'Appio-Pignatelli': 'Q. XXVI', 'Appio Claudio': 'Q. XXV', Torricola: 'Z. XXI', Nomentano: 'Q. V', Tiburtino: 'Q. VI', 'Prenestino-Labicano': 'Q. VII', Tuscolano: 'Q. VIII', Pinciano: 'Q. III', Salario: 'Q. IV', Gianicolense: 'Q. XII', 'Della Vittoria': 'Q. XV', Trionfale: 'Q. XIV', Aurelio: 'Q. XIII', Flaminio: 'Q. I', Parioli: 'Q. II', 'Monte Sacro': 'Q. XVI', Trieste: 'Q. XVII', 'Tor di Quinto': 'Q. XVIII', Primavalle: 'Q. XXVII', 'Val Melaina': 'Z. I', 'Prenestino-Centocelle': 'Q. XIX', Pietralata: 'Q. XXI', Collatino: 'Q. XXII', Alessandrino: 'Q. XXIII', 'Don Bosco': 'Q. XXIV', 'Giuliano-Dalmata': 'Q. XXXI', EUR: 'Q. XXXII', 'Fonte Ostiense': 'Z. XXIV', Torrino: 'Z. XXVII', 'Torre Spaccata': 'Z. XII', 'Torre Maura': 'Z. XV', Capannelle: 'Z. XVIII', Torrenova: 'Z. XVI', 'Casal Morena': 'Z. XIX', 'Tor di Valle': 'Z. XXXIX', Ottavia: 'Z. L', 'Monte Sacro Alto': 'Q. XXVIII', 'Ponte Mammolo': 'Q. XXIX', 'Tor Cervara': 'Z. VII', 'Tor Sapienza': 'Z. VIII', Cecchignola: 'Z. XXII', Mezzocammino: 'Z. XXXI', 'Acilia Nord': 'Z. XXXII', 'Acilia Sud': 'Z. XXXIII', 'Casal Palocco': 'Z. XXXIV', 'Ostia Antica': 'Z. XXXV', 'Lido di Ostia Ponente': 'Q. XXXIII', 'Lido di Ostia Levante': 'Q. XXXIV', 'Lido di Castel Fusano': 'Q. XXXV', 'Tor de\' Cenci': 'Z. XXVIII', Vallerano: 'Z. XXV', 'Magliana Vecchia': 'Z. XL', 'La Pisana': 'Z. XLIV', 'Tomba di Nerone': 'Z. LIII', Grottarossa: 'Z. LVI', 'Castel Giubileo': 'Z. II', 'Casal Boccone': 'Z. IV', 'San Basilio': 'Q. XXX', 'Acqua Vergine': 'Z. IX', 'Torre Gaia': 'Z. XVII', 'Aeroporto di Ciampino': 'Z. XX', 'La Giustiniana': 'Z. LIV', Labaro: 'Z. LVII', 'Prima Porta': 'Z. LVIII', 'Isola Farnese': 'Z. LV', Marcigliana: 'Z. III', 'Tor San Giovanni': 'Z. V', 'Torre Angela': 'Z. XIII', Settecamini: 'Z. VI', Lunghezza: 'Z. X', Borghesiana: 'Z. XIV', 'San Vittorino': 'Z. XI', 'Castel di Leva': 'Z. XXIII', 'Castel di Decima': 'Z. XXVI', 'Castel Porziano': 'Z. XXIX', 'Castel Fusano': 'Z. XXX', 'Ponte Galeria': 'Z. XLI', Casalotti: 'Z. XLVIII', 'Castel di Guido': 'Z. XLV', 'Maccarese Nord': 'Z. XLIII', 'La Storta': 'Z. LI', 'Santa Maria di Galeria': 'Z. XLIX', Cesano: 'Z. LII', 'Polline Martignano': 'Z. LIX' },
  numerals: { Primo: 'I', Secondo: 'II', Terzo: 'III', Quarto: 'IV', Settimo: 'VII', Ottavo: 'VIII', Decimo: 'X', Dodicesimo: 'XII', Tredicesimo: 'XIII', Ventitreesimo: 'XXIII' },
};
/** The gun on the Gianicolo, fired every day at noon. */
export const NOON = { at: at(12.4612, 41.8917), says: 'Noon: the cannon on the Gianicolo' };
/** Number plates since 1994. */
export const PLATE = { pattern: 'AA 000AA', letters: 'ABCDEFGHJKLMNPRSTVWXYZ', bands: 2 };
/** The marathon can be run: its course is in marathon.json. `water`: what the tables along it say. */
export const MARATHON = { water: 'ACQUA' };
/** Most bridges and underpasses are streets like any other: the courier may take them (tools/world/courier.mjs). */
export const STREETS_OVERHEAD = true;
/** Doors of the courier mode and what is handed over there, by their name in world/places.json. */
export const COURIER = [
  ['Liceo Classico Dante Alighieri', 'a stack of dictionaries'], ['Palazzo di Giustizia', 'a folder of stamped papers'], ['Liceo Scientifico Talete', 'a brass globe'], ['Chiesa di Sant\'Anna dei Palafrenieri', 'a box of candles'],
  ['Museo dell\'Ara Pacis', 'a rolled-up poster'], ['Basilica di Santa Maria del Popolo', 'a gilded frame'], ['Palazzo Piacentini', 'a crate of olive oil'], ['Santa Maria della Vittoria', 'a plaster angel'],
  ['Palazzo Massimo alle Terme', 'a box of mosaic stones'], ['Basilica di Santa Prassede', 'a bag of gold leaf'], ['Basilica di San Pietro in Vincoli', 'a length of chain'], ['Basilica di San Clemente al Laterano', 'a map of the cellars'],
  ['Palazzo dell\'Anagrafe', 'a birth certificate'], ['Chiesa del Gesù', 'a violin'], ['Poste Centrali di Roma', 'a registered letter'], ['Liceo ginnasio statale Virgilio', 'a bust of a poet'], ['Museo di Roma in Trastevere', 'a box of photographs'],
  ['Palazzo degli Esami', 'a box of sharp pencils'], ['Chiesa di Santa Maria Liberatrice', 'a wheel of pecorino'], ['Istituto Professionale Edmondo De Amicis', 'a pair of new glasses'],
  ['Basilica di San Saba', 'a basket of oranges'], ['Basilica di Sant\'Antonio da Padova all\'Esquilino', 'a tray of maritozzi'], ['Stazione di Quattro Venti', 'a lost umbrella'],
  ['Consiglio Nazionale delle Ricerche', 'a box of soil samples'], ['Sant\'Eusebio all\'Esquilino', 'a blanket for a horse'], ['Chiesa di Ognissanti in Via Appia Nuova', 'a stack of hymn books'],
  ['Liceo Scientifico Statale Plinio Seniore', 'a model volcano'], ['Scuola primaria "Via Bobbio"', 'a box of colored chalk'], ['Palazzo Dante', 'a guitar'],
  ['Chiesa di San Francesco Saverio alla Garbatella', 'a costume for the parish play'], ['Biblioteca Guglielmo Marconi', 'a crystal radio'], ['Roma Tre - Dipartimento di Scienze', 'a crate of test tubes'],
  ['Scuola infanzia comunale "Gelsomino"', 'a telescope'], ['Chiesa di Santa Francesca Romana', 'a jar of honey'], ['Chiesa del Domine Quo Vadis', 'a pair of sandals'], ['Istituto Viale Tor Marancia sede associata', 'a bundle of torches'],
  ['Chiesa di San Giuda Taddeo ai Cessati Spiriti', 'a carnival mask'], ['istituto Professionale Pellegrino Artusi succursale', 'a sourdough starter'],
  ['Chiesa di San Pio X', 'a jar of olives'], ['Liceo Artistico Ripetta', 'a box of oil paints'], ['Chiesa di San Valentino', 'a bundle of love letters'], ['Basilica del Sacro Cuore Immacolato di Maria', 'a dome in cardboard'],
  
  ['Chiesa della Gran Madre di Dio', 'a padlock without its key'],
  ['Nuovo Cinema Aquila', 'a reel of black and white film'], ['Chiesa di San Barnaba', 'a football signed by the whole parish'], ['Chiesa di Santa Maria Consolatrice', 'a model train'], ['Cinema Broadway', 'a sack of popcorn'],
  ['Liceo classico e linguistico Immanuel Kant', 'a very precise clock'], ['Teatro Studio Uno', 'a pair of tap shoes'], ['Chiesa di Sant\'Ireneo', 'a bell rope'], ['Chiesa di San Romano martire', 'a brass trumpet'],
  ['Istituto Tecnico Via Grottaferrata', 'a box of cogwheels'], ['Teatro Furio Camillo', 'a trapeze'],
  ['Liceo classico Francesco Vivona', 'a marble foot'], ['Chiesa dello Spirito Santo alla Ferratella', 'a white paper dove'], ['Liceo artistico Roma 1', 'a portfolio of drawings'],
  ['Museum of Roman Civilization', 'a very small Rome in plaster'], ['Chiesa di Gesù Buon Pastore', 'a wooden sheep'], ['Teatro Bianco', 'a white mask'],
  ['Ospedale Sant\'Eugenio', 'a bag of clean sheets'], ['Scuola Primaria "Via Lione"', 'forty red crayons'],
  ['Basilica di San Giovanni Bosco', 'a pair of juggling balls'], 
  ['Biblioteca Rugantino', 'a puppet with a red nose'], ['Policlinico Casilino', 'a bunch of get-well cards'], ['Cinema Teatro Don Bosco', 'a reel of film in a round tin'], ['Liceo scientifico Teresa Gullace', 'a crate of artichokes'], 
  ['Scuola primaria Francesco De Sanctis', 'a box of chalk'], 
  ['Chiesa di Sant\'Ignazio d\'Antiochia', 'a candle as tall as a child'], ['Teatro Tor Bella Monaca', 'a stage wig'], ['Chiesa di San Giustino', 'a reed organ pipe'],
];
/** Rooms behind shop windows (src/buildings/shopRooms.js) by the ones to choose from instead. No shop of souvenirs from elsewhere: tools and household goods, or furniture. */
export const INSIDE = { 21: [30, 15] };
/** How the fronts of older houses are put together; src/buildings/fronts.js says what each name means. Pediments on the main floor, ledges above, plain frames under a wide cornice; a balcony over the door or none. Shares by eye. */
export const FRONTS = {
  kin: { o: 'oR', d: 'dD', a: 'aA', w: 'wG', s: 'sP', W: 'WU' },
  floors: { o: 'osw', d: 'ssw', R: 'RPG', D: 'PPG' }, doors: { o: 'd', s: 'd', w: 'd', d: 'd', R: 'D', P: 'D', G: 'D', D: 'D' },
  balcony: .5, second: .3, courses: .85, quoins: .5, eaves: .8,
};
/** What public buildings look like here, over KINDS in src/buildings/places.js: plaster in ochre and brick red with stone frames, travertine for the state. By eye, not from photographs.
    panels: colored boards at school doors; mark: colors of a sign that sticks out beside the door. */
export const CIVIC = {
  school: { look: 'wpn', alt: 'spn', bay: 3.6, colors: ['#d9ae74', '#cf9468', '#e0c391', '#c99474', '#e3d0a8', '#c98a66'], panels: false },
  university: { look: 'ssn', alt: 'wpn', colors: ['#dccba6', '#d2b98a', '#c98d63', '#e2d6bb'] },
  hospital: { look: 'wpn', alt: 'spn', colors: ['#e6d2a8', '#e9dfc6', '#dcc08f', '#ece4d4'] },
  clinic: { look: 'wpn', alt: 'spn', colors: ['#e6d2a8', '#e9dfc6', '#d8b08a'] },
  library: { look: 'spn', alt: 'osn', colors: ['#dcc08f', '#d9c7a0', '#cf9468'] },
  theatre: { look: 'osn', alt: 'spn', crown: 'b', colors: ['#e0c391', '#d7b28a', '#e6dcc4'] },
  museum: { look: 'osn', alt: 'ssn', colors: ['#dccba6', '#d9b98c', '#e2d6bb'] },
  police: { look: 'spn', alt: 'wpn', colors: ['#d9b98c', '#d0977a', '#e2d0a6'], mark: ['#14306b', '#e9edf2'] },
  hall: { look: 'osn', alt: 'ssn', colors: ['#dccba6', '#e2d6bb', '#d2b98a'] },
  post: { look: 'ssn', alt: 'wsn', colors: ['#e2d6bb', '#dccba6'], mark: ['#f3c613', '#12356f'] },
};
/** The stones parish churches are drawn in here, of those in src/landmarks/common.js: mostly travertine with a rounded front, some brick. None of the modern kind: by size alone the old basilicas would get it. */
export const PARISH = [2, 2, 2, 1, 1, 0];
export const FLAG = { stripes: ['#1c7f45', '#f2f0e8', '#c22f35'], upright: true };
/** Before public buildings: Italy, Europe and the city in its dark red and yellow. */
export const POLES = [FLAG, { stripes: ['#1c3f94'] }, { stripes: ['#8e1f2f', '#f0b323'], upright: true }];
/** What is written on the glass of shops. */
export const GLASS = {
  menu: ['MENÙ', 'del giorno', 'Primo', 'Secondo', 'Dolce'], bread: 'pane casareccio · pizza', season: 'nuova collezione', hours: 'ORARIO', bank: 'mutui · conto giovani',
  wash: 'self-service · 8–22', meat: 'manzo · abbacchio · pollo', phones: 'riparazione cellulari', toLet: 'AFFITTASI',
};

/* How worn each part of town is, for src/buildings/grime.js. */
export const GRIT = { base: .45, places: [
  [850, 950, 850, .6], // the old city in the bend of the river
  [500, -2300, 900, .3], // Flaminio and the Foro Italico
  [2300, -1500, 1100, .12], // Parioli
  [3300, -1300, 750, .2], // Trieste and Coppedè
  [-150, 0, 750, .25], // Prati
  [-900, 650, 480, .1], // the Vatican and Borgo
  [1350, 2850, 450, .15], // the Aventine
  [400, 2150, 480, .9], // Trastevere
  [800, 3300, 480, .75], // Testaccio
  [3150, 1350, 650, .9], // Termini and the Esquiline
  [4150, 1250, 520, 1], // San Lorenzo
  [900, 4250, 700, .85], // Ostiense
  [5050, 2100, 420, .75], // Pigneto
  [6250, 3000, 480, .65], // Torpignattara
  [200, 8500, 1100, .12], // the EUR
  [-750, 6900, 600, .7], // the Magliana
  [8200, 5500, 700, .45], // Don Bosco and Cinecittà
  [9600, 3500, 700, .7], // the Alessandrino
  [-16600, 18750, 800, .8], // Ostia Nuova
] };
/** Living statues where visitors walk: x, z, the way they look, the pose and the moment of it at which they froze. Spots by eye. */
export const STATUES = [
  [597, 1000, 0, 'umbrella', .3], [602, 1096, 3.1, 'talk', .17], [898, 984, 3.1, 'photo', .1], [850, -213, -.6, 'talk', .31], [1342, 292, -1.57, 'photo', .1],
  [-420, 680, 0, 'talk', .17], [1700, 1690, -.9, 'umbrella', .3], [1850, 1790, 2.2, 'photo', .1], [2110, 1948, 2.4, 'talk', .31],
];
/** Where a hang glider can run downhill, over the slopes of the regional map: x, z and the way to run. */
export const LAUNCHES = [
  { name: 'Monte Mario', x: -1105, z: -1607, yaw: 1.77 }, { name: 'Villa Madama', x: -1140, z: -2045, yaw: .79 }, { name: 'Madonnina', x: -1612, z: -2813, yaw: 2.75 },
  { name: 'Gianicolo', x: -413, z: 1840, yaw: 1.18 }, { name: 'Pincio', x: 1043, z: -327, yaw: 4.32 }, { name: 'Villa Glori', x: 1237, z: -2693, yaw: .98 },
];

/** The woods (tools/world/forest.py, planted by src/nature/forest.js) and the houses that are factories (tools/world/industry.py, drawn by src/buildings/factories.js). */
export const FOREST = './world/forest.json', INDUSTRY = './world/industry.json';
