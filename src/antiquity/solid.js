/* What one bumps into: walls as lines and columns as discs, found by a grid. No drawing here. */
const CELL = 12;
const cell = (i, j) => i * 4096 + j;

export class Solid {
  walls = []; discs = []; grid = new Map();
  #put(x0, z0, x1, z1, id) {
    for (let i = Math.floor(Math.min(x0, x1) / CELL); i <= Math.floor(Math.max(x0, x1) / CELL); i++)
      for (let j = Math.floor(Math.min(z0, z1) / CELL); j <= Math.floor(Math.max(z0, z1) / CELL); j++) {
        const key = cell(i, j), l = this.grid.get(key);
        if (l) l.push(id);
        else this.grid.set(key, [id]);
      }
  }
  wall(ax, az, bx, bz) { this.#put(ax, az, bx, bz, this.walls.push([ax, az, bx, bz]) - 1); }
  /** A closed outline, or one with an open end. */
  ring(points, closed = true) {
    for (let i = closed ? 0 : 1; i < points.length; i++) { const a = points.at(i - 1), b = points[i]; this.wall(a[0], a[1], b[0], b[1]); }
  }
  disc(x, z, r) { this.#put(x - r, z - r, x + r, z + r, -this.discs.push([x, z, r])); }
  /** What lies within `r` of a place: calls `found(dx, dz, distance to the surface)`, with the direction away from it. */
  near(x, z, r, found) {
    const seen = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const id of this.grid.get(cell(i, j)) ?? []) {
          if (seen.has(id)) continue;
          seen.add(id);
          const [dx, dz, d] = id < 0 ? this.#disc(-id - 1, x, z) : this.#wall(id, x, z);
          if (d < r) found(dx, dz, d);
        }
  }
  #disc(id, x, z) {
    const [a, b, r] = this.discs[id], dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 1e-6;
    return [dx / l, dz / l, l - r];
  }
  #wall(id, x, z) {
    const [a, b, c, d] = this.walls[id], ux = c - a, uz = d - b;
    const t = Math.min(1, Math.max(0, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz || 1)));
    const dx = x - a - ux * t, dz = z - b - uz * t, l = Math.hypot(dx, dz) || 1e-6;
    return [dx / l, dz / l, l];
  }
  /** Is there room for a disc of `r`? */
  free(x, z, r) {
    let free = true;
    this.near(x, z, r, () => { free = false; });
    return free;
  }
  /** Moves `p` out of what it touches. Returns the direction away from it, or null. */
  out(p, r) {
    let hit = null;
    for (let turn = 0; turn < 3; turn++) {
      let most = 0, nx = 0, nz = 0;
      this.near(p.x, p.z, r, (dx, dz, d) => { if (r - d > most) { most = r - d; nx = dx; nz = dz; } });
      if (!most) break;
      p.x += nx * (most + .001);
      p.z += nz * (most + .001);
      hit = [nx, nz];
    }
    return hit;
  }
}
