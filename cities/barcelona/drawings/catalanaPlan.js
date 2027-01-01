/* The square of la Catalana, in Sant Adrià: its axes, and what stands in it that the map does not know. No graphics here. Read off the
   aerial photograph and photographs from the street. */
/** The square's own axes: u from the avenue towards the park, v across. */
export const SQUARE = { x: 5036.53, z: -4603.62, yaw: Math.atan2(-.69276, -.72112) };
const spot = (u, v) => [SQUARE.x - .72112 * u + .69276 * v, SQUARE.z + .69276 * u + .72112 * v], terrace = (v, back) => [[-.6, back], [-.6, v], [66, v], [66, back]].map(p => spot(...p));
/** The terraces of both blocks reach into the square beyond the outline of the map: their walls stop who walks there, and nothing grows on them. */
export const PIECE = { walls: [terrace(2.6, 0), terrace(48.3, 50.9)].flatMap(r => r.slice(1).map((p, i) => [...r[i], ...p])), taken: (x, z) => { const X = x - SQUARE.x, Z = z - SQUARE.z, u = .69276 * Z - .72112 * X, v = .69276 * X + .72112 * Z; return u > -1 && u < 66.4 && (v > -.5 && v < 3 || v > 47.9 && v < 51.4); } };
