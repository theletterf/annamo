/* Grids of heights as the city's files have them (tools/lib/relief.py): whole numbers, each counted from the one before it in its row, the first
   of a row from that of the row above. Either a list, or one string, which a phone need not turn into millions of numbers at once. */
const digit = (d, i) => { const c = d.charCodeAt(i); return (c > 92 ? c - 1 : c) - 35; };

/** The steps of such a list or string, one at each call, for rows of `n`. In a string each is counted from the one above it once more: a character
    is a number from -45 to 45, a space and two characters a run of zeros, and an exclamation mark and two characters any other number. */
export function reader(d, n) {
  let i = 0, zeros = 0, k = -1;
  if (typeof d !== 'string') return () => d[i++];
  const pair = () => { i += 2; return digit(d, i - 2) * 91 + digit(d, i - 1); };
  const row = new Int16Array(n);
  return () => {
    if (++k === n) k = 0;
    if (zeros) { zeros--; return row[k]; }
    const c = d.charCodeAt(i++);
    if (c > 34) return row[k] += (c > 92 ? c - 81 : c - 80);
    if (c === 32) { zeros = pair() - 1; return row[k]; }
    return row[k] += pair() - 4140;
  };
}
/** The whole grid, `n` numbers in each of `m` rows. */
export function unroll(d, n, m, Kind = Float32Array) {
  const next = reader(d, n), h = new Kind(n * m);
  for (let j = 0, i = 0; j < m; j++) for (let k = 0, v = j ? h[(j - 1) * n] : 0; k < n; k++) h[i++] = v += next();
  return h;
}
