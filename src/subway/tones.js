/* Sums with colors written as #rrggbb. No drawing here. */
/** A color lighter (k > 1) or darker. */
export const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
/** How bright a color is, 0 to 1. */
export const light = c => (.3 * parseInt(c.slice(1, 3), 16) + .59 * parseInt(c.slice(3, 5), 16) + .11 * parseInt(c.slice(5, 7), 16)) / 255;
