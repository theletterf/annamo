/* Where the streets are closed for a race, from the lists of world/marathon.json. */
export const WIDE = 2.3;
const rows = (list, n) => Array.from({ length: (list?.length ?? 0) / n }, (_, i) => list.slice(i * n, i * n + n)), rad = degrees => degrees * Math.PI / 180;

/** Rows of `n` barriers round x, z, along ux, uz. */
export const fences = plan => rows(plan.fences, 4).map(([x, z, h, n]) => ({ x, z, n, ux: Math.cos(rad(h)), uz: Math.sin(rad(h)) }));
/** Police cars. They look to -z where `yaw` is 0. */
export const patrols = plan => rows(plan.cars, 3).map(([x, z, h]) => ({ x, z, yaw: -Math.PI / 2 - rad(h) }));
/** What nobody walks through: one wall for a row, four for a car of length l and width w. */
export function walls(fences, patrols, { l, w }) {
  const list = fences.map(({ x, z, ux, uz, n }) => { const r = n * WIDE / 2; return [x - ux * r, z - uz * r, x + ux * r, z + uz * r]; });
  for (const { x, z, yaw } of patrols) {
    const s = Math.sin(yaw), c = Math.cos(yaw), q = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, b]) => [x + (s * a + c * b) / 2, z + (c * a - s * b) / 2]);
    q.forEach((p, i) => list.push([...p, ...q[(i + 1) % 4]]));
  }
  return list.map(s => Object.assign(s, { low: true, open: true }));
}
