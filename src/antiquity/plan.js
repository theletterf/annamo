/* The plan of the old city: where one is, as a round map in the corner and a large one. No 3D here. */
const SCALE = .5, INK = { water: '#7ba3ab', roof: '#b9785a', town: '#cf9a72', marble: '#f8f3e6', edge: '#4a3526' };

function outline(c, ring, at) {
  c.beginPath();
  ring.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(p)));
  c.closePath();
}
/** The four corners of a great building, or its oval. */
export function footprint({ kind, at: [x, z], front, size: [w, l] }) {
  const a = front * Math.PI / 180, on = (u, v) => [x + Math.cos(a) * u + Math.sin(a) * v, z + Math.sin(a) * u - Math.cos(a) * v], h = [w / 2, l / 2];
  if (kind !== 'amphitheatre' && kind !== 'tholos') return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => on(i * h[0], j * h[1]));
  return Array.from({ length: 28 }, (_, i) => on(Math.cos(i / 14 * Math.PI) * h[0], Math.sin(i / 14 * Math.PI) * h[1]));
}
/** Within an outline of corners [x, z]? */
export function inside(ring, x, z) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) odd = !odd;
  }
  return odd;
}
const pairs = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);

/** Draws the whole city once. */
export function drawPlan(city, houses) {
  const [a, b, c, d] = city.box, canvas = document.createElement('canvas'), at = ([x, z]) => [(x - a) * SCALE, (z - b) * SCALE];
  canvas.width = (c - a) * SCALE; canvas.height = (d - b) * SCALE;
  const g = canvas.getContext('2d'), fill = (ring, color) => { outline(g, ring, at); g.fillStyle = color; g.fill(); };
  g.fillStyle = '#e4d5b4'; g.fillRect(0, 0, canvas.width, canvas.height);
  for (const s of city.squares) fill(pairs(s.ring), '#f1e6cd');
  for (const s of city.greens) fill(pairs(s.ring), '#a3ad77');
  for (const r of city.river) fill(pairs(r), INK.water);
  for (const r of city.islands) fill(pairs(r), '#e4d5b4');
  g.strokeStyle = '#f1e6cd';
  for (const s of city.bridges) { g.lineWidth = s.wide * SCALE; g.beginPath(); g.moveTo(...at(s.from)); g.lineTo(...at(s.to)); g.stroke(); }
  for (const h of houses) fill(h.ring, h.kind === 1 ? INK.town : INK.roof);
  g.strokeStyle = INK.edge; g.lineWidth = 1;
  for (const m of city.monuments) { fill(footprint(m), INK.marble); g.stroke(); }
  return { canvas, at };
}

/** What the place is called where one stands: a building, a square, a street, a bridge or the nearest of them. */
export function makeNames(city) {
  const great = city.monuments.map(m => ({ ...m, ring: footprint(m) })), squares = city.squares.map(s => ({ ...s, ring: pairs(s.ring) })), streets = city.streets.map(s => ({ ...s, line: pairs(s.line) }));
  function beside(line, x, z) {
    let least = Infinity;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1], [c, d] = line[i], ux = c - a, uz = d - b, t = Math.min(1, Math.max(0, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz)));
      least = Math.min(least, Math.hypot(x - a - ux * t, z - b - uz * t));
    }
    return least;
  }
  const near = (x, z) => great.map(m => ({ m, d: Math.max(0, beside([...m.ring, m.ring[0]], x, z) * (inside(m.ring, x, z) ? 0 : 1)) })).sort((p, q) => p.d - q.d);
  return {
    near,
    at(x, z) {
      const [{ m, d }] = near(x, z);
      if (d < 9) return m;
      return squares.find(s => inside(s.ring, x, z)) ?? city.bridges.find(b => beside([b.from, b.to], x, z) < b.wide) ?? streets.find(s => beside(s.line, x, z) < s.wide / 2 + 2)
        ?? { name: 'Near ' + (/^(Forum|Temple|Theatre|House|Palace|Arch|Basilica|Column|Baths|Portico|Court|Circus|Stadium|Odeon|Colosseum|Pantheon|Colossus|Great|Garden|Round|Senate|Flavian)/.test(m.name) ? 'the ' : '') + m.name };
    }
  };
}

/** The round map, turned so that ahead is up. */
export function drawSmall(canvas, { canvas: plan, at }, me) {
  const dots = Math.min(2, devicePixelRatio || 1), size = canvas.clientWidth * dots;
  if (!size) return;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'), k = size / 130, [x, z] = at([me.x, me.z]);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#cbb892'; g.fillRect(0, 0, size, size);
  g.translate(size / 2, size * .58); g.rotate(-me.yaw); g.scale(k, k); g.drawImage(plan, -x, -z);
  g.setTransform(1, 0, 0, 1, size / 2, size * .58); arrow(g, dots * 8);
}
export function arrow(g, r) {
  g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .7, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .7, r * .8); g.closePath();
  g.fillStyle = '#b3211a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * .22; g.stroke();
}
