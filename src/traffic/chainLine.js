/* The chain, seen from its side of the bicycle: how far ahead, how high, how big and which way round each wheel turns.
   From the top of the chainring back over the sprocket, then through the two small wheels of the derailleur. */
export const ROUTE = [
  { a: -.118, b: .309, r: .096, turn: 1, x: .0662 },
  { a: -.526, b: .335, r: .043, turn: 1, x: .061 },
  { a: -.489, b: .222, r: .021, turn: -1, x: .0635 },
  { a: -.506, b: .160, r: .019, turn: 1, x: .0635 },
];
/** The line of the chain as straight runs and arcs; `at(s)` gives the place and direction `s` metres along it. */
export function chainLine(route = ROUTE) {
  const n = route.length, legs = route.map((p, i) => {
    const q = route[(i + 1) % n], da = q.a - p.a, db = q.b - p.b, d = Math.hypot(da, db), k = (p.turn * p.r - q.turn * q.r) / d, h = Math.sqrt(1 - k * k);
    // Of the two lines that touch both wheels the one that leaves towards the next.
    const normals = [1, -1].map(s => [(da * k - s * db * h) / d, (db * k + s * da * h) / d]);
    const [na, nb] = normals.find(([x, y]) => -y * da + x * db > 0);
    return { from: [p.a + p.turn * p.r * na, p.b + p.turn * p.r * nb], to: [q.a + q.turn * q.r * na, q.b + q.turn * q.r * nb], x0: p.x, x1: q.x };
  });
  const parts = [];
  let length = 0;
  legs.forEach((leg, i) => {
    const long = Math.hypot(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]);
    parts.push({ s: length, long, leg }); length += long;
    const wheel = route[(i + 1) % n], next = legs[(i + 1) % n].from, a0 = Math.atan2(leg.to[1] - wheel.b, leg.to[0] - wheel.a), a1 = Math.atan2(next[1] - wheel.b, next[0] - wheel.a);
    const sweep = ((a1 - a0) * wheel.turn % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    parts.push({ s: length, long: sweep * wheel.r, wheel, a0 }); length += sweep * wheel.r;
  });
  return {
    length,
    at(s) {
      s = (s % length + length) % length;
      const p = parts.findLast(q => q.s <= s), t = s - p.s;
      if (p.leg) {
        const { from, to, x0, x1 } = p.leg, k = t / p.long, angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
        return { a: from[0] + (to[0] - from[0]) * k, b: from[1] + (to[1] - from[1]) * k, x: x0 + (x1 - x0) * k, angle };
      }
      const { wheel: w, a0 } = p, angle = a0 + w.turn * t / w.r;
      return { a: w.a + Math.cos(angle) * w.r, b: w.b + Math.sin(angle) * w.r, x: w.x, angle: angle + w.turn * Math.PI / 2 };
    }
  };
}
