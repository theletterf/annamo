/* A house of a tile's file, from the file's short whole numbers to metres from the tile's corner. The page and its worker read it alike. */
export const abs = (r, k = .1) => { const o = new Array(r.length); let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; o[i] = x * k; o[i + 1] = z * k; } return o; };

export function readUnit([h, fl, b, pub, base, hd, rings, chain], setback, hoods) {
  const walls = [];
  let x = chain[0], z = chain[1];
  for (let i = 2; i < chain.length;) {
    if (chain[i] === 9999) { x = chain[i + 1]; z = chain[i + 2]; i += 3; continue; }
    const X = x + chain[i], Z = z + chain[i + 1];
    walls.push([x * .1, z * .1, X * .1, Z * .1, chain[i + 2] * .1, chain[i + 3]]);
    x = X; z = Z; i += 4;
  }
  return { setback, h: h * .1, n: fl, b, pub, base: base * .1, hood: hoods[hd] ?? '', rings: rings.map(r => abs(r)), walls };
}
