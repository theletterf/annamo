import * as FACTS from '#city/facts';
/* Where the open sea lies, for a city whose coast does not look east. */
// each entry one line, or several that all have to be passed
const AWAY = FACTS.COAST?.away?.map(l => Array.isArray(l[0]) ? l : [l]);
/** Is this place on the sea's side of the coast? `away` in the city's COAST are lines [a, b, c]: past any of them, where a x + b z > c, there is sea,
    and where the coast bends inland, past all of a list of them. Undefined without them. */
export const seaward = (x, z) => AWAY?.some(l => l.every(([a, b, c]) => a * x + b * z > c));
const all = l => l.map(([a, b, c]) => `step(${c.toFixed(1)},dot(p,vec2(${a.toFixed(5)},${b.toFixed(5)})))`).join('*');
/** The same for a shader, of a vec2 p: 1 at sea, 0 inland. */
export const seawardGLSL = AWAY ? `max(0.,${AWAY.map(all).reduce((a, b) => `max(${a},${b})`)})` : '1.';
